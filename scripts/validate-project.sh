#!/usr/bin/env bash
set -euo pipefail
ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT"
command -v node >/dev/null || { echo "Node.js is required." >&2; exit 1; }
command -v python3 >/dev/null || { echo "Python 3 is required." >&2; exit 1; }
while IFS= read -r -d '' file; do node --check "$file" >/dev/null; done < <(find docs functions -type f -name '*.js' -print0)
while IFS= read -r -d '' file; do node --check "$file" >/dev/null; done < <(find scripts -type f -name '*.mjs' -print0)
while IFS= read -r -d '' file; do bash -n "$file"; done < <(find scripts -type f -name '*.sh' -print0)
python3 - <<'PY'
from pathlib import Path
from html.parser import HTMLParser
import json,re,sys
for name in ['firebase.json','firestore.indexes.json','.firebaserc','functions/package.json','docs/manifest.webmanifest']:
    json.loads(Path(name).read_text(encoding='utf-8'))
root=Path('docs'); errors=[]; pages=0
class Parser(HTMLParser):
    def __init__(self): super().__init__(); self.ids=[]; self.refs=[]
    def handle_starttag(self,tag,attrs):
        d=dict(attrs)
        if d.get('id'): self.ids.append(d['id'])
        for attr in ('href','src'):
            value=d.get(attr,'')
            if value and not value.startswith(('#','http://','https://','mailto:','tel:','data:','javascript:')): self.refs.append(value)
for page in sorted(root.glob('*.html')):
    pages+=1; parser=Parser(); parser.feed(page.read_text(encoding='utf-8'))
    duplicates={x for x in parser.ids if parser.ids.count(x)>1}
    if duplicates: errors.append(f'{page}: duplicate ids {sorted(duplicates)}')
    for value in parser.refs:
        value=value.split('#',1)[0].split('?',1)[0]
        if value and not (page.parent/value).resolve().exists(): errors.append(f'{page}: missing local reference {value}')
for script in root.rglob('*.js'):
    text=script.read_text(encoding='utf-8')
    for match in re.finditer(r"""(?:from\s*|import\s*)['"](\.{1,2}/[^'"]+)['"]""",text):
        if not (script.parent/match.group(1)).resolve().exists(): errors.append(f'{script}: missing import {match.group(1)}')
page_scripts={"app.js":"index.html","account-page.js":"account.html","admin-page.js":"admin.html","appointments-page.js":"appointments.html","care-page.js":"care.html","contract-print-page.js":"contract-print.html","contracts-page.js":"contracts.html","hosting-page.js":"hosting.html","inbox-page.js":"inbox.html","notifications-page.js":"notifications.html","orders-page.js":"orders.html","pet-id-page.js":"pet-id.html","pets-page.js":"pets.html","qr-page.js":"qr.html","services-page.js":"services.html","store-page.js":"store.html","support-page.js":"support.html","wallet-page.js":"wallet.html"}
for js_name, html_name in page_scripts.items():
    js_text=Path('docs/js',js_name).read_text(encoding='utf-8')
    html_text=Path('docs',html_name).read_text(encoding='utf-8')
    selectors=set(re.findall(r"\$\([\"']#([A-Za-z0-9_-]+)[\"']\)",js_text))
    html_ids=set(re.findall(r"\bid=[\"']([^\"']+)[\"']",html_text))
    absent=selectors-html_ids
    if absent: errors.append(f'{js_name}: page selectors missing from {html_name}: {sorted(absent)}')
auth=Path('docs/js/app.js').read_text(encoding='utf-8')
i18n=Path('docs/js/i18n.js').read_text(encoding='utf-8')
care=Path('docs/care.html').read_text(encoding='utf-8')
rules=Path('security/firestore.rules').read_text(encoding='utf-8')
sw=Path('docs/sw.js').read_text(encoding='utf-8')
if 'authPersistenceReady' not in auth: errors.append('Authentication persistence is not awaited by the login module.')
if 'rafeeq:language-change' not in auth or 'rafeeq:language-change' not in i18n: errors.append('Home page and shared language switching are not synchronized.')
if 'id="adoptionPhotos"' not in care: errors.append('Adoption photo input is missing.')
if 'parentListingAfter()' not in rules or 'getAfter(/databases/$(database)/documents/adoptionListings/$(id))' not in rules: errors.append('Adoption photo batch rules do not use getAfter().')
if 'rafeeq-static-v6-1-5' not in sw: errors.append('Service worker cache version is not 6.1.5.')
backend=Path('functions/src/index.js').read_text(encoding='utf-8')
exports=set(re.findall(r"""exports\.([A-Za-z0-9_]+)\s*=""",backend)); calls=set()
for script in root.rglob('*.js'):
    calls.update(re.findall(r"""callBackend\(['"]([^'"]+)['"]""",script.read_text(encoding="utf-8")))
missing=calls-exports
if missing: errors.append(f'Frontend calls unknown backend functions: {sorted(missing)}')
if errors:
    print('Static validation FAILED:'); print('\n'.join(errors)); sys.exit(1)
print(f'JSON OK; {pages} HTML pages OK; local assets/imports OK; {len(calls)} backend function references matched.')
PY
node scripts/check-translations.mjs
node --test functions/test/*.test.js
printf '\nStatic validation completed. This is not a Firebase Emulator/security/browser test.\n'
