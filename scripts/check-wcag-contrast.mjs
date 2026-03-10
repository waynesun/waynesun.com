#!/usr/bin/env node
import fs from "node:fs";

const css = fs.readFileSync("styles/tokens.css", "utf8");
const rootMatch = css.match(/:root\s*\{([\s\S]*?)\n\}/);
if (!rootMatch) {
  console.error("Could not find :root block in styles/tokens.css");
  process.exit(1);
}

const vars = {};
for (const m of rootMatch[1].matchAll(/--([a-zA-Z0-9-_]+)\s*:\s*([^;]+);/g)) {
  vars[`--${m[1]}`] = m[2].trim();
}

function resolveVar(value, seen = new Set()) {
  const v = value.trim();
  const varMatch = v.match(/^var\((--[a-zA-Z0-9-_]+)(?:,\s*([^)]+))?\)$/);
  if (!varMatch) return v;
  const name = varMatch[1];
  const fallback = varMatch[2];
  if (seen.has(name)) return fallback ? fallback.trim() : v;
  const next = vars[name];
  if (!next) return fallback ? fallback.trim() : v;
  seen.add(name);
  return resolveVar(next, seen);
}

function parseColor(input) {
  const v = resolveVar(input).replace(/\s+/g, " ").trim();
  if (v === "transparent") return { r: 0, g: 0, b: 0, a: 0 };
  if (v.startsWith("#")) {
    const hex = v.slice(1);
    if (hex.length === 3) {
      return {
        r: parseInt(hex[0] + hex[0], 16),
        g: parseInt(hex[1] + hex[1], 16),
        b: parseInt(hex[2] + hex[2], 16),
        a: 1,
      };
    }
    if (hex.length === 6) {
      return {
        r: parseInt(hex.slice(0, 2), 16),
        g: parseInt(hex.slice(2, 4), 16),
        b: parseInt(hex.slice(4, 6), 16),
        a: 1,
      };
    }
  }
  const rgbMatch = v.match(/^rgba?\(([^)]+)\)$/i);
  if (rgbMatch) {
    const parts = rgbMatch[1].split(",").map((x) => x.trim());
    return {
      r: Number(parts[0]),
      g: Number(parts[1]),
      b: Number(parts[2]),
      a: parts[3] !== undefined ? Number(parts[3]) : 1,
    };
  }
  const oklchMatch = v.match(/^oklch\(([^)]+)\)$/i);
  if (oklchMatch) {
    const parts = oklchMatch[1].split("/").map((x) => x.trim());
    const lcH = parts[0].split(/\s+/).map(Number);
    const L = lcH[0];
    const C = lcH[1];
    const h = lcH[2];
    const a = parts[1] ? Number(parts[1]) : 1;
    return { ...oklchToSrgb(L, C, h), a };
  }
  throw new Error(`Unsupported color format: ${input} -> ${v}`);
}

function oklchToSrgb(L, C, hDeg) {
  const h = (hDeg * Math.PI) / 180;
  const a = C * Math.cos(h);
  const b = C * Math.sin(h);

  const l_ = L + 0.3963377774 * a + 0.2158037573 * b;
  const m_ = L - 0.1055613458 * a - 0.0638541728 * b;
  const s_ = L - 0.0894841775 * a - 1.291485548 * b;

  const l = l_ ** 3;
  const m = m_ ** 3;
  const s = s_ ** 3;

  const rLin = 4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s;
  const gLin = -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s;
  const bLin = -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s;

  return {
    r: Math.round(clamp01(linearToSrgb(rLin)) * 255),
    g: Math.round(clamp01(linearToSrgb(gLin)) * 255),
    b: Math.round(clamp01(linearToSrgb(bLin)) * 255),
  };
}

function linearToSrgb(x) {
  return x <= 0.0031308 ? 12.92 * x : 1.055 * Math.pow(x, 1 / 2.4) - 0.055;
}

function srgbToLinear(x) {
  const v = x / 255;
  return v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
}

function clamp01(x) {
  return Math.max(0, Math.min(1, x));
}

function blend(fg, bg) {
  const a = fg.a + bg.a * (1 - fg.a);
  if (a === 0) return { r: 0, g: 0, b: 0, a: 0 };
  return {
    r: Math.round((fg.r * fg.a + bg.r * bg.a * (1 - fg.a)) / a),
    g: Math.round((fg.g * fg.a + bg.g * bg.a * (1 - fg.a)) / a),
    b: Math.round((fg.b * fg.a + bg.b * bg.a * (1 - fg.a)) / a),
    a,
  };
}

function luminance(c) {
  const r = srgbToLinear(c.r);
  const g = srgbToLinear(c.g);
  const b = srgbToLinear(c.b);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrastRatio(fg, bg) {
  const L1 = luminance(fg);
  const L2 = luminance(bg);
  const hi = Math.max(L1, L2);
  const lo = Math.min(L1, L2);
  return (hi + 0.05) / (lo + 0.05);
}

function check(name, fgToken, bgToken, min) {
  const fgRaw = resolveVar(fgToken.startsWith("--") ? `var(${fgToken})` : fgToken);
  const bgRaw = resolveVar(bgToken.startsWith("--") ? `var(${bgToken})` : bgToken);
  const fg = parseColor(fgRaw);
  const bg = parseColor(bgRaw);
  const fgOnBg = fg.a < 1 ? blend(fg, bg) : fg;
  const ratio = contrastRatio(fgOnBg, bg);
  return {
    name,
    ratio,
    min,
    pass: ratio >= min,
    fg: fgRaw,
    bg: bgRaw,
  };
}

const checks = [
  check("Body text primary on page bg", "--text-primary", "--page-background", 4.5),
  check("Body text secondary on page bg", "--text-secondary", "--page-background", 4.5),
  check("Body text tertiary on page bg", "--text-tertiary", "--page-background", 4.5),
  check("ETC anchor on page bg", "--etc-text-anchor", "--page-background", 4.5),
  check("ETC row title on page bg", "--etc-text-row-title", "--page-background", 4.5),
  check("ETC description on page bg", "--etc-text-body", "--page-background", 4.5),
  check("ETC tertiary/link-rest on page bg", "--etc-text-tertiary", "--page-background", 4.5),
  check("ETC link hover on page bg", "--etc-text-link-hover", "--page-background", 4.5),
  check("Inverse text on brand surface", "--text-inverse", "--brand-color", 4.5),
  check("Inverse muted on brand surface", "--text-inverse-muted", "--brand-color", 4.5),
  check("Light text on inverse surface", "--color-text-on-light-primary", "--color-surface-inverse", 4.5),
  check("Talk hover border vs talk hover bg (non-text)", "--etc-talk-row-hover-border", "--etc-row-hover-bg", 3.0),
  check("Default subtle border vs company card bg (non-text)", "--color-border-overlay-subtle", "--color-surface-company-card", 3.0),
];

const passed = checks.filter((c) => c.pass).length;
console.log(`WCAG checks: ${passed}/${checks.length} passing`);
for (const c of checks) {
  const status = c.pass ? "PASS" : "FAIL";
  console.log(`${status} ${c.ratio.toFixed(2)}:1 (min ${c.min}:1) - ${c.name}`);
}

if (passed !== checks.length) process.exitCode = 2;
