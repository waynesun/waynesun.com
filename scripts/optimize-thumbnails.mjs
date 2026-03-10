import fs from 'node:fs/promises';
import path from 'node:path';
import sharp from 'sharp';

const rootDir = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const srcDir = path.join(rootDir, 'assets', 'src', 'thumbnails');
const outDir = path.join(rootDir, 'assets', 'optimized');

const widths = [760, 1520];
const avifQuality = 50;
const webpQuality = 72;
const jpgQuality = 72;

const toMB = (bytes) => (bytes / 1024 / 1024).toFixed(2);

const entries = await fs.readdir(srcDir, { withFileTypes: true });
const inputFiles = entries
  .filter((entry) => entry.isFile())
  .map((entry) => {
    const thumbnailMatch = /^Thumbnail=(\d\d)\.png$/i.exec(entry.name);
    if (thumbnailMatch) {
      return {
        inputPath: path.join(srcDir, entry.name),
        base: thumbnailMatch[1],
      };
    }

    const numericMatch = /^(\d\d)\.png$/i.exec(entry.name);
    if (numericMatch) {
      return {
        inputPath: path.join(srcDir, entry.name),
        base: numericMatch[1],
      };
    }

    return null;
  })
  .filter(Boolean)
  .sort((a, b) => a.base.localeCompare(b.base));

if (inputFiles.length === 0) {
  console.error(
    `No source thumbnails found in ${srcDir} (expected files like Thumbnail=01.png or 01.png).`,
  );
  process.exit(1);
}

await fs.mkdir(outDir, { recursive: true });

const existingOutputs = await fs.readdir(outDir, { withFileTypes: true });
await Promise.all(
  existingOutputs
    .filter((entry) => entry.isFile() && /\.(avif|webp|jpe?g)$/i.test(entry.name))
    .map((entry) => fs.unlink(path.join(outDir, entry.name))),
);

for (const { inputPath, base } of inputFiles) {

  for (const width of widths) {
    const baseOutput = path.join(outDir, `${base}-${width}`);
    const image = sharp(inputPath).resize({ width });

    await image.clone().avif({ quality: avifQuality, effort: 6 }).toFile(`${baseOutput}.avif`);
    await image.clone().webp({ quality: webpQuality, effort: 5 }).toFile(`${baseOutput}.webp`);
    await image
      .clone()
      .jpeg({ quality: jpgQuality, mozjpeg: true, chromaSubsampling: '4:2:0' })
      .toFile(`${baseOutput}.jpg`);
  }
}

const sumBytes = async (files) => {
  const stats = await Promise.all(files.map((file) => fs.stat(file)));
  return stats.reduce((total, stat) => total + stat.size, 0);
};

const outputEntries = await fs.readdir(outDir, { withFileTypes: true });
const outputFiles = outputEntries.filter((entry) => entry.isFile()).map((entry) => path.join(outDir, entry.name));

const avifFiles = outputFiles.filter((file) => file.endsWith('.avif')).sort();
const webpFiles = outputFiles.filter((file) => file.endsWith('.webp')).sort();
const jpgFiles = outputFiles.filter((file) => file.endsWith('.jpg') || file.endsWith('.jpeg')).sort();

const sourceBytes = await sumBytes(inputFiles.map((file) => file.inputPath));
const avifBytes = await sumBytes(avifFiles);
const webpBytes = await sumBytes(webpFiles);
const jpgBytes = await sumBytes(jpgFiles);

console.log(`Source PNG total: ${toMB(sourceBytes)} MB (${inputFiles.length} files)`);
console.log(`AVIF total: ${toMB(avifBytes)} MB (${avifFiles.length} files)`);
console.log(`WebP total: ${toMB(webpBytes)} MB (${webpFiles.length} files)`);
console.log(`JPEG total: ${toMB(jpgBytes)} MB (${jpgFiles.length} files)`);

if (sourceBytes > 0 && avifBytes > 0) {
  console.log(`AVIF savings vs source: ${((1 - avifBytes / sourceBytes) * 100).toFixed(1)}%`);
}
if (sourceBytes > 0 && webpBytes > 0) {
  console.log(`WebP savings vs source: ${((1 - webpBytes / sourceBytes) * 100).toFixed(1)}%`);
}
if (sourceBytes > 0 && jpgBytes > 0) {
  console.log(`JPEG savings vs source: ${((1 - jpgBytes / sourceBytes) * 100).toFixed(1)}%`);
}

console.log(`Done. Wrote optimized thumbnails to: ${outDir}`);
