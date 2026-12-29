/*! SPDX-License-Identifier: GPL-3.0-only */
'use strict';

var DEG2RAD = Math.PI / 180;
const BAND_WIDTH = 16;

// ===== i18n =====
var I18N = {
  en: {
    card8: ['N','NE','E','SE','S','SW','W','NW'],
    card16: ['N','NNE','NE','ENE','E','ESE','SE','SSE','S','SSW','SW','WSW','W','WNW','NW','NNW'],
    directions: ['north', 'north-northeast', 'northeast', 'east-northeast', 'east', 'east-southeast', 'southeast', 'south-southeast', 'south', 'south-southwest', 'southwest', 'west-southwest', 'west', 'west-northwest', 'northwest', 'north-northwest'],
    direction: 'Wind direction', speed: 'Wind speed', unavailable: 'unavailable', colors: 'Colors',
    fields: {
      name: 'Title', entity_direction: 'Direction sensor', entity_speed: 'Speed sensor',
      show_speed: 'Show wind speed', speed_unit: 'Speed unit override', language: 'Language',
      size: 'Compass size', wedge_width_deg: 'Pointer width', smooth_deg: 'Direction smoothing',
      font_center_px: 'Direction text size', font_labels_px: 'Compass label size', font_speed_px: 'Speed text size',
      wedge_color: 'Pointer color', segment_color: 'Segment color', outer_stroke: 'Outer ring color',
      label_color: 'Compass label color', center_text_color: 'Direction text color', speed_color: 'Speed text color',
    },
    auto: 'Automatic (Home Assistant language)',
  },
  cs: {
    // 8-směrná růžice
    card8: ['S','SV','V','JV','J','JZ','Z','SZ'],
    // 16-směrná růžice (české zkratky)
    card16: ['S','SSV','SV','VSV','V','VJV','JV','JJV','J','JJZ','JZ','ZJZ','Z','ZSZ','SZ','SSZ'],
    directions: ['sever', 'severoseverovýchod', 'severovýchod', 'východoseverovýchod', 'východ', 'východojihovýchod', 'jihovýchod', 'jihojihovýchod', 'jih', 'jihojihozápad', 'jihozápad', 'západojihozápad', 'západ', 'západoseverozápad', 'severozápad', 'severoseverozápad'],
    direction: 'Směr větru', speed: 'Rychlost větru', unavailable: 'nedostupný', colors: 'Barvy',
    fields: {
      name: 'Nadpis', entity_direction: 'Senzor směru', entity_speed: 'Senzor rychlosti',
      show_speed: 'Zobrazit rychlost větru', speed_unit: 'Vlastní jednotka rychlosti', language: 'Jazyk',
      size: 'Velikost kompasu', wedge_width_deg: 'Šířka šipky', smooth_deg: 'Vyhlazení směru',
      font_center_px: 'Velikost textu směru', font_labels_px: 'Velikost popisků kompasu', font_speed_px: 'Velikost textu rychlosti',
      wedge_color: 'Barva šipky', segment_color: 'Barva segmentů', outer_stroke: 'Barva vnějšího kruhu',
      label_color: 'Barva popisků kompasu', center_text_color: 'Barva textu směru', speed_color: 'Barva textu rychlosti',
    },
    auto: 'Automaticky (jazyk Home Assistantu)',
  }
};

const COLORS = {
  wedge_color: { value: 'var(--accent-color)', picker: '#03a9f4' },
  segment_color: { value: 'rgba(3, 169, 244, 0.18)', picker: '#80d6f7' },
  outer_stroke: { value: 'var(--ha-card-border-color, rgba(127,127,127,0.35))', picker: '#9e9e9e' },
  label_color: { value: 'var(--secondary-text-color)', picker: '#9e9e9e' },
  center_text_color: { value: 'var(--primary-text-color)', picker: '#ffffff' },
  speed_color: { value: 'var(--secondary-text-color)', picker: '#9e9e9e' },
};

const SPEED_FORMATS = {
  en: new Intl.NumberFormat('en', { maximumFractionDigits: 1, useGrouping: false }),
  cs: new Intl.NumberFormat('cs', { maximumFractionDigits: 1, useGrouping: false }),
};

