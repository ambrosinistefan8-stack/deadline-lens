import {readFile,writeFile} from 'node:fs/promises'
import assert from 'node:assert/strict'
import {Script} from 'node:vm'
const read=async name=>(await readFile(new URL('docs/'+name,import.meta.url),'utf8')).replaceAll('\r','')
const [html,style,cases,rules,app]=await Promise.all(['index.html','style.css','cases.js','rules.js','app.js'].map(read))
const local=s=>s.replace(/^import .*$/gm,'').replace(/^export /gm,'')
const source=[
  '"use strict";',
  'const {examples,suite}=(()=>{',local(cases),'return {examples,suite};})();',
  'const {run,runSuite}=(()=>{',local(rules),'return {run,runSuite:evaluate};})();',
  '(()=>{',local(app),'})();'
].join('\n')
new Script(source)
assert.doesNotMatch(source,/fetch\s*\(|XMLHttpRequest|sendBeacon|WebSocket|<\/script/i)
const offline=html
  .replace("default-src 'self';", "default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline';")
  .replace('<link rel="stylesheet" href="style.css">',()=>'<style>'+style+'</style>')
  .replace('<script type="module" src="app.js"></script>','')
  .replace('Browser rules</strong>','Offline edition · 24 Dec 2026</strong>')
  .replace('</body>',()=>'<script>\n'+source+'\n</script></body>')
assert.doesNotMatch(offline,/<script[^>]*src=|<link\s+rel="stylesheet"/i)
await writeFile(new URL('offline.html',import.meta.url),offline)
console.log('Standalone rules edition generated and syntax checked.')
