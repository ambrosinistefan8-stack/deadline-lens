import test, { after } from 'node:test'
import assert from 'node:assert/strict'
import { run, provider, score } from '../agent.mjs'
import { run as browser } from '../docs/rules.js'
import { boundaries } from '../boundary.mjs'

after(()=>provider.shutdown())
for (const item of boundaries) test(item.name,async()=>{
  const sdk=await run(item,false)
  assert.equal(score('equals',sdk.decision,{expected:item.expected}),1)
  assert.equal(sdk.decision,item.expected)
  assert.equal(Boolean(sdk.issue),item.expected==='REVIEW')
  if(!sdk.issue) for(const claim of sdk.findings){
    assert.equal(claim.exact,true)
    const source=item.docs[Number(claim.cite.slice(1))-1]
    assert.equal(source.quote,sdk.evidence.find(x=>x.id===claim.cite).quote)
  }
  const local=await browser(item)
  for(const prop of ['decision','issue','route','findings','evidence'])
    assert.deepEqual(sdk[prop],local[prop])
})