function resolveLanguage(hass, configuredLanguage) {
  const override = typeof configuredLanguage === 'string' ? configuredLanguage.trim().toLowerCase() : '';
  const language = override && override !== 'auto'
    ? override
    : hass?.language || hass?.locale?.language || navigator.language || 'en';
  return language.slice(0, 2).toLowerCase() === 'cs' ? 'cs' : 'en';
}

function parseNumber(value) {
  if (typeof value !== 'number' && (typeof value !== 'string' || !value.trim())) return null;
  const number = Number(value);
  return Number.isFinite(number) ? number : null;
}

function configNumber(value, fallback, min, max = Infinity) {
  const number = parseNumber(value);
  return number !== null && number >= min && number <= max ? number : fallback;
}

function validColor(value) {
  if (typeof value !== 'string') return false;
  let color = value.trim();
  // Validate theme references and their fallbacks before handing them to the color property.
  while (/^var\(/i.test(color)) {
    const variable = /^var\(\s*--[\w-]+\s*(?:,\s*([\s\S]+))?\)$/i.exec(color);
    if (!variable) return false;
    if (!variable[1]) return true;
    color = variable[1].trim();
  }
  return Boolean(color) && CSS.supports('color', color);
}

class WuWindCompassCard extends HTMLElement {
  constructor() {
    super();
    this._config = null;
    this._hass = null;
    this._lastDir = null;
    this.attachShadow({ mode: 'open' });
  }

  static get version() { return '1.5.1'; }

  // Lovelace GUI editor hooks
  static async getConfigElement() {
    return document.createElement('wu-wind-compass-card-editor');
  }
  static getStubConfig(hass, entities) {
    const pick = (list, pred) => (list || []).find((e) => pred(e)) || '';
    const dir = pick(entities, (e) => e.endsWith('_bearing') || e.includes('wind') && e.includes('dir')) || '';
    const spd = pick(entities, (e) => e.includes('wind') && (e.includes('speed') || e.endsWith('_spd'))) || '';
    return { entity_direction: dir, entity_speed: spd || undefined, size: 220, wedge_width_deg: 22.5 };
  }

  setConfig(config) {
    if (!config || !config.entity_direction) {
      throw new Error('entity_direction is required');
    }

    if (this._config?.entity_direction !== config.entity_direction) this._lastDir = null;
    this._config = {
      name: config.name || 'Wind',
      entity_direction: config.entity_direction,
      entity_speed: config.entity_speed || null,
      speed_unit: typeof config.speed_unit === 'string' ? config.speed_unit.trim() : '',
      show_speed: config.show_speed !== false,
      size: configNumber(config.size, 220, 52),
      language: config.language || null, // 'en', 'cs' (auto if null)
      // visual tuning
      wedge_width_deg: configNumber(config.wedge_width_deg, 22.5, 0.1, 359),
      smooth_deg: configNumber(config.smooth_deg, 0, 0, 180),
      // fonts (slightly larger by default)
      font_labels_px: configNumber(config.font_labels_px, 14, 1),
      font_center_px: configNumber(config.font_center_px, 28, 1),
      font_speed_px: configNumber(config.font_speed_px, 13, 1)
    };
    for (const [key, color] of Object.entries(COLORS)) {
      this._config[key] = validColor(config[key]) ? config[key] : color.value;
    }

    this._build();
    this._updateFromHass();
  }

  getCardSize() { return 3; }

  set hass(hass) {
    this._hass = hass;
    if (this._config) this._updateFromHass();
  }

  _updateFromHass() {
    const config = this._config;
    const states = this._hass?.states;
    const directionState = states?.[config.entity_direction]?.state;
    const speed = config.show_speed && config.entity_speed ? states?.[config.entity_speed] : undefined;
    const speedState = speed?.state;
    const unit = config.speed_unit || speed?.attributes?.unit_of_measurement || '';
    const language = resolveLanguage(this._hass, config.language);
    const previous = this._reading;
    const languageChanged = previous?.language !== language;
    const speedChanged = previous?.speedState !== speedState || previous?.unit !== unit;

    if (previous && !languageChanged && !speedChanged && previous.directionState === directionState) return;

    let direction = this._lastDir;
    if (!previous || previous.directionState !== directionState) {
      const degrees = parseNumber(directionState);
      direction = degrees === null ? null : ((degrees % 360) + 360) % 360;
      if (direction !== null && this._lastDir !== null) {
        const delta = ((direction - this._lastDir + 540) % 360) - 180;
        if (Math.abs(delta) < config.smooth_deg) direction = this._lastDir;
      }
    }
    const directionChanged = !previous || direction !== this._lastDir;
    this._lastDir = direction;
    this._reading = { directionState, speedState, unit, language };
    if (!directionChanged && !languageChanged && !speedChanged) return;

    const strings = I18N[language];
    if (languageChanged) this._renderLabels(strings.card8);
    if (directionChanged) this._updateWedge(direction);
    const cardinal = direction === null ? null : Math.floor(((direction + 11.25) % 360) / 22.5);
    if (directionChanged || languageChanged) {
      const label = cardinal === null ? '—' : strings.card16[cardinal];
      if (this._els.center.textContent !== label) this._els.center.textContent = label;
    }

    const speedText = this._els.speedT;
    if (speedText && (speedChanged || languageChanged)) {
      const value = parseNumber(speedState);
      const text = value === null ? '' : SPEED_FORMATS[language].format(value) + (unit ? ' ' + unit : '');
      if (speedText.textContent !== text) speedText.textContent = text;
    }
    const description = cardinal === null ? strings.unavailable : strings.directions[cardinal];
    const speedDescription = speedText?.textContent ? `. ${strings.speed}: ${speedText.textContent}` : '';
    const label = `${strings.direction}: ${description}${speedDescription}`;
    if (this._els.svg.getAttribute('aria-label') !== label) this._els.svg.setAttribute('aria-label', label);
  }

  _polar(cx, cy, r, deg) {
    var rad = deg * DEG2RAD;
    return [cx + r * Math.sin(rad), cy - r * Math.cos(rad)];
  }

  _arcPath(cx, cy, r, startDeg, endDeg) {
    var s = this._polar(cx, cy, r, startDeg);
    var e = this._polar(cx, cy, r, endDeg);
    var sweep = 1;
    var large = ((endDeg - startDeg + 360) % 360) > 180 ? 1 : 0;
    return 'M ' + s[0] + ' ' + s[1] + ' A ' + r + ' ' + r + ' 0 ' + large + ' ' + sweep + ' ' + e[0] + ' ' + e[1];
  }

  // ===== UI build =====
  _build() {
    var size = this._config.size;
    var r = size / 2;
    var outerR = r - 6;        // outer ring radius
    var innerBandR = r - 18;   // radius of the segmented band

    var root = document.createElement('ha-card');
    if (this._config.name) root.header = this._config.name;

    var style = document.createElement('style');
    style.textContent = `
      :host { display: block; }
      ha-card { padding: 8px 8px 6px; }
      .wrap { width: 100%; margin: 0 auto; }
      svg { display: block; width: 100%; height: auto; overflow: visible; }
      .outer { fill: none; stroke: currentColor; stroke-width: 2; }
      .segment { fill: none; stroke: currentColor; stroke-linecap: round; }
      .labels { fill: currentColor; font-weight: 600; text-anchor: middle; }
      .centerText { fill: currentColor; font-weight: 700; text-anchor: middle; dominant-baseline: middle; }
      .speed { fill: currentColor; text-anchor: middle; dominant-baseline: hanging; }
      .wedge { fill: currentColor; }
    `;

    var wrap = document.createElement('div');
    wrap.className = 'wrap';
    wrap.style.maxWidth = size + 'px';

    var svgNS = 'http://www.w3.org/2000/svg';
    var svg = document.createElementNS(svgNS, 'svg');
    svg.setAttribute('viewBox', '0 0 ' + size + ' ' + size);
    svg.setAttribute('role', 'img');

    // Outer circle (thin grey stroke)
    var outer = document.createElementNS(svgNS, 'circle');
    outer.setAttribute('cx', r); outer.setAttribute('cy', r); outer.setAttribute('r', outerR);
    outer.setAttribute('class', 'outer');
    outer.style.color = this._config.outer_stroke;
    svg.appendChild(outer);

    // Segmented inner band (4 arcs)
    var segmentsG = document.createElementNS(svgNS, 'g');
    segmentsG.style.color = this._config.segment_color;
    var gap = 6; // degrees gap around cardinal points
    for (var i = 0; i < 4; i++) {
      var start = i * 90 + gap;
      var end = (i + 1) * 90 - gap;
      var p = this._arcPath(r, r, innerBandR, start, end);
      var path = document.createElementNS(svgNS, 'path');
      path.setAttribute('d', p);
      path.setAttribute('class', 'segment');
      path.setAttribute('stroke-width', BAND_WIDTH);
      segmentsG.appendChild(path);
    }
    svg.appendChild(segmentsG);

    // Direction wedge (triangular pointer)
    var wedge = document.createElementNS(svgNS, 'path');
    wedge.setAttribute('class', 'wedge');
    wedge.style.color = this._config.wedge_color;
    svg.appendChild(wedge);

    // Labels around band (8 directions)
    var labelsG = document.createElementNS(svgNS, 'g');
    labelsG.setAttribute('class', 'labels');
    labelsG.style.color = this._config.label_color;
    labelsG.style.fontSize = this._config.font_labels_px + 'px';
    svg.appendChild(labelsG);
    const labels = Array.from({ length: 8 }, (_, index) => {
      const [x, y] = this._polar(r, r, innerBandR, index * 45);
      const text = document.createElementNS(svgNS, 'text');
      text.setAttribute('x', x);
      text.setAttribute('y', y + 2);
      labelsG.appendChild(text);
      return text;
    });

    // Center big cardinal + optional speed
    var center = document.createElementNS(svgNS, 'text');
    center.setAttribute('x', r); center.setAttribute('y', r);
    center.setAttribute('class', 'centerText');
    center.style.color = this._config.center_text_color;
    center.style.fontSize = this._config.font_center_px + 'px';
    center.textContent = '—';
    svg.appendChild(center);

    let speedT = null;
    if (this._config.show_speed) {
      speedT = document.createElementNS(svgNS, 'text');
      speedT.setAttribute('x', r);
      speedT.setAttribute('y', r + (this._config.font_center_px * 0.65));
      speedT.setAttribute('class', 'speed');
      speedT.style.color = this._config.speed_color;
      speedT.style.fontSize = this._config.font_speed_px + 'px';
      svg.appendChild(speedT);
    }

    wrap.appendChild(svg);

    root.appendChild(style);
    root.appendChild(wrap);

    this._els = { r, innerBandR, svg, wedge, center, speedT, labels };
    this._reading = undefined;

    this.shadowRoot.replaceChildren(root);
  }

  _renderLabels(card8) {
    this._els.labels.forEach((text, index) => { text.textContent = card8[index]; });
  }

  // ===== update =====
  _updateWedge(dir) {
    const { r, innerBandR, wedge } = this._els;
    if (dir === null) {
      wedge.removeAttribute('d');
      return;
    }

    // Wedge geometry
    var w = this._config.wedge_width_deg;
    var a1 = dir - w/2;
    var a2 = dir + w/2;
    var baseR = innerBandR - (BAND_WIDTH * 0.45);  // inner base of the triangle
    var tipR  = innerBandR + (BAND_WIDTH * 0.8);   // tip extends a bit outside the band

    var p1 = this._polar(r, r, baseR, a1);
    var p2 = this._polar(r, r, tipR, dir);
    var p3 = this._polar(r, r, baseR, a2);
    var d = 'M ' + p1[0] + ' ' + p1[1] + ' L ' + p2[0] + ' ' + p2[1] + ' L ' + p3[0] + ' ' + p3[1] + ' Z';
    wedge.setAttribute('d', d);
  }
}

if (!customElements.get('wu-wind-compass-card')) {
  customElements.define('wu-wind-compass-card', WuWindCompassCard);
  try { console.info('%cWU Wind Compass Card loaded v' + WuWindCompassCard.version, 'color:#03a9f4'); } catch(e) {}
}

window.customCards = window.customCards || [];
window.customCards.push({
  type: 'wu-wind-compass-card',
  name: 'WU Wind Compass Card',
  description: 'Compass-style wind direction card with wedge & segmented band. i18n: en, cs',
});

// ========== Editor (GUI) ==========
class WuWindCompassCardEditor extends HTMLElement {
  constructor() {
    super();
    this._config = {};
    this.attachShadow({ mode: 'open' });
  }

  set hass(hass) {
    this._hass = hass;
    if (!this._form) return;
    this._form.hass = hass;
    this._syncLanguage();
  }

  setConfig(config) {
    this._config = { ...config };
    if (this._config.language === 'auto') delete this._config.language;
    if (this._form) this._syncConfig();
  }

  connectedCallback() {
    if (!this._form) {
      // HA can load its card form components lazily.
      Promise.resolve().then(() => window.loadCardHelpers?.()).catch(() => {});
      this._build();
    }
    this._syncConfig();
  }

  _schema(strings) {
    return [
      { name: 'name', selector: { text: {} } },
      { name: 'entity_direction', required: true, selector: { entity: { domain: 'sensor' } } },
      { name: 'entity_speed', selector: { entity: { domain: 'sensor' } } },
      { name: 'show_speed', selector: { boolean: {} } },
      { name: 'speed_unit', selector: { text: {} } },
      { name: 'language', selector: { select: { mode: 'dropdown', options: [
        { value: 'auto', label: strings.auto },
        { value: 'cs', label: 'Čeština' },
        { value: 'en', label: 'English' },
      ] } } },
      { name: 'size', selector: { number: { min: 140, max: 480, step: 10, mode: 'slider' } } },
      { name: 'wedge_width_deg', selector: { number: { min: 5, max: 90, step: 2.5, mode: 'slider' } } },
      { name: 'smooth_deg', selector: { number: { min: 0, max: 30, step: 1, mode: 'slider' } } },
      { name: 'font_center_px', selector: { number: { min: 16, max: 48, step: 1, mode: 'box' } } },
      { name: 'font_labels_px', selector: { number: { min: 10, max: 30, step: 1, mode: 'box' } } },
      { name: 'font_speed_px', selector: { number: { min: 10, max: 24, step: 1, mode: 'box' } } },
    ];
  }

  _build() {
    const style = document.createElement('style');
    style.textContent = `
      :host { display: block; }
      ha-form { padding: 0 6px 6px; }
      .colors { padding: 0 6px 10px; }
      h3 { font: inherit; font-weight: 600; margin: 6px 0 8px; }
      .color-grid {
        display: grid;
        grid-template-columns: repeat(auto-fit, minmax(min(100%, 17rem), 1fr));
        gap: 8px;
      }
      .color-row { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; min-width: 0; }
      .swatch { width: 20px; height: 20px; border-radius: 4px; background-color: currentColor;
        border: 1px solid var(--divider-color, #808080); }
      .color-text { flex: 1 1 9rem; min-width: 0; }
      input[type="color"] { box-sizing: border-box; width: 44px; height: 44px;
        padding: 2px; border: 0; background: transparent; cursor: pointer; }
    `;

    const form = document.createElement('ha-form');
    form.hass = this._hass;
    form.addEventListener('value-changed', (event) => {
      event.stopPropagation();
      if (!event.detail?.value) return;
      const data = event.detail.value;
      const config = { ...this._config };
      // HA form events include the whole form. Preserve YAML fields outside its schema.
      for (const { name } of form.schema) {
        if (data[name] === this._formData[name]) continue;
        if (data[name] === undefined || (name === 'language' && data[name] === 'auto')) {
          delete config[name];
        } else {
          config[name] = data[name];
        }
      }
      this._commitConfig(config);
    });

    const colors = document.createElement('section');
    colors.className = 'colors';
    const title = document.createElement('h3');
    const grid = document.createElement('div');
    grid.className = 'color-grid';
    colors.append(title, grid);

    this._form = form;
    this._colorTitle = title;
    this._colorRows = Object.entries(COLORS).map(([key, color]) => {
      const row = this._buildColorRow(key, color);
      grid.appendChild(row.element);
      return row;
    });
    this.shadowRoot.append(style, form, colors);
  }

  _buildColorRow(key, color) {
    const element = document.createElement('div');
    element.className = 'color-row';

    const swatch = document.createElement('span');
    swatch.className = 'swatch';
    swatch.setAttribute('aria-hidden', 'true');

    const picker = document.createElement('input');
    picker.type = 'color';
    picker.value = color.picker;

    const field = document.createElement('ha-textfield');
    field.className = 'color-text';

    const row = { element, key, color, swatch, picker, field };
    const updatePicker = () => {
      const rgb = getComputedStyle(swatch).color.match(/^rgba?\((\d+),\s*(\d+),\s*(\d+)/);
      picker.value = rgb
        ? '#' + rgb.slice(1).map((part) => Number(part).toString(16).padStart(2, '0')).join('')
        : color.picker;
    };
    picker.addEventListener('focus', updatePicker);
    picker.addEventListener('pointerdown', updatePicker);
    picker.addEventListener('input', () => {
      field.value = picker.value;
      swatch.style.color = picker.value;
      field.invalid = false;
    });
    picker.addEventListener('change', () => this._commitColor(row, picker.value));
    field.addEventListener('input', () => {
      const value = field.value.trim();
      if (!value || validColor(value)) {
        swatch.style.color = value || color.value;
        field.invalid = false;
      }
    });
    field.addEventListener('change', () => this._commitColor(row, field.value));

    element.append(swatch, picker, field);
    return row;
  }

  _syncLanguage() {
    const language = resolveLanguage(this._hass);
    if (language === this._language) return;
    this._language = language;
    const strings = I18N[language];
    this._form.computeLabel = (item) => strings.fields[item.name];
    this._form.schema = this._schema(strings);
    this._colorTitle.textContent = strings.colors;
    for (const { key, picker, field } of this._colorRows) {
      picker.setAttribute('aria-label', strings.fields[key]);
      field.label = strings.fields[key];
      field.errorMessage = language === 'cs' ? 'Zadejte platnou barvu CSS.' : 'Enter a valid CSS color.';
    }
  }

  _syncConfig() {
    this._syncLanguage();
    const data = {};
    for (const { name } of this._form.schema) data[name] = this._config[name];
    data.language = this._config.language || 'auto';
    data.show_speed = this._config.show_speed !== false;
    if (!this._formData || Object.keys(data).some((key) => data[key] !== this._formData[key])) {
      this._formData = data;
      this._form.data = data;
    }

    for (const row of this._colorRows) {
      const stored = this._config[row.key];
      if (row.initialized && row.stored === stored) continue;
      row.stored = stored;
      row.initialized = true;
      row.field.value = typeof stored === 'string' ? stored : row.color.value;
      row.field.invalid = false;
      row.swatch.style.color = validColor(stored) ? stored : row.color.value;
    }
  }

  _commitColor(row, input) {
    const value = input.trim();
    if (value && !validColor(value)) {
      row.field.invalid = true;
      return;
    }
    row.field.invalid = false;
    const config = { ...this._config };
    if (!value) {
      delete config[row.key];
      row.field.value = row.color.value;
      row.swatch.style.color = row.color.value;
    } else if (value !== row.color.value || row.key in this._config) {
      config[row.key] = value;
    }
    this._commitConfig(config);
  }

  _commitConfig(config) {
    const keys = Object.keys(config);
    if (keys.length === Object.keys(this._config).length && keys.every((key) => config[key] === this._config[key])) return;
    this._config = config;
    this._syncConfig();
    this.dispatchEvent(new CustomEvent('config-changed', { detail: { config }, bubbles: true, composed: true }));
  }
}

if (!customElements.get('wu-wind-compass-card-editor')) {
  customElements.define('wu-wind-compass-card-editor', WuWindCompassCardEditor);
}
