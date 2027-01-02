import test from 'node:test'
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {LocalEvaluator} from '@future-agi/agent-learning-kit/local'
import {readNote,example} from '../planning-example.mjs'

// Independent, fixed reference for the synthetic note. No keys or model calls.
test('Local exact match requires the decision, attributed quotes and a separate plan',()=>{
  const expected = ['REVIEW',null,'conflicting-days','6. Januar','Anmeldung bis 6. Januar.',
    'Webseite','13. Januar','laut Webseite am 13. Januar',
    'Rundbrief','12. Januar','laut neuem Rundbrief am 12. Januar',
    'planning-only','12. Januar','Rundbrief']
  function projection(r) {
    return JSON.stringify([r.decision,r.confirmedDeadline,r.reason,r.registration?.date.label,r.registration?.quote,
      ...r.sources.flatMap(s=>[s.name,s.date.label,s.quote]),
      r.internalTarget?.purpose,r.internalTarget?.date.label,r.internalTarget?.source])
  }
  const actual=readNote(example)
  const altered=structuredClone(actual)
  altered.sources[1].quote='laut neuem Rundbrief am 13. Januar'
  const variants=[actual,{...actual,confirmedDeadline:'12. Januar'},altered,
    {...actual,sources:[]},{...actual,internalTarget:null}]
  const sdk=new LocalEvaluator()
  const result=sdk.evaluate('equals',variants.map(v=>({response:projection(v)})),{expected:JSON.stringify(expected)})
  assert.deepEqual(result.executedLocally,['equals'])
  assert.deepEqual(result.executedCloud,[])
  assert.deepEqual(result.errors,[])
  assert.deepEqual(result.results.eval_results.map(r=>r.output),[1,0,0,0,0])
})
test('The offline walkthrough reproduces the note and the three planning outcomes',async()=>{
  const html=await readFile(new URL('../docs/planning-example.html',import.meta.url),'utf8')
  const r=readNote(example)
  assert.ok(html.includes(example))
  for (const item of [r.registration,...r.sources]) assert.ok(html.includes('<q lang="de">'+item.quote+'</q>'))
  assert.doesNotMatch(html,/<script|https?:/i)
  for (const note of [example,example.replace('12.','14.')]) {
    assert.ok(html.includes('Be ready by '+readNote(note).internalTarget.date.day+' January'))
  }
  assert.equal(readNote(example.replace('12.','13.')).internalTarget,null)
  assert.ok(html.includes('There is no earlier alternative.'))
})
test('The internal target follows the date, never the first or newest source',()=>{
  for(const [text,name,day] of [
    [example,'Rundbrief',12],
    [example.replace('12.','14.'),'Webseite',13],
    ['Anmeldung bis 6. Januar. Projektabgabe laut neuem Rundbrief am 12. Januar, laut Webseite am 13. Januar.','Rundbrief',12],
    [example.replaceAll('Januar','März').replace('13.','8.'),'Webseite',8],
    [example.replace('6. Januar','2. Januar'),'Rundbrief',12]
  ]) {
    const r=readNote(text)
    assert.equal(r.decision,'REVIEW')
    assert.equal(r.confirmedDeadline,null)
    assert.equal(r.internalTarget.source,name)
    assert.equal(r.internalTarget.date.day,day)
    assert.equal(r.internalTarget.purpose,'planning-only')
    for(const e of [r.registration,...r.sources]) assert.ok(text.includes(e.quote))
  }
})
for (const [name,text,reason] of [
  ['same day still incomplete',example.replace('13.','12.'),'incomplete'],
  ['duplicate source',example.replace('Webseite','Rundbrief'),'same-source'],
  ['order across years unknown',example.replace('12. Januar','12. Dezember'),'different-months'],
  ['invalid day',example.replace('12.','32.'),'invalid-date'],
  ['leap day year missing',example.replaceAll('Januar','Februar').replace('12.','29.'),'invalid-date'],
  ['registration later than target',example.replace('6.','14.'),'check-sequence'],
  ['extension',example+' Neue Frist am 18. Januar.','unsupported-format'],
  ['unrelated or malformed','<b>13. Januar.</b>','unsupported-format'],
  ['empty',null,'unsupported-format']
]) test(name,()=>{
  const r=readNote(text)
  assert.equal(r.reason,reason)
  assert.equal(r.confirmedDeadline,null)
  assert.equal(r.internalTarget,null)
  assert.equal(r.decision,'REVIEW')
})
