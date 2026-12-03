import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const html = readFileSync(new URL('../organizer.html', import.meta.url), 'utf8');
const source = html.match(/<script>([\s\S]*?)<\/script>/)[1];

function extractFn(name) {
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

function load(names, prelude = '', sandbox = {}) {
  const code = prelude + '\n' + names.map(extractFn).join('\n') + `\nglobalThis.__api = { ${names.join(', ')} };`;
  vm.runInNewContext(code, sandbox);
  return sandbox.__api;
}

test('shooting day: add day, add existing video once, remove video, keep rollik', () => {
  const sandbox = {};
  const api = load(['addShootingDay', 'addVideoToShootingDay', 'removeVideoFromShootingDay', 'syncDayItems'], 'function uid(){ return "id" + (++c); } var c = 0;', sandbox);
  const state = { shootingDays: [], videos: [{ id: 'v1', clientId: 'c', groupId: 'g', title: 'X' }] };
  const day = api.addShootingDay(state, 'c', '2026-12-02', '10:00', 'Коворкинг');
  assert.ok(day.id);
  assert.equal(state.shootingDays.length, 1);
  assert.equal(day.date, '2026-12-02');
  assert.equal(day.time, '10:00');
  assert.equal(day.location, 'Коворкинг');
  assert.deepEqual([...day.videoIds], []);
  assert.equal(api.addVideoToShootingDay(state, day.id, 'v1'), true);
  assert.equal(api.addVideoToShootingDay(state, day.id, 'v1'), false);
  assert.deepEqual([...day.videoIds], ['v1']);
  assert.equal(api.removeVideoFromShootingDay(state, day.id, 'v1'), true);
  assert.deepEqual([...day.videoIds], []);
  assert.equal(state.videos.length, 1);
});

test('refs: client button, add ref item fields', () => {
  const html = readFileSync(new URL('../organizer.html', import.meta.url), 'utf8');
  assert.ok(html.includes('data-action="showRefs"'));
  assert.ok(html.includes('function renderRefs()'));
  assert.ok(html.includes('data-action="addRef"'));
  assert.ok(html.includes('data-action="addRefItem"'));
  assert.ok(html.includes('data-bind="ref"') && html.includes('data-field="url"'));
  assert.ok(html.includes('👁'));
  assert.ok(html.includes('👤'));
  assert.ok(html.includes('data-action="toggleCanShootOneHour"'));
  assert.ok(html.includes('Наша адаптация'));
});

test('scenario PDF: separate mode, pdf input, embedded viewer, remove PDF', () => {
  const html = readFileSync(new URL('../organizer.html', import.meta.url), 'utf8');
  assert.ok(html.includes('data-mode="pdf"'));
  assert.ok(html.includes('id="pdfInput" accept="application/pdf,.pdf"'));
  assert.ok(html.includes('data-action="addScriptPdf"'));
  assert.ok(html.includes('data-action="delScriptPdf"'));
  assert.ok(html.includes('class="pdf-viewer"'));
  assert.ok(html.includes('data-action="toggleScriptPdfCollapse"'));
  assert.ok(html.includes("a === 'toggleScriptPdfCollapse'"));
  assert.ok(html.includes('readAsDataURL'));
});

test('scenario constructor: 6 columns incl plan, OK converts rows to frames with notes', () => {
  const api = load(['constructorRowsToScript'], 'function uid(){ return "id" + Math.random(); }');
  const rows = [
    { number: '1', location: 'Коворкинг', shot: 'общий', inFrame: 'человек', sound: 'реплика', notes: 'комментарий' },
    { number: '2', location: '', shot: '', inFrame: '', sound: '', notes: '' }
  ];
  const script = api.constructorRowsToScript(rows);
  assert.equal(script.length, 1);
  assert.equal(script[0].location, 'Коворкинг');
  assert.equal(script[0].shot, 'общий');
  assert.equal(script[0].inFrame, 'человек');
  assert.equal(script[0].sound, 'реплика');
  assert.equal(script[0].notes, 'комментарий');
  assert.equal(script[0].color, '');
  assert.equal(script[0].collapsed, true);
});

test('normalizeState rejects malformed shared/imported data and preserves archived', () => {
  const api = load(['defaultContentTypes', 'empty', 'normalizeState', 'uid', 'sanitizeColor']);
  assert.deepEqual([...api.normalizeState({ clients: {}, groups: 1, videos: 'x' }).clients], []);
  const s = api.normalizeState({ clients: [{ id: 'c', name: 'X' }], groups: [{ id: 'g', clientId: 'c', name: 'G', archived: true }], videos: [], contentTypes: [] });
  assert.equal(s.groups[0].archived, true);
  assert.equal(s.contentTypes.length, 4);
});

test('shared link: base64url unicode round trip, invalid -> null, no crash', () => {
  const sandbox = { location: { hash: '' }, showModal() {}, btoa, atob, unescape, escape };
  const api = load(['defaultContentTypes', 'empty', 'normalizeState', 'uid', 'sanitizeColor', 'base64UrlEncode', 'base64UrlDecode', 'readSharedState'], '', sandbox);
  const state = { clients: [{ id: 'c', name: 'Коворкинг 🎬' }], groups: [], videos: [], contentTypes: api.defaultContentTypes() };
  sandbox.location.hash = '#data=' + api.base64UrlEncode(JSON.stringify(state));
  const shared = api.readSharedState();
  assert.equal(shared.clients[0].name, 'Коворкинг 🎬');
  sandbox.location.hash = '#data=' + api.base64UrlEncode(JSON.stringify({ clients: {}, groups: 1, videos: [] }));
  const badShape = api.readSharedState();
  assert.ok(badShape === null || (Array.isArray(badShape.clients) && Array.isArray(badShape.groups) && Array.isArray(badShape.videos)));
  sandbox.location.hash = '#data=not-base64!!!';
  assert.equal(api.readSharedState(), null);
});

test('attribute escaping and color sanitizing prevent injected markup', () => {
  const api = load(['esc', 'sanitizeColor']);
  assert.equal(api.esc('g" onmouseover="alert(1)'), 'g&quot; onmouseover=&quot;alert(1)');
  assert.equal(api.sanitizeColor('#fff" onmouseover="alert(1)'), '');
  assert.equal(api.sanitizeColor('#30d158'), '#30d158');
});
