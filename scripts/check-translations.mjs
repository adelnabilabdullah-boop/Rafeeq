import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';

const root = path.resolve('docs');
const i18nSource = fs.readFileSync(path.join(root, 'js/i18n.js'), 'utf8');
const dictionarySource = i18nSource.split('const originalNodes')[0] + '\nglobalThis.__rafDict = arToEn;';
const dictionaryContext = {};
vm.runInNewContext(dictionarySource, dictionaryContext, { timeout: 1000 });
const arToEn = dictionaryContext.__rafDict;

const appSource = fs.readFileSync(path.join(root, 'js/app.js'), 'utf8');
const start = appSource.indexOf('const translations =');
const end = appSource.indexOf('\n};', start) + 3;
if (start < 0 || end < 4) throw new Error('Could not locate index translation map.');
const appContext = {};
vm.runInNewContext(appSource.slice(start, end) + '\nglobalThis.__appDict = translations;', appContext, { timeout: 1000 });
const enIndex = appContext.__appDict.en;

const pages = fs.readdirSync(root).filter(name => name.endsWith('.html'));
const missingKeys = [];
const missingStatic = [];
const phraseKeys = Object.keys(arToEn).filter(key => key.length >= 3).sort((a, b) => b.length - a.length);
const hasArabic = value => /[\u0600-\u06FF]{3,}/.test(value);
function decodeEntities(value) {
  return value.replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>');
}
for (const name of pages) {
  const html = fs.readFileSync(path.join(root, name), 'utf8');
  for (const match of html.matchAll(/data-i18n=["']([^"']+)["']/g)) {
    if (!Object.hasOwn(enIndex, match[1])) missingKeys.push(`${name}: ${match[1]}`);
  }
  const visible = html.replace(/<script\b[\s\S]*?<\/script>/gi, '').replace(/<style\b[\s\S]*?<\/style>/gi, '');
  for (const match of visible.matchAll(/>([^<>]+)</g)) {
    const text = decodeEntities(match[1]).replace(/\s+/g, ' ').trim();
    if (!hasArabic(text)) continue;
    let remainder = text;
    for (const key of phraseKeys) remainder = remainder.split(key).join(' ');
    if (hasArabic(remainder)) missingStatic.push(`${name}: ${text}`);
  }
}
if (missingKeys.length || missingStatic.length) {
  console.error('Translation coverage check failed.');
  for (const item of missingKeys) console.error('Missing data-i18n key:', item);
  for (const item of missingStatic) console.error('Untranslated static text:', item);
  process.exit(1);
}
console.log(`Translation coverage OK: ${pages.length} HTML pages, ${Object.keys(enIndex).length} index keys, ${Object.keys(arToEn).length} shared phrases.`);
