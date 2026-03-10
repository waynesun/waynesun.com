import { buildSync } from "esbuild";
import { readFileSync, writeFileSync, mkdirSync } from "fs";
import { join } from "path";

var root = join(import.meta.dirname, "..");
var dist = join(root, "dist");

mkdirSync(dist, { recursive: true });

// CSS: concatenate partials in cascade order, then minify.
var cssFiles = [
  "tokens.css",
  "base.css",
  "hero.css",
  "nav.css",
  "projects.css",
  "overlay.css",
  "details.css",
  "responsive.css",
];

var cssBundle = cssFiles
  .map(function (name) {
    return readFileSync(join(root, "styles", name), "utf8");
  })
  .join("\n");

var cssResult = buildSync({
  stdin: { contents: cssBundle, loader: "css" },
  minify: true,
  write: false,
});

writeFileSync(join(dist, "styles.css"), cssResult.outputFiles[0].text);

// JS: concatenate scripts in load order, then minify.
// Order must match the <script defer> order in index.html.
var jsFiles = [
  "utils.js",
  "avatar-interaction.js",
  "haptics.js",
  "image-tilt.js",
  "header-time.js",
  "header-swap.js",
  "hero-video-scroll.js",
  "scroll-prompt.js",
  "cursor-label.js",
  "company-nav-dropdown.js",
  "blur-overlay.js",
  "project-footer.js",
  "footer-wave-edge.js",
];

var jsBundle = jsFiles
  .map(function (name) {
    return readFileSync(join(root, "js", name), "utf8");
  })
  .join("\n");

var jsResult = buildSync({
  stdin: { contents: jsBundle, loader: "js" },
  minify: true,
  target: "es2015",
  write: false,
});

writeFileSync(join(dist, "scripts.js"), jsResult.outputFiles[0].text);

var cssKB = (cssResult.outputFiles[0].text.length / 1024).toFixed(1);
var jsKB = (jsResult.outputFiles[0].text.length / 1024).toFixed(1);
console.log("dist/styles.css  " + cssKB + " KB");
console.log("dist/scripts.js  " + jsKB + " KB");
console.log("Build complete.");
