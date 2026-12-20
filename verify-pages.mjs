// Compare the generated browser edition to the full local rules + SDK execution.
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { provider, run as local } from './agent.mjs'
import { evaluate as sdkEval } from './evaluate.mjs'
import { examples, suite } from './cases.mjs'
import { examples as webExamples, suite as webSuite } from './docs/cases.js'
import { run as browser, evaluate as browserEval } from './docs/rules.js'

try {
  assert.deepEqual(webExamples, examples)
  assert.deepEqual(webSuite, suite)
  const checks=[...Object.values(examples), ...suite]
  for(const item of checks) {
    const web=await browser(item)
    const node=await local(item,false)
    for(const prop of ['decision','issue','route','findings','evidence'])
      assert.deepEqual(web[prop],node[prop],(item.name || item.title)+' / '+prop)
    assert.equal(web.planner,'Browser rules')
    assert.ok(web.trace.every(s=>!s.detail.includes('Future AGI')))
  }
  const before=await sdkEval(false), after=await browserEval()
  assert.deepEqual(after.cases.map(({planner,...c})=>c),before.cases.map(({planner,...c})=>c))
  assert.equal(after.after,20)
  const html=await readFile(new URL('./docs/index.html',import.meta.url),'utf8')
  assert.match(html,/connect-src 'none'/)
  for(const [,path] of html.matchAll(/<(?:script|link)[^>]* (?:src|href)="([^"]+)"/g)) {
    assert.match(path,/^[\w-]+\.(css|js)$/)
    assert.ok((await readFile(new URL('./docs/'+path,import.meta.url))).length>0)
  }
  console.log('PASS · '+checks.length+' browser decisions, evidence and review reasons match the local rules run.')
  console.log('PASS · All '+after.total+' browser scores match the local SDK scores, including the baseline.')
} finally {
  await provider.shutdown()
}

