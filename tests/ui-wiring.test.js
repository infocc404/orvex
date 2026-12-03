import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

test('every visible button has an application binding', async () => {
  const html = await readFile(new URL('../src/renderer/index.html', import.meta.url), 'utf8');
  const app = await readFile(new URL('../src/renderer/js/app.js', import.meta.url), 'utf8');
  const ids = [...html.matchAll(/<button[^>]*id="([^"]+)"/g)].map(match => match[1]);
  const missing = ids.filter(id => !app.includes("$('" + id + "')") && !app.includes('getElementById("' + id + '")'));
  assert.deepEqual(missing, [], 'Unwired buttons: ' + missing.join(', '));
});
