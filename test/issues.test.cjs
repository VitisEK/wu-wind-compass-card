// SPDX-License-Identifier: GPL-3.0-only
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { resolve } = require('node:path');
const { before, test } = require('node:test');
const { runInNewContext } = require('node:vm');

class Element extends EventTarget {
  constructor(tagName) {
    super();
    this.tagName = tagName;
    this.children = [];
    this.style = {};
  }

  attachShadow() {
    this.shadowRoot = new Element();
  }

  append(...children) {
    this.children.push(...children);
  }

  appendChild(child) {
    this.append(child);
  }

  setAttribute() {}

  find(tagName) {
    if (this.tagName === tagName) return this;
    for (const child of this.children) {
      const match = child.find(tagName);
      if (match) return match;
    }
  }
}

const registry = new Map();
const artifact = resolve(__dirname, '../wu-wind-compass-card.js');

before(() => {
  runInNewContext(readFileSync(artifact, 'utf8'), {
    HTMLElement: Element,
    document: { createElement: (tagName) => new Element(tagName) },
    customElements: {
      get: (name) => registry.get(name),
      define: (name, constructor) => registry.set(name, constructor),
    },
    navigator: { language: 'en-US' },
    window: {},
  }, { filename: artifact });
});

test('issue #3: the shipped file loads and registers the Lovelace elements', () => {
  assert.equal(typeof registry.get('wu-wind-compass-card'), 'function');
  assert.equal(typeof registry.get('wu-wind-compass-card-editor'), 'function');
});

test('issue #1: wind updates preserve the editor form and its uncommitted input', () => {
  const editor = new (registry.get('wu-wind-compass-card-editor'))();
  const sensor = 'sensor.wind_direction';
  editor.setConfig({ entity_direction: sensor });
  editor.connectedCallback();

  const form = editor.shadowRoot.find('ha-form');
  const field = editor.shadowRoot.find('ha-textfield');
  const draft = 'rgb(0, 100, ';
  field.value = draft;

  for (let direction = 0; direction < 100; direction++) {
    const hass = { language: 'en', states: { [sensor]: { state: String(direction) } } };
    editor.hass = hass;
    assert.equal(form.hass, hass);
  }

  assert.equal(editor.shadowRoot.find('ha-form'), form);
  assert.equal(editor.shadowRoot.find('ha-textfield'), field);
  assert.equal(field.value, draft);
});
