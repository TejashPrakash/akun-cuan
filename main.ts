// u-akun-cuan-first-note-badge-presentation-sprint-43a29b52
// Generates a FIRST NOTE badge image to /output/entry.png
// Node 22 - pure TypeScript, no external dependencies
// Uses zlib + CRC32 built-in modules for PNG encoding

import * as zlib from 'node:zlib';

// 32-bit CRC32 lookup table
const crcTable: Uint32Array = new Uint32Array(256);
function initCrcTable(): void {
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) {
      c = (c & 1) ? (0xedb88320 ^ (c >>> 1)) : (c >>> 1);
    }
    crcTable[n] = c >>> 0;
  }
}
initCrcTable();

function crc32(data: Buffer): number {
  let crc = 0xffffffff >>> 0;
  for (let i = 0; i < data.length; i++) {
    crc = crcTable[(crc ^ data[i]) & 0xff] ^ (crc >>> 8);
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function writePNGChunk(type: string, data: Buffer): Buffer {
  const typeBuf = Buffer.from(type, 'ascii');
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const crcInput = Buffer.concat([typeBuf, data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(crcInput), 0);
  return Buffer.concat([len, typeBuf, data, crc]);
}

function writePNGChunkRaw(type: string, len: number): Buffer {
  const typeBuf = Buffer.from(type, 'ascii');
  const lenBuf = Buffer.alloc(4);
  lenBuf.writeUInt32BE(len, 0);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(typeBuf), 0);
  return Buffer.concat([lenBuf, typeBuf, Buffer.alloc(0), crc]);
}

function encodePNG(pixels: Buffer, width: number, height: number): Buffer {
  // PNG signature
  const sig = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

  // IHDR: width, height, bit depth 8, color type 2 (RGB), compression 0, filter 0, interlace 0
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8;  // bit depth
  ihdr[9] = 2;  // color type (truecolor)
  ihdr[10] = 0; // compression
  ihdr[11] = 0; // filter
  ihdr[12] = 0; // interlace

  // Build scanline data with filter byte 0 (none) per row
  const rowSize = width * 3;
  const rawRows: Buffer[] = [];
  for (let y = 0; y < height; y++) {
    const row = Buffer.alloc(rowSize + 1);
    row[0] = 0; // filter: none
    pixels.copy(row, 1, y * rowSize, (y + 1) * rowSize);
    rawRows.push(row);
  }
  const rawData = Buffer.concat(rawRows);

  // Compress with zlib (deflate)
  const compressed = zlib.deflateSync(rawData, { level: 9 });

  // IDAT chunk
  const idat = writePNGChunk('IDAT', compressed);

  // IEND chunk
  const iend = writePNGChunkRaw('IEND', 0);

  return Buffer.concat([sig, writePNGChunk('IHDR', ihdr), idat, iend]);
}

// Draw a FIRST NOTE badge image
function drawBadge(width: number, height: number): Buffer {
  const size = width * height * 3;
  const pixels = Buffer.alloc(size);

  const cx = width / 2;
  const cy = height / 2;
  const r = Math.min(width, height) * 0.38;

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const idx = (y * width + x) * 3;
      const dx = x - cx;
      const dy = y - cy;
      const d2 = dx * dx + dy * dy;

      let rCol = 245;
      let gCol = 245;
      let bCol = 245; // light grey background

      // Circle badge background (deep purple/navy)
      if (d2 <= r * r) {
        rCol = 30;
        gCol = 20;
        bCol = 60;
      }

      // "FIRST NOTE" text block (center band)
      const textBand = Math.abs(dy) < r * 0.28;
      const inCircle = d2 <= r * r * 0.9;

      if (textBand && inCircle) {
        rCol = 255; gCol = 255; bCol = 255; // white text background
      }

      // First note stamp circle (left side)
      const noteR = r * 0.22;
      const noteCX = cx - r * 0.35;
      const noteCY = cy;
      const noteD2 = (x - noteCX) ** 2 + (y - noteCY) ** 2;

      if (noteD2 <= noteR * noteR) {
        rCol = 220;
        gCol = 60;
        bCol = 60; // red note stamp
      } else if (noteD2 <= (noteR * 1.12) ** 2) {
        rCol = 180;
        gCol = 40;
        bCol = 40; // red border
      }

      // Exclamation mark inside note circle
      const exclR = noteR * 0.45;
      if (Math.abs(x - noteCX) < exclR * 0.35 && Math.abs(y - noteCY) < exclR * 0.6 && noteD2 <= noteR * noteR * 0.7) {
        rCol = 255;
        gCol = 255;
        bCol = 255; // white exclamation
      }

      pixels[idx] = rCol;
      pixels[idx + 1] = gCol;
      pixels[idx + 2] = bCol;
    }
  }

  return pixels;
}

function main(): void {
  const width = 1024;
  const height = 1024;

  const pixels = drawBadge(width, height);
  const png = encodePNG(pixels, width, height);

  // Write to /output/entry.png
  const fs = await import('node:fs');
  const outDir = '/output';
  try {
    fs.mkdirSync(outDir, { recursive: true });
  } catch {
    // directory may already exist
  }
  fs.writeFileSync('/output/entry.png', png);
  console.log('/output/entry.png');
}

main();

export {};