import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { fitImageSize, normalizeCropRect } from '../src/renderer/js/scanner-editor.js';

test('scanner keeps image proportions within the PDF page working area', () => {
  assert.deepEqual(fitImageSize(4000, 3000), { width: 540, height: 405 });
  assert.deepEqual(fitImageSize(600, 1200), { width: 360, height: 720 });
});

test('scanner crop is clamped to the source image bounds', () => {
  assert.deepEqual(normalizeCropRect({ x: -4, y: 20, width: 900, height: 900 }, 640, 480),
    { x: 0, y: 20, width: 640, height: 460 });
});

test('scanner rejects invalid image dimensions', () => {
  assert.throws(() => fitImageSize(0, 100), /dimensions are invalid/);
});

test('camera scanner requests video only and has a file-import fallback', async () => {
  const scanner = await readFile(new URL('../src/renderer/js/scanner-editor.js', import.meta.url), 'utf8');
  assert.match(scanner, /getUserMedia\(\{ audio: false, video:/);
  assert.match(scanner, /scannerFile/);
  assert.match(scanner, /scannerChoose/);
});
