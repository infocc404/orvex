import test from 'node:test';
import assert from 'node:assert/strict';
import { TOOL_CATALOG, TOOL_CATEGORIES, TOOL_STATUS_LABELS } from '../src/renderer/js/tool-catalog.js';

test("PDFora's 30 tools plus ORVEX's native open tool are represented", () => {
  assert.equal(TOOL_CATALOG.length, 31);
  assert.equal(TOOL_CATALOG.filter(tool => tool.id !== 'open').length, 30);
  assert.equal(new Set(TOOL_CATALOG.map(tool => tool.id)).size, 30);
});

test('every catalog tool has Arabic and English labels and a valid category', () => {
  const categories = new Set(TOOL_CATEGORIES.map(category => category.id));
  for (const tool of TOOL_CATALOG) {
    assert.ok(categories.has(tool.category), tool.id + ' category');
    assert.ok(tool.en.title && tool.en.description, tool.id + ' English copy');
    assert.ok(tool.ar.title && tool.ar.description, tool.id + ' Arabic copy');
    assert.ok(['ready', 'partial', 'planned'].includes(tool.status), tool.id + ' status');
  }
});

test('planned tools never expose executable actions', () => {
  for (const tool of TOOL_CATALOG.filter(item => item.status === 'planned')) {
    assert.equal(tool.action, null, tool.id + ' must not expose a fake action');
  }
});

test('available and limited tools have explicit action mappings', () => {
  for (const tool of TOOL_CATALOG.filter(item => item.status !== 'planned')) {
    assert.equal(typeof tool.action, 'string', tool.id + ' action');
  }
  assert.deepEqual(Object.keys(TOOL_STATUS_LABELS).sort(), ['partial', 'planned', 'ready']);
});
