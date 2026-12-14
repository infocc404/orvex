import fs from 'node:fs/promises';
import path from 'node:path';
import sharp from 'sharp';
import pngToIco from 'png-to-ico';

const root = path.resolve('src-tauri/icons');
const source = await fs.readFile(path.join(root, 'orvex.svg'));
await fs.mkdir(root, { recursive: true });
const pngs = [];
for (const size of [32, 128, 256]) {
  const png = await sharp(source, { density: 384 })
    .resize(size, size, { fit: 'contain' })
    .png()
    .toBuffer();
  pngs.push(png);
  const filename = size === 256 ? '128x128@2x.png' : size === 32 ? '32x32.png' : '128x128.png';
  await fs.writeFile(path.join(root, filename), png);
}
const ico = await pngToIco(pngs);
await fs.writeFile(path.join(root, 'icon.ico'), ico);
console.log('Generated ORVEX PNG and Windows ICO icons from src-tauri/icons/orvex.svg');
