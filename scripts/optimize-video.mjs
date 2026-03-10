import { spawn } from 'node:child_process';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import ffmpegStatic from 'ffmpeg-static';
import ffprobeStatic from 'ffprobe-static';

const scriptDir = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(scriptDir, '..');
const srcDir = path.join(rootDir, 'assets', 'video-src');
const outDir = path.join(rootDir, 'assets', 'video-optimized');
const indexHtmlPath = path.join(rootDir, 'index.html');

const acceptedInputPattern = /\.(mp4|mov|m4v|mkv|webm)$/i;
const ffmpegBin = process.env.FFMPEG_BIN || ffmpegStatic || 'ffmpeg';
const ffprobeBin = process.env.FFPROBE_BIN || ffprobeStatic.path || 'ffprobe';

const progressiveVariants = [
  {
    profile: 'mobile',
    codec: 'h265',
    container: 'mp4',
    encoder: 'libx265',
    maxWidth: 720,
    fps: 30,
    crf: 30,
    maxRate: '950k',
    bufSize: '1900k',
    audioBitrate: '64k',
    maxAvgBitrate: 1_100_000,
    ssimMin: 0.93,
  },
  {
    profile: 'mobile',
    codec: 'h264',
    container: 'mp4',
    encoder: 'libx264',
    maxWidth: 720,
    fps: 30,
    crf: 24,
    maxRate: '1400k',
    bufSize: '2800k',
    audioBitrate: '64k',
    maxAvgBitrate: 1_650_000,
    ssimMin: 0.95,
  },
  {
    profile: 'mobile',
    codec: 'vp9',
    container: 'webm',
    encoder: 'libvpx-vp9',
    maxWidth: 720,
    fps: 30,
    crf: 35,
    targetRate: '850k',
    maxRate: '1100k',
    bufSize: '2200k',
    audioBitrate: '64k',
    maxAvgBitrate: 1_350_000,
    ssimMin: 0.94,
  },
  {
    profile: 'desktop',
    codec: 'h265',
    container: 'mp4',
    encoder: 'libx265',
    maxWidth: 1440,
    fps: 30,
    crf: 26,
    maxRate: '2800k',
    bufSize: '5600k',
    audioBitrate: '96k',
    maxAvgBitrate: 3_100_000,
    ssimMin: 0.93,
  },
  {
    profile: 'desktop',
    codec: 'h264',
    container: 'mp4',
    encoder: 'libx264',
    maxWidth: 1440,
    fps: 30,
    crf: 21,
    maxRate: '4200k',
    bufSize: '8400k',
    audioBitrate: '96k',
    maxAvgBitrate: 4_800_000,
    ssimMin: 0.95,
  },
  {
    profile: 'desktop',
    codec: 'vp9',
    container: 'webm',
    encoder: 'libvpx-vp9',
    maxWidth: 1440,
    fps: 30,
    crf: 31,
    targetRate: '2600k',
    maxRate: '3200k',
    bufSize: '6400k',
    audioBitrate: '96k',
    maxAvgBitrate: 3_600_000,
    ssimMin: 0.94,
  },
];

const hlsLadder = [
  { name: '240p', width: 426, videoBitrate: '400k', maxRate: '550k', bufSize: '800k', audioBitrate: '64k' },
  { name: '480p', width: 854, videoBitrate: '900k', maxRate: '1200k', bufSize: '1800k', audioBitrate: '96k' },
  { name: '720p', width: 1280, videoBitrate: '1800k', maxRate: '2500k', bufSize: '3600k', audioBitrate: '96k' },
];

const toMB = (bytes) => (bytes / 1024 / 1024).toFixed(2);
const toMbps = (bps) => (bps / 1_000_000).toFixed(2);

function parseKbps(value) {
  return Number(value.replace(/k$/i, '')) * 1000;
}

function parseArgs(args) {
  const options = { noAudio: false, keepExisting: false, skipSsim: false, help: false };
  for (const arg of args) {
    if (arg === '--no-audio') options.noAudio = true;
    else if (arg === '--keep-existing') options.keepExisting = true;
    else if (arg === '--skip-ssim') options.skipSsim = true;
    else if (arg === '--help' || arg === '-h') options.help = true;
    else {
      console.error(`Unknown argument: ${arg}`);
      process.exit(1);
    }
  }
  return options;
}

