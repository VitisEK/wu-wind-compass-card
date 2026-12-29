import { minify } from 'terser';
import { readFileSync, writeFileSync } from 'node:fs';
import assert from 'node:assert/strict';

const read = path => readFileSync(path, 'utf8');
const languages = 'en de nl fr es it pl cs sv pt pt-BR nb da fi sk'.split(' ');
const translations = {};
for (const lang of languages) {
  const dict = JSON.parse(read(`translations/${lang}.json`));
  translations[lang] = dict;
  assert.deepEqual(Object.keys(dict).sort(), Object.keys(translations.en).sort(), lang);
  for (const key of ['card16', 'directions']) {
    assert.ok(Array.isArray(dict[key]), lang);
    assert.equal(dict[key].length, 16, lang);
    assert.equal(new Set(dict[key]).size, 16, lang);
  }
  for (const [key, value] of Object.entries(dict)) {
    for (const item of Array.isArray(translations.en[key]) ? value : [value]) {
      assert.ok(typeof item === 'string' && item.trim(), `${lang}.${key}`);
    }
  }
}

const source = read('wu-wind-compass-card_src.js');
assert.ok(source.includes(`const languages = '${languages.join(' ')}'`));
const start = source.indexOf('const I18N =');
const end = source.indexOf('const languagesByTag');
assert.ok(start >= 0 && end > start);
const input = source.slice(0, start) +
  `const I18N = ${JSON.stringify(translations)};\n\n` + source.slice(end);
const { code: bundle } = await minify(input, {
  module: true, format: { comments: /SPDX-License-Identifier/ },
});
const output = 'wu-wind-compass-card.js';
if (process.argv.includes('--check')) {
  assert.ok(read(output) === bundle, 'Run node build.mjs to update the HACS bundle');
} else {
  writeFileSync(output, bundle);
}
console.log(`Validated ${languages.length} languages`);
