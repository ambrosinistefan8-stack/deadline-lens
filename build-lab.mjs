import {readFile,writeFile} from 'node:fs/promises'
import assert from 'node:assert/strict'

const lab = new URL('./docs/lab.html',import.meta.url)
const source = text => text.replaceAll('\r\n','\n')
const html = source(await readFile(lab,'utf8'))
const world = source(await readFile(new URL('./lab-world.mjs',import.meta.url),'utf8')).replace(/^export /gm,'')
const region = /\/\/ WORLD BEGIN\n[\s\S]*?\/\/ WORLD END/
assert.match(html,region)
assert.doesNotMatch(world,/<\/script/i)
const built = html.replace(region,()=>'// WORLD BEGIN\n'+world+'// WORLD END')
if (process.argv.includes('--check')) assert.equal(html,built,'Run node build-lab.mjs to update the embedded simulator')
else await writeFile(lab,built)
console.log('Embedded lab checked.')
