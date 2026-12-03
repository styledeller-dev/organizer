import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const html = readFileSync(new URL('../organizer.html', import.meta.url), 'utf8');
const source = html.match(/<script>([\s\S]*?)<\/script>/)[1];

function element() {
  return {
    style: {},
    dataset: {},
    value: '',
    innerHTML: '',
    disabled: false,
    listeners: {},
    addEventListener(type, fn) { this.listeners[type] = fn; },
    appendChild() {},
    remove() {},
    click() {},
    focus() {},
    setAttribute() {},
    classList: { add() {}, remove() {}, toggle() {} }
  };
}

test('back from video opened in shooting day returns to shooting day', () => {
  const app = element();
  const elements = new Map();
  const storageData = new Map([[
    'producer-space-v1',
    JSON.stringify({
      clients: [{ id: 'c', name: 'Клиент' }],
      groups: [{ id: 'g', clientId: 'c', name: 'моторика' }],
      videos: [{ id: 'v', clientId: 'c', groupId: 'g', title: '1', orientation: 'v', plot: '', script: [], storyboard: [] }],
      shootingDays: [{ id: 'd', clientId: 'c', date: '', time: '', location: '', items: [{ id: 'i', type: 'video', videoId: 'v', time: '', comment: '' }], videoIds: ['v'] }],
      contentTypes: [],
      formats: [],
      refs: []
    })
  ]]);
  elements.set('app', app);

  const document = {
    getElementById(id) {
      if (!elements.has(id)) elements.set(id, element());
      return elements.get(id);
    },
    addEventListener() {},
    createElement() { return element(); },
    body: element(),
    documentElement: element()
  };
  const localStorage = {
    getItem(key) { return storageData.has(key) ? storageData.get(key) : null; },
    setItem(key, value) { storageData.set(key, String(value)); },
    removeItem(key) { storageData.delete(key); }
  };

  vm.runInNewContext(source, {
    document,
    localStorage,
    navigator: {},
    location: { href: 'http://localhost/', hash: '' },
    console,
    setTimeout(fn) { return 0; },
    clearTimeout() {},
    btoa: s => Buffer.from(s, 'binary').toString('base64'),
    atob: s => Buffer.from(s, 'base64').toString('binary')
  });

  function click(action, dataset = {}) {
    app.listeners.click({
      target: {
        closest(selector) {
          if (selector === '[data-action]') return { dataset: { action, ...dataset } };
          return null;
        }
      }
    });
  }

  click('openClient', { id: 'c' });
  click('openShootingDays');
  click('openShootingDay', { id: 'd' });
  click('openVideo', { videoId: 'v' });
  click('backGroup');

  assert.ok(app.innerHTML.includes('Съёмочный день'), app.innerHTML);
  assert.ok(app.innerHTML.includes('data-action="backShootingDays"'), app.innerHTML);
  assert.ok(!app.innerHTML.includes('data-action="addVideo"'), app.innerHTML);
});

test('empty block title input saves typed text', () => {
  const app = element();
  const elements = new Map();
  const saved = { clients: [{ id: 'c', name: 'Клиент' }], groups: [], videos: [], shootingDays: [], contentTypes: [], formats: [], refs: [] };
  const storageData = new Map([['producer-space-v1', JSON.stringify(saved)]]);
  elements.set('app', app);
  const document = {
    getElementById(id) { if (!elements.has(id)) elements.set(id, element()); return elements.get(id); },
    addEventListener() {},
    createElement() { return element(); },
    body: element(),
    documentElement: element()
  };
  const localStorage = { getItem(key) { return storageData.has(key) ? storageData.get(key) : null; }, setItem(key, value) { storageData.set(key, String(value)); }, removeItem(key) { storageData.delete(key); } };
  vm.runInNewContext(source, { document, localStorage, navigator: {}, location: { href: 'http://localhost/', hash: '' }, console, setTimeout() { return 0; }, clearTimeout() {}, btoa: s => Buffer.from(s, 'binary').toString('base64'), atob: s => Buffer.from(s, 'base64').toString('binary') });
  function click(action, dataset = {}) { app.listeners.click({ target: { closest(selector) { if (selector === '[data-action]') return { dataset: { action, ...dataset } }; return null; } } }); }
  click('openClient', { id: 'c' });
  click('openShootingDays');
  click('addShootingDay');
  const dayId = JSON.parse(storageData.get('producer-space-v1')).shootingDays[0].id;
  click('openShootingDay', { id: dayId });
  click('addEmptyBlock');
  const blockId = JSON.parse(storageData.get('producer-space-v1')).shootingDays[0].items.find(i => i.type === 'block').id;
  app.listeners.input({ target: { dataset: { bind: 'dayItem', id: blockId, field: 'title' }, value: 'название блока' } });
  const state = JSON.parse(storageData.get('producer-space-v1'));
  assert.equal(state.shootingDays[0].items.find(i => i.type === 'block').title, 'название блока');
});
