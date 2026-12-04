import test from 'node:test';
import assert from 'node:assert/strict';
import { createZipArchive, crc32 } from '../src/renderer/js/zip-archive.js';

test('CRC-32 matches the standard check value', () => {
  assert.equal(crc32(new TextEncoder().encode('123456789')), 0xcbf43926);
});

test('ZIP archive contains valid local, central and end records', () => {
  const archive = createZipArchive([
    { name: 'page-0001.png', bytes: Uint8Array.from([1, 2, 3, 4]) },
    { name: 'page-0002.png', bytes: Uint8Array.from([5, 6, 7]) }
  ]);
  const view = new DataView(archive.buffer);
  assert.equal(view.getUint32(0, true), 0x04034b50);
  assert.equal(view.getUint32(archive.length - 22, true), 0x06054b50);
  assert.equal(view.getUint16(archive.length - 12, true), 2);
  const centralOffset = view.getUint32(archive.length - 6, true);
  assert.equal(view.getUint32(centralOffset, true), 0x02014b50);
});

test('ZIP archive rejects unsafe names and empty input', () => {
  assert.throws(() => createZipArchive([]), /between 1 and 2,000/);
  assert.throws(() => createZipArchive([{ name: '../escape.txt', bytes: new Uint8Array() }]), /Invalid ZIP entry/);
});