function runCommand(command, args, capture = false) {
  return new Promise((resolve, reject) => {
    const child = spawn(command, args, { stdio: capture ? ['ignore', 'pipe', 'pipe'] : 'inherit' });
    let stdout = '';
    let stderr = '';
    if (capture && child.stdout) child.stdout.on('data', (chunk) => (stdout += chunk.toString()));
    if (capture && child.stderr) child.stderr.on('data', (chunk) => (stderr += chunk.toString()));
    child.on('error', (error) => reject(error));
    child.on('close', (code) => {
      if (code === 0) resolve({ stdout, stderr });
      else reject(new Error(`${command} exited with code ${code}${stderr ? `: ${stderr.trim()}` : ''}`));
    });
  });
}

async function ensureBinaryExists(binaryPath, label) {
  try {
    await runCommand(binaryPath, ['-version'], true);
  } catch {
    console.error(`${label} is required but was not found.`);
    console.error('Install ffmpeg/ffprobe or set FFMPEG_BIN and FFPROBE_BIN explicitly.');
    process.exit(1);
  }
}

async function getMediaInfo(inputPath) {
  const { stdout } = await runCommand(
    ffprobeBin,
    ['-v', 'error', '-print_format', 'json', '-show_streams', '-show_format', inputPath],
    true,
  );
  const parsed = JSON.parse(stdout);
  const videoStream = (parsed.streams || []).find((stream) => stream.codec_type === 'video');
  const audioStream = (parsed.streams || []).find((stream) => stream.codec_type === 'audio');
  const duration = Number(parsed.format?.duration || videoStream?.duration || 0);
  if (!videoStream || !Number.isFinite(duration) || duration <= 0) {
    throw new Error(`Could not read valid video stream metadata for ${inputPath}`);
  }
  return {
    durationSec: duration,
    hasAudio: Boolean(audioStream),
    width: Number(videoStream.width || 0),
    height: Number(videoStream.height || 0),
  };
}

function scaleFilter(maxWidth, fps) {
  return `scale=if(gt(iw\\,${maxWidth})\\,${maxWidth}\\,iw):-2:flags=lanczos,fps=${fps}`;
}

function progressiveName(baseName, variant) {
  return `${baseName}-${variant.profile}-${variant.codec}.${variant.container}`;
}

async function emptyDir(dirPath) {
  const entries = await fs.readdir(dirPath, { withFileTypes: true });
  await Promise.all(
    entries.map((entry) =>
      fs.rm(path.join(dirPath, entry.name), {
        recursive: entry.isDirectory(),
        force: true,
      }),
    ),
  );
}

async function pickUniqueInputsByBase(inputPaths) {
  const byBase = new Map();

  for (const inputPath of inputPaths) {
    const baseName = path.basename(inputPath, path.extname(inputPath));
    const stat = await fs.stat(inputPath);
    const current = byBase.get(baseName);
    if (!current || stat.mtimeMs > current.mtimeMs) {
      byBase.set(baseName, { inputPath, mtimeMs: stat.mtimeMs });
    }
  }

  const selected = Array.from(byBase.values())
    .map((entry) => entry.inputPath)
    .sort();

  const skipped = inputPaths.filter((inputPath) => !selected.includes(inputPath));
  if (skipped.length > 0) {
    console.warn('\nSkipped duplicate base-name inputs (keeping newest per base):');
    for (const skippedPath of skipped) {
      console.warn(`- ${path.basename(skippedPath)}`);
    }
  }

  return selected;
}

