import assert from 'node:assert/strict'
import test from 'node:test'
import { readFileSync } from 'node:fs'
import i18n from '../i18n.js'

const { detectLanguage, languages, messages, translate, loadLanguage, saveLanguage, preferenceKey } = i18n

test('auto resolves language order, language fallback, region variants and explicit Chinese scripts', () => {
  for (const [tags, fallback, expected] of [
    [undefined, 'zh-CN', 'zh-Hans'], [[], 'zh_HK', 'zh-Hant'],
    [['zh'], 'en', 'zh-Hans'], [['zh-SG'], 'en', 'zh-Hans'],
    [['zh-TW'], 'en', 'zh-Hant'], [['zh-HK'], 'en', 'zh-Hant'],
    [['ZH-mo'], 'en', 'zh-Hant'], [['zh-Hans-TW'], 'en', 'zh-Hans'],
    [['zh-Hans-HK'], 'en', 'zh-Hans'], [['zh-Hant-CN'], 'en', 'zh-Hant'],
    [['zh-Hant-SG'], 'en', 'zh-Hant'], [['ja-JP'], 'en', 'ja'],
    [['fr', 'ko-KR', 'en'], 'zh', 'ko'], [['de-DE', 'es-419'], 'en', 'es'],
    [['es-MX'], 'en', 'es'], [['en-GB', 'ja'], 'ja', 'en'],
    [['fr-CA'], 'ko-KR', 'ko'], [['fr', 'pt-BR'], 'de', 'en'],
    [[], undefined, 'en'],
  ]) assert.equal(detectLanguage(tags, fallback), expected)
})

test('native language picker, localized labels and interpolation keys stay in sync', () => {
  const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8')
  const picker = html.match(/<select id="lang"[^>]*>([\s\S]*?)<\/select>/)[1]
  const options = [...picker.matchAll(/<option value="([^"]+)"/g)].map((m) => m[1])
  assert.deepEqual(options, ['auto', 'en', 'zh-Hans', 'zh-Hant', 'ja', 'ko', 'es'])
  assert.deepEqual(options.slice(1), languages)
  for (const [, key] of html.matchAll(/data-(?:text|label|placeholder)="([^"]+)"/g))
    assert.ok(Object.hasOwn(messages, key), key)
  const params = (text) => [...text.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort()
  for (const [key, values] of Object.entries(messages)) {
    assert.equal(values.length, languages.length, key)
    for (const text of values) {
      assert.ok(text.trim(), key)
      assert.deepEqual(params(text), params(values[0]), key)
    }
  }
  for (const lang of languages) {
    const shown = translate(lang, 'shown', { shown: 5, total: 12 })
    assert.ok(shown.includes('5') && shown.includes('12'))
    assert.ok(translate(lang, 'copy', { path: '/$&/{x}' }).includes('/$&/{x}'))
  }
})

test('only the TwigCompare preference is persisted, and auto removes it', (t) => {
  const values = new Map([['other', 'untouched']])
  const previous = Object.getOwnPropertyDescriptor(globalThis, 'localStorage')
  t.after(() => {
    if (previous) Object.defineProperty(globalThis, 'localStorage', previous)
    else delete globalThis.localStorage
  })
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    value: {
      getItem: (key) => values.get(key),
      setItem: (key, value) => values.set(key, value),
      removeItem: (key) => values.delete(key),
    },
  })
  assert.equal(loadLanguage(), 'auto')
  saveLanguage('ja')
  assert.match(preferenceKey, /^twigcompare\./)
  assert.equal(loadLanguage(), 'ja')
  saveLanguage('auto')
  assert.deepEqual([...values], [['other', 'untouched']])
  values.set(preferenceKey, 'unknown')
  assert.equal(loadLanguage(), 'auto')
  Object.defineProperty(globalThis, 'localStorage', { get() { throw Error('unavailable') } })
  assert.equal(loadLanguage(), 'auto')
  assert.doesNotThrow(() => saveLanguage('es'))
  assert.doesNotThrow(() => saveLanguage('auto'))
})
