import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const html = readFileSync(new URL('../organizer.html', import.meta.url), 'utf8');

function extractFn(source, name) {
  const start = source.indexOf('function ' + name);
  if (start === -1) throw new Error('function not found: ' + name);
  const braceStart = source.indexOf('{', start);
  let depth = 0;
  for (let i = braceStart; i < source.length; i++) {
    if (source[i] === '{') depth++;
    if (source[i] === '}') {
      depth--;
      if (depth === 0) return source.slice(start, i + 1);
    }
  }
  throw new Error('function not closed: ' + name);
}

function loadCore() {
  const scriptMatch = html.match(/<script>([\s\S]*?)<\/script>/);
  assert.ok(scriptMatch, 'inline script found');
  const source = scriptMatch[1];
  const sandbox = {};
  const core = `
    var sortKeys = [];
    ${extractFn(source, 'isOn')}
    ${extractFn(source, 'cmpMatch')}
    ${extractFn(source, 'sortedGroups')}
    ${extractFn(source, 'sortedVideos')}
    ${extractFn(source, 'pressSort')}
    globalThis.__api = {
      get sortKeys() { return sortKeys; },
      set sortKeys(v) { sortKeys = v; },
      isOn, cmpMatch, sortedGroups, sortedVideos, pressSort
    };
  `;
  vm.runInNewContext(core, sandbox);
  return sandbox.__api;
}

test('pressSort moves last press first, keeps previous order, never toggles off, no reset', () => {
  const api = loadCore();
  api.pressSort('ctype:green');
  api.pressSort('ctype:pink');
  api.pressSort('ctype:orange');
  assert.deepEqual([...api.sortKeys], ['ctype:orange', 'ctype:pink', 'ctype:green']);
  api.pressSort('ctype:blue');
  assert.deepEqual([...api.sortKeys], ['ctype:blue', 'ctype:orange', 'ctype:pink', 'ctype:green']);
  api.pressSort('ctype:orange');
  assert.deepEqual([...api.sortKeys], ['ctype:orange', 'ctype:blue', 'ctype:pink', 'ctype:green']);
  api.pressSort('ctype:blue');
  assert.deepEqual([...api.sortKeys], ['ctype:blue', 'ctype:orange', 'ctype:pink', 'ctype:green']);
  api.pressSort('ctype:green');
  assert.deepEqual([...api.sortKeys], ['ctype:green', 'ctype:blue', 'ctype:orange', 'ctype:pink']);
});

test('sortedGroups supports 10+ groups and 4 colors without truncating unselected groups', () => {
  const api = loadCore();
  const colors = ['green', 'pink', 'orange', 'blue'];
  const groups = Array.from({ length: 12 }, (_, i) => ({
    id: 'g' + i,
    name: 'Group ' + i,
    ctype: colors[i % colors.length]
  }));
  api.sortKeys = ['ctype:orange'];
  const sorted = api.sortedGroups(groups);
  assert.equal(sorted.length, 12);
  assert.deepEqual(sorted.slice(0, 3).map(g => g.id), ['g2', 'g6', 'g10']);
  assert.deepEqual(sorted.slice(3).map(g => g.id), groups.filter(g => g.ctype !== 'orange').map(g => g.id));
});