async function refactorIndexVideoRefsIfNeeded(processedBaseNames) {
  if (processedBaseNames.size !== 1) return;
  const nextBase = Array.from(processedBaseNames)[0];

  let html = '';
  try {
    html = await fs.readFile(indexHtmlPath, 'utf8');
  } catch {
    return;
  }

  const currentBases = new Set();
  const existingBaseRegex =
    /\.\/assets\/video-optimized\/([a-z0-9][a-z0-9_-]*)-(?:poster|mobile-(?:h265|h264|vp9)|desktop-(?:h265|h264|vp9))\.(?:jpg|mp4|webm)/gi;
  for (const match of html.matchAll(existingBaseRegex)) {
    if (match[1]) currentBases.add(match[1]);
  }

  if (currentBases.size !== 1) return;
  const currentBase = Array.from(currentBases)[0];
  if (currentBase === nextBase) return;

  const sourcePattern = new RegExp(
    `(\\.\\/assets\\/video-optimized\\/)${currentBase}(-(?:poster|mobile-(?:h265|h264|vp9)|desktop-(?:h265|h264|vp9))\\.(?:jpg|mp4|webm))`,
    'g',
  );
  const updated = html.replace(sourcePattern, `$1${nextBase}$2`);
  if (updated !== html) {
    await fs.writeFile(indexHtmlPath, updated, 'utf8');
    console.log(`Refactored video references in index.html: ${currentBase} -> ${nextBase}`);
  }
}

async function bytesOf(filePath) {
  const stat = await fs.stat(filePath);
  return stat.size;
}

async function avgBitrateBps(filePath, durationSec) {
  const bytes = await bytesOf(filePath);
  return durationSec > 0 ? (bytes * 8) / durationSec : 0;
}

async function extractPoster(inputPath, outPath, width = 960) {
  await runCommand(ffmpegBin, [
    '-y',
    '-hide_banner',
    '-loglevel',
    'error',
    '-ss',
    '1.0',
    '-i',
    inputPath,
    '-frames:v',
    '1',
    '-vf',
    `scale=if(gt(iw\\,${width})\\,${width}\\,iw):-2:flags=lanczos`,
    '-q:v',
    '2',
    outPath,
  ]);
}

async function measureSsim(inputPath, outputPath, variantWidth) {
  const outputInfo = await getMediaInfo(outputPath);
  const refW = outputInfo.width > 0 ? outputInfo.width : variantWidth;
  const refH = outputInfo.height > 0 ? outputInfo.height : -2;
  const { stderr } = await runCommand(
    ffmpegBin,
    [
      '-hide_banner',
      '-loglevel',
      'info',
      '-i',
      inputPath,
      '-i',
      outputPath,
      '-filter_complex',
      `[0:v]scale=${refW}:${refH}:flags=lanczos,fps=30[ref];[1:v]fps=30[test];[ref][test]ssim`,
      '-f',
      'null',
      '-',
    ],
    true,
  );
  const match = stderr.match(/All:([0-9.]+)/);
  if (!match) {
    throw new Error(`Could not parse SSIM score for ${path.basename(outputPath)}`);
  }
  return Number(match[1]);
}

function hlsMasterCodecs() {
  return 'avc1.4d401f,mp4a.40.2';
}

async function buildHlsForInput(inputPath, baseName, includeAudio) {
  const hlsRoot = path.join(outDir, `${baseName}-hls`);
  await fs.mkdir(hlsRoot, { recursive: true });
  const variantManifests = [];

  for (const rung of hlsLadder) {
    const variantDir = path.join(hlsRoot, rung.name);
    await fs.mkdir(variantDir, { recursive: true });
    const playlistPath = path.join(variantDir, 'index.m3u8');
    const segmentPattern = path.join(variantDir, 'seg-%03d.m4s');
    const initName = 'init.mp4';

    const args = [
      '-y',
      '-hide_banner',
      '-loglevel',
      'error',
      '-i',
      inputPath,
      '-map_metadata',
      '-1',
      '-map_chapters',
      '-1',
      '-map',
      '0:v:0',
      '-c:v',
      'libx264',
      '-preset',
      'slow',
      '-profile:v',
      'main',
      '-level',
      '4.0',
      '-pix_fmt',
      'yuv420p',
      '-vf',
      scaleFilter(rung.width, 30),
      '-g',
      '90',
      '-keyint_min',
      '45',
      '-sc_threshold',
      '0',
      '-b:v',
      rung.videoBitrate,
      '-maxrate',
      rung.maxRate,
      '-bufsize',
      rung.bufSize,
    ];

    if (includeAudio) {
      args.push('-map', '0:a:0?');
      args.push('-c:a', 'aac', '-b:a', rung.audioBitrate, '-ac', '2', '-ar', '48000');
    } else {
      args.push('-an');
    }

    args.push(
      '-hls_time',
      '4',
      '-hls_playlist_type',
      'vod',
      '-hls_flags',
      'independent_segments',
      '-hls_segment_type',
      'fmp4',
      '-hls_fmp4_init_filename',
      initName,
      '-hls_segment_filename',
      segmentPattern,
      playlistPath,
    );

    await runCommand(ffmpegBin, args);
    variantManifests.push({ rung, playlistPath, variantDir });
  }

  const masterPath = path.join(hlsRoot, 'master.m3u8');
  const lines = ['#EXTM3U', '#EXT-X-VERSION:7'];
  for (const item of variantManifests) {
    const bandwidth = parseKbps(item.rung.maxRate) + (includeAudio ? parseKbps(item.rung.audioBitrate) : 0);
    const avgBandwidth = parseKbps(item.rung.videoBitrate) + (includeAudio ? parseKbps(item.rung.audioBitrate) : 0);
    const resolution = `${item.rung.width}x${Math.round((item.rung.width * 9) / 16)}`;
    lines.push(
      `#EXT-X-STREAM-INF:BANDWIDTH=${bandwidth},AVERAGE-BANDWIDTH=${avgBandwidth},RESOLUTION=${resolution},CODECS="${hlsMasterCodecs()}"`,
    );
    lines.push(`./${item.rung.name}/index.m3u8`);
  }
  await fs.writeFile(masterPath, `${lines.join('\n')}\n`, 'utf8');
  return { hlsRoot, masterPath };
}

