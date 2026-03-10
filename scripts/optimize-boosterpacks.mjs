import fs from 'node:fs/promises';
import path from 'node:path';
import sharp from 'sharp';

const rootDir = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const srcDir = path.join(rootDir, 'assets', 'src', 'boosterpacks');
const outDir = path.join(rootDir, 'assets', 'optimized', 'boosterpacks');

const width = 760;
const avifQuality = 50;
const webpQuality = 72;
const jpgQuality = 72;

const toMB = (bytes) => (bytes / 1024 / 1024).toFixed(2);

const slugify = (value) =>
  value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');

const entries = await fs.readdir(srcDir, { withFileTypes: true });
const inputFiles = entries
  .filter((entry) => entry.isFile() && /\.png$/i.test(entry.name))
  .map((entry) => path.join(srcDir, entry.name))
  .sort((a, b) => path.basename(a).localeCompare(path.basename(b), undefined, { numeric: true }));

if (inputFiles.length === 0) {
  console.error(`No source booster pack images found in ${srcDir}.`);
  process.exit(1);
}

await fs.mkdir(outDir, { recursive: true });

for (const inputPath of inputFiles) {
  const name = path.basename(inputPath, '.png');
  const baseOutput = path.join(outDir, `${slugify(name)}-${width}`);
  const image = sharp(inputPath).resize({ width });

  await image.clone().avif({ quality: avifQuality, effort: 6 }).toFile(`${baseOutput}.avif`);
  await image.clone().webp({ quality: webpQuality, effort: 5 }).toFile(`${baseOutput}.webp`);
  await image
    .clone()
    .jpeg({ quality: jpgQuality, mozjpeg: true, chromaSubsampling: '4:2:0' })
    .toFile(`${baseOutput}.jpg`);
}

const sumBytes = async (files) => {
  const stats = await Promise.all(files.map((file) => fs.stat(file)));
  return stats.reduce((total, stat) => total + stat.size, 0);
};

const outputEntries = await fs.readdir(outDir, { withFileTypes: true });
const outputFiles = outputEntries.filter((entry) => entry.isFile()).map((entry) => path.join(outDir, entry.name));

const sourceBytes = await sumBytes(inputFiles);
const avifBytes = await sumBytes(outputFiles.filter((file) => file.endsWith('.avif')));
const webpBytes = await sumBytes(outputFiles.filter((file) => file.endsWith('.webp')));
const jpgBytes = await sumBytes(outputFiles.filter((file) => file.endsWith('.jpg') || file.endsWith('.jpeg')));

console.log(`Source PNG total: ${toMB(sourceBytes)} MB (${inputFiles.length} files)`);
console.log(`AVIF total: ${toMB(avifBytes)} MB`);
console.log(`WebP total: ${toMB(webpBytes)} MB`);
console.log(`JPEG total: ${toMB(jpgBytes)} MB`);
console.log(`Done. Wrote optimized booster packs to: ${outDir}`);
