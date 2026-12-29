import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';

class Element {
  children = [];
  style = {};
  attachShadow() { this.shadowRoot = new Element(); }
  append(...items) { this.children.push(...items); }
  replaceChildren(...items) { this.children = items; }
  removeAttribute(key) { delete this[key]; }
  getAttribute(key) { return this[key]; }
  get firstChild() { return this.children[0]; }
  appendChild(child) { this.children.push(child); }
  removeChild(child) { this.children.splice(this.children.indexOf(child), 1); }
  setAttribute(key, value) { this[key] = value; }
  addEventListener() {}
}

function load(mutate = () => {}) {
  const document = {
    querySelector: () => null,
    createElement: () => new Element(),
    createElementNS: () => new Element(),
  };
  const source = readFileSync('wu-wind-compass-card_src.js', 'utf8');
  const translations = {};
  for (const lang of source.match(/const languages = '([^']+)'/)[1].split(' ')) {
    translations[lang] = JSON.parse(readFileSync(`translations/${lang}.json`));
  }
  mutate(translations);
  const input = source.slice(0, source.indexOf('const I18N =')) +
    'const I18N = translations;\n' + source.slice(source.indexOf('const languagesByTag'));
  return runInNewContext(input +
    '\n({Card: WuWindCompassCard, Editor: WuWindCompassCardEditor, I18N})', {
    translations, HTMLElement: Element, document, navigator: { language: 'en' },
    customElements: { get() {}, define() {} }, window: {},
  });
}

const config = { entity_direction: 'dir', entity_speed: 'speed', language: 'auto' };
function hass(language, state = '90') {
  return { language, states: { dir: { state }, speed: {
    state: '3.46', attributes: { unit_of_measurement: 'm/s' },
  } } };
}

test('live compass, header, editor and validation messages in every language', () => {
  const { Card, Editor, I18N } = load();
  const card = new Card();
  const editor = new Editor();
  editor.connectedCallback();
  card.setConfig(config);
  for (const [lang, dict] of Object.entries(I18N)) {
    card.hass = editor.hass = hass(lang);
    const { root, center, labels } = card._els;
    assert.equal(root.header, dict.wind);
    assert.equal(center.textContent, dict.card16[4]);
    assert.deepEqual([...labels].map(el => el.textContent),
      [...dict.card16].filter((_, i) => i % 2 === 0));
    const [, form, colors] = editor.shadowRoot.children;
    for (const field of form.schema) assert.ok(form.computeLabel(field).startsWith(dict[field.name]));
    assert.equal(form.schema.find(item => item.name === 'language').selector.select.options.length, 16);
    assert.equal(colors.firstChild.textContent, dict.colors);
    assert.equal(editor._colorRows[0].field.errorMessage, dict.invalidColor);
    assert.ok(card._els.svg['aria-label'].includes(dict.directions[4]));
    assert.throws(() => card.setConfig({}), { message: dict.required });
  }
});

test('regional tags, missing translations and unsupported languages', () => {
  const { Card } = load(dict => {
    delete dict.cs.wind;
    dict.cs.card16[4] = '';
  });
  const card = new Card();
  card.setConfig(config);
  for (const [tag, expected] of [['pt_br','pt-BR'], ['pt-PT','pt'], ['CS-cz','cs'], ['ja','en']]) {
    card.hass = hass(tag);
    assert.equal(card._reading.language, expected);
  }
  card.hass = hass('cs');
  assert.equal(card._els.root.header, 'Wind');
  assert.equal(card._els.center.textContent, 'E');
});

test('manual settings, normalization, smoothing, units and unavailable state', () => {
  const { Card } = load();
  const card = new Card();
  card.hass = hass('en', '-270');
  card.setConfig({ ...config, name: 'Station', language: 'cs', smooth_deg: 5 });
  const { root, wedge, speedT, center } = card._els;
  const path = wedge.d;
  assert.ok(path);
  card.hass = hass('de', '92');
  assert.equal(wedge.d, path);
  assert.equal(root.header, 'Station');
  assert.equal(center.textContent, 'V');
  assert.equal(speedT.textContent, '3,5 m/s');
  card.hass = hass('en', 'unavailable');
  assert.equal(center.textContent, '—');
  assert.equal(speedT.textContent, '3,5 m/s');
  assert.equal(wedge.d, undefined);
});
