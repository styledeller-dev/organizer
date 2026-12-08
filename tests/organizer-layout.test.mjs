import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const html = readFileSync(new URL('../organizer.html', import.meta.url), 'utf8');
const source = html.match(/<script>([\s\S]*?)<\/script>/)[1];

function extractFn(name) {
  const start = source.indexOf('function ' + name + '(');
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

function loadRender(name, sandbox = {}) {
  const out = { html: '' };
  const fullSandbox = {
    app: { set innerHTML(value) { out.html = value; } },
    esc: s => String(s == null ? '' : s),
    matchQ: () => true,
    sortedGroups: list => list,
    sortedVideos: list => list,
    renderGroupRow: () => '',
    renderVideoRow: () => '',
    findClient: () => ({ id: 'c', name: 'Клиент' }),
    findFormat: () => ({ id: 'f', name: 'Формат', script: [], storyboard: [] }),
    route: { screen: 'client', clientId: 'c' },
    state: { groups: [], videos: [], contentTypes: [], formats: [], clients: [] },
    viewMode: 'groups',
    selectMode: false,
    selected: [],
    currentTab: 'script',
    currentOrientation: 'v',
    normalizeUrl: s => s || '',
    ...sandbox
  };
  const dependencies = name === 'renderFormats' ? '\n' + extractFn('renderFormatRow') : name === 'renderRefItem' ? '\n' + extractFn('formatNumberWithDots') : '';
  vm.runInNewContext(extractFn(name) + dependencies + `\nglobalThis.__api = { ${name} };`, fullSandbox);
  return { api: fullSandbox.__api, out };
}

function order(haystack, needles) {
  const indexes = needles.map(needle => haystack.indexOf(needle));
  assert.ok(indexes.every(index => index !== -1), `missing one of: ${needles.join(', ')}\n${haystack}`);
  return indexes;
}

test('client: Refs button sits inside client under + group', () => {
  const { api, out } = loadRender('renderClient');
  api.renderClient();
  const indexes = order(out.html, ['+ группа', 'Рефы']);
  assert.ok(indexes[0] < indexes[1], out.html);
  assert.ok(out.html.includes('data-action="showRefs"'), out.html);
});

test('client: Formats button sits under shooting day', () => {
  const { api, out } = loadRender('renderClient');
  api.renderClient();
  const indexes = order(out.html, ['Спланировать съёмочный день', 'Форматы']);
  assert.ok(indexes[0] < indexes[1], out.html);
  assert.ok(out.html.includes('data-action="openFormats"'), out.html);
});

test('formats list: bars can be named and deleted with group-like design', () => {
  const { api, out } = loadRender('renderFormats', {
    state: { clients: [{ id: 'c', name: 'Клиент' }], formats: [{ id: 'f', clientId: 'c', name: 'Шоу', script: [], storyboard: [] }] },
    findClient: () => ({ id: 'c', name: 'Клиент' })
  });
  api.renderFormats();
  assert.ok(out.html.includes('class="vcard format-row"'), out.html);
  assert.ok(out.html.includes('data-action="renameFormatInline"'), out.html);
  assert.ok(out.html.includes('data-action="deleteFormat"'), out.html);
  assert.ok(source.includes("a === 'renameFormatInline'"), 'renameFormatInline handler exists');
  assert.ok(source.includes("a === 'deleteFormat'"), 'deleteFormat handler exists');
});

test('client action buttons are compact', () => {
  const { api, out } = loadRender('renderClient');
  api.renderClient();
  assert.ok(out.html.includes('btn-group'), out.html);
  assert.ok(out.html.includes('btn-refs'), out.html);
  assert.ok(out.html.includes('btn-shooting-day'), out.html);
  assert.ok(out.html.includes('btn-formats'), out.html);
  assert.ok(html.includes('.btn-shooting-day'), 'shooting day has its own size');
  assert.ok(html.includes('.btn-refs'), 'refs has its own size');
  assert.ok(html.includes('.btn-group'), 'group has medium size');
  assert.ok(html.includes('.btn-formats'), 'formats has medium size');
});

test('formats and refs buttons are red', () => {
  const { api, out } = loadRender('renderClient');
  api.renderClient();
  assert.ok(out.html.includes('data-action="openFormats"'), out.html);
  assert.ok(out.html.includes('data-action="showRefs"'), out.html);
  const formatsButton = out.html.slice(out.html.indexOf('data-action="openFormats"') - 60, out.html.indexOf('data-action="openFormats"') + 30);
  const refsButton = out.html.slice(out.html.indexOf('data-action="showRefs"') - 60, out.html.indexOf('data-action="showRefs"') + 30);
  assert.ok(formatsButton.includes('btn-add'), formatsButton);
  assert.ok(refsButton.includes('btn-add'), refsButton);
});

test('numbers use dots as thousands separators', () => {
  const { api } = loadRender('formatNumberWithDots');
  assert.equal(api.formatNumberWithDots('1000'), '1.000');
  assert.equal(api.formatNumberWithDots('10000'), '10.000');
  assert.equal(api.formatNumberWithDots('100000'), '100.000');
  assert.equal(api.formatNumberWithDots('1000000'), '1.000.000');
  assert.equal(api.formatNumberWithDots('1000300'), '1.000.300');
  assert.equal(api.formatNumberWithDots('1001000'), '1.001.000');
  assert.equal(api.formatNumberWithDots('999'), '999');
  assert.equal(api.formatNumberWithDots('696 тыс.'), '696 тыс.');
});

test('ref views and followers render formatted numbers', () => {
  const { api } = loadRender('renderRefItem');
  const itemHtml = api.renderRefItem({ id: 'i', url: '', views: '15291232', followers: '26400', format: '', hook: '', adaptation: '', comments: '', collapsed: false, canShootOneHour: false, profileAccount: false }, 1);
  assert.ok(itemHtml.includes('15.291.232'), itemHtml);
  assert.ok(itemHtml.includes('26.400'), itemHtml);
});

test('shooting day inputs use dark fields with readable text', () => {
  assert.ok(html.includes('.day-item input, .day-item textarea, .day-title'), html);
  assert.ok(html.includes('background:#101014'), html);
  assert.ok(html.includes('color:var(--fg)'), html);
});

test('inserted reference URLs render as red links instead of editable inputs', () => {
  const refItem = loadRender('renderRefItem');
  const itemHtml = refItem.api.renderRefItem({ id: 'i', url: 'https://example.com/video', views: '', followers: '', format: '', hook: '', adaptation: '', comments: '', collapsed: true }, 1);
  assert.ok(itemHtml.includes('<a class="ref-link ref-link-long ref-url-link"'), itemHtml);
  assert.ok(!itemHtml.includes('ref-url-input'), itemHtml);

  const format = loadRender('renderFormat', { findFormat: () => ({ id: 'f', name: 'Формат', reference: 'https://example.com/format', script: [], storyboard: [] }) });
  format.api.renderFormat();
  assert.ok(format.out.html.includes('<a class="ref-link ref-link-long ref-url-link"') || format.out.html.includes('<a class="ref-link"'), format.out.html);
  assert.ok(!format.out.html.includes('data-bind="reference"'), format.out.html);
});

test('format bar opens scenario hub with scenario, reference, script and storyboard', () => {
  const { api, out } = loadRender('renderFormat');
  api.renderFormat();
  assert.ok(out.html.includes('class="plot-box format-name-box"'), out.html);
  assert.ok(out.html.includes('суть формата'), out.html);
  assert.ok(out.html.includes('о чём формат в двух словах?'), out.html);
  assert.ok(out.html.includes('Референс'), out.html);
  assert.ok(out.html.includes('data-action="setTab" data-t="script"'), out.html);
  assert.ok(out.html.includes('data-action="setTab" data-t="story"'), out.html);
  assert.ok(out.html.includes('data-bind="plot"'), out.html);
  assert.ok(!out.html.includes('>Сюжет<'), out.html);
});

test('refs screen has only one add button and per-client folders', () => {
  const { api, out } = loadRender('renderRefs', {
    route: { screen: 'refs', clientId: 'c1' },
    findClient: () => ({ id: 'c1', name: 'Клиент' }),
    state: { refs: [
      { id: 'r1', clientId: 'c1', name: 'свои рефы', items: [] },
      { id: 'r2', clientId: 'c2', name: 'чужие рефы', items: [] }
    ] }
  });
  api.renderRefs();
  assert.ok(out.html.includes('свои рефы'), out.html);
  assert.ok(!out.html.includes('чужие рефы'), out.html);
  assert.ok(!out.html.includes('+ клиент'), out.html);
  assert.ok(!out.html.includes('Мои клиенты'), out.html);
  assert.equal((out.html.match(/data-action="addRef"/g) || []).length, 1, out.html);
  assert.ok(source.includes('clientId: route.clientId'), 'new refs are saved per client');
});

test('ref item has compact yes/no boxes for shooting time and profile account', () => {
  const { api } = loadRender('renderRefItem');
  const itemHtml = api.renderRefItem({ id: 'i', url: '', views: '', followers: '', format: '', hook: '', adaptation: '', comments: '', collapsed: false, canShootOneHour: true, profileAccount: false }, 1);
  assert.ok(itemHtml.includes('Снимается за час'), itemHtml);
  assert.ok(itemHtml.includes('Профильный аккаунт'), itemHtml);
  assert.ok(itemHtml.includes('data-action="toggleCanShootOneHour" data-value="true"'), itemHtml);
  assert.ok(itemHtml.includes('data-action="toggleCanShootOneHour" data-value="false"'), itemHtml);
  assert.ok(itemHtml.includes('data-action="toggleProfileAccount" data-value="true"'), itemHtml);
  assert.ok(itemHtml.includes('data-action="toggleProfileAccount" data-value="false"'), itemHtml);
  assert.ok(itemHtml.includes('ref-answer-btn yes on'), itemHtml);
  assert.ok(itemHtml.includes('ref-answer-btn no on'), itemHtml);
  assert.ok(html.includes('.ref-answer-btn.yes.on'), 'yes selected is green');
  assert.ok(html.includes('.ref-answer-btn.no.on'), 'no selected is red');
});