const options = parseArgs(process.argv.slice(2));
if (options.help) {
  console.log('Usage: node scripts/optimize-video.mjs [--no-audio] [--keep-existing] [--skip-ssim]');
  console.log('  --no-audio       Remove audio tracks from output files.');
  console.log('  --keep-existing  Keep previous generated outputs in assets/video-optimized.');
  console.log('  --skip-ssim      Skip SSIM quality checks (faster).');
  process.exit(0);
}

await ensureBinaryExists(ffmpegBin, 'ffmpeg');
await ensureBinaryExists(ffprobeBin, 'ffprobe');
await fs.mkdir(srcDir, { recursive: true });
await fs.mkdir(outDir, { recursive: true });

if (!options.keepExisting) {
  await emptyDir(outDir);
}

const srcEntries = await fs.readdir(srcDir, { withFileTypes: true });
const candidateInputFiles = srcEntries
  .filter((entry) => entry.isFile() && acceptedInputPattern.test(entry.name))
  .map((entry) => path.join(srcDir, entry.name))
  .sort();
const inputFiles = await pickUniqueInputsByBase(candidateInputFiles);

if (inputFiles.length === 0) {
  console.error(`No source videos found in ${srcDir}.`);
  console.error('Add files like hero.mov or hero.mp4 and re-run `npm run optimize:video`.');
  process.exit(1);
}

let sourceBytesTotal = 0;
const records = [];
const processedBaseNames = new Set();

for (const inputPath of inputFiles) {
  const sourceBytes = await bytesOf(inputPath);
  sourceBytesTotal += sourceBytes;
  const mediaInfo = await getMediaInfo(inputPath);
  const baseName = path.basename(inputPath, path.extname(inputPath));
  processedBaseNames.add(baseName);
  const includeAudio = !options.noAudio && mediaInfo.hasAudio;

  console.log(`\nProcessing ${path.basename(inputPath)} (${mediaInfo.durationSec.toFixed(2)}s)`);

  const posterPath = path.join(outDir, `${baseName}-poster.jpg`);
  await extractPoster(inputPath, posterPath);
  records.push({
    type: 'poster',
    outputPath: posterPath,
    sourceBytes,
  });

  for (const variant of progressiveVariants) {
    const outputFile = progressiveName(baseName, variant);
    const outputPath = path.join(outDir, outputFile);
    const args = [
      '-y',
      '-hide_banner',
      '-loglevel',
      'error',
      '-i',
      inputPath,
      '-map_metadata',
      '-1',
      '-map_chapters',
      '-1',
      '-map',
      '0:v:0',
      '-c:v',
      variant.encoder,
      '-preset',
      'slow',
      '-crf',
      String(variant.crf),
      '-maxrate',
      variant.maxRate,
      '-bufsize',
      variant.bufSize,
      '-pix_fmt',
      'yuv420p',
      '-vf',
      scaleFilter(variant.maxWidth, variant.fps),
      '-g',
      '90',
      '-keyint_min',
      '45',
    ];

    if (variant.codec === 'h265') {
      args.push('-tag:v', 'hvc1', '-movflags', '+faststart');
    } else if (variant.codec === 'h264') {
      args.push('-movflags', '+faststart');
    } else if (variant.codec === 'vp9') {
      args.push('-b:v', variant.targetRate, '-row-mt', '1', '-tile-columns', '2', '-frame-parallel', '1');
    }

    if (includeAudio) {
      args.push('-map', '0:a:0?');
      if (variant.container === 'webm') {
        args.push('-c:a', 'libopus', '-b:a', variant.audioBitrate, '-ac', '2');
      } else {
        args.push('-c:a', 'aac', '-b:a', variant.audioBitrate, '-ac', '2', '-ar', '48000');
      }
    } else {
      args.push('-an');
    }

    args.push(outputPath);
    await runCommand(ffmpegBin, args);

    const avgBitrate = await avgBitrateBps(outputPath, mediaInfo.durationSec);
    if (avgBitrate > variant.maxAvgBitrate) {
      throw new Error(
        `Bitrate budget exceeded for ${outputFile}. Actual: ${toMbps(avgBitrate)} Mbps, budget: ${toMbps(variant.maxAvgBitrate)} Mbps`,
      );
    }

    let ssimScore = null;
    if (!options.skipSsim) {
      ssimScore = await measureSsim(inputPath, outputPath, variant.maxWidth);
      if (ssimScore < variant.ssimMin) {
        throw new Error(
          `SSIM check failed for ${outputFile}. Score ${ssimScore.toFixed(4)} is below threshold ${variant.ssimMin.toFixed(2)}.`,
        );
      }
    }

    records.push({
      type: 'progressive',
      profile: variant.profile,
      codec: variant.codec,
      outputPath,
      avgBitrate,
      ssimScore,
      sourceBytes,
      durationSec: mediaInfo.durationSec,
    });
  }

  const hls = await buildHlsForInput(inputPath, baseName, includeAudio);
  const hlsFiles = await fs.readdir(hls.hlsRoot, { recursive: true });
  let hlsBytes = 0;
  for (const rel of hlsFiles) {
    const full = path.join(hls.hlsRoot, String(rel));
    const stat = await fs.stat(full);
    if (stat.isFile()) hlsBytes += stat.size;
  }
  records.push({
    type: 'hls',
    outputPath: hls.masterPath,
    packageBytes: hlsBytes,
    sourceBytes,
  });
}

await refactorIndexVideoRefsIfNeeded(processedBaseNames);

const summaryLines = [];
let totalOutputBytes = 0;
for (const record of records) {
  if (record.type === 'poster') {
    const size = await bytesOf(record.outputPath);
    totalOutputBytes += size;
    summaryLines.push(`${path.basename(record.outputPath)} | ${toMB(size)} MB | poster`);
    continue;
  }
  if (record.type === 'hls') {
    totalOutputBytes += record.packageBytes;
    summaryLines.push(
      `${path.basename(path.dirname(record.outputPath))}/master.m3u8 | ${toMB(record.packageBytes)} MB | hls package (all ABR renditions)`,
    );
    continue;
  }
  const size = await bytesOf(record.outputPath);
  totalOutputBytes += size;
  const savings = ((1 - size / record.sourceBytes) * 100).toFixed(1);
  const ssimText = record.ssimScore === null ? 'ssim skipped' : `ssim ${record.ssimScore.toFixed(4)}`;
  summaryLines.push(
    `${path.basename(record.outputPath)} | ${toMB(size)} MB | avg ${toMbps(record.avgBitrate)} Mbps | ${record.profile}/${record.codec} | ${ssimText} | savings ${savings}%`,
  );
}

console.log('\nOutput summary');
for (const line of summaryLines) console.log(line);
console.log(`\nSource total: ${toMB(sourceBytesTotal)} MB (${inputFiles.length} file${inputFiles.length === 1 ? '' : 's'})`);
console.log(`Output artifacts total: ${toMB(totalOutputBytes)} MB (${records.length} artifacts)`);
console.log('Done. Wrote optimized videos to:', outDir);
