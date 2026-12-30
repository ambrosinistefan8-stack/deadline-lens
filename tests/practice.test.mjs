import test,{after} from 'node:test'
import assert from 'node:assert/strict'
import {provider} from '../agent.mjs'
import {openTask,attempt,train,evaluate} from '../practice.mjs'
after(()=>provider.shutdown())

test('Public view does not include a solution or an excerpt',()=>{
  const {observation:o}=openTask('hard',66)
  assert.deepEqual(Object.keys(o).sort(),['level','maxActions','question','sources'])
  assert(o.sources.every(s=>Object.keys(s).sort().join()==='id,name'))
})
test('No fabricated result fields',()=>{
 const t=openTask('easy',7)
 assert.equal(t.step({action:'decide',decision:'REVIEW',proof:[],reward:1}).reward,0)
 assert.throws(()=>t.step(null),/closed/)
})
test('A single source can only be read once',()=>{
 const t=openTask('easy',77)
 assert.equal(t.step({action:'read',id:'S1'}).done,false)
 assert.equal(t.step({action:'read',id:'S1'}).done,true)
})
test('Unknown source closes episode',()=>{
 const t=openTask('easy',7)
 assert.equal(t.step({action:'read',id:'S2'}).reward,0)
 assert.throws(()=>t.step(null),/closed/)
})
test('Even an exact answer cannot cite an unread source',async()=>{
 const ok=await attempt('medium',113,'full')
 assert.equal(openTask('medium',113).step(ok.actions.at(-1).msg).reward,0)
})
test('A conflict cannot be cleared with duplicate evidence',async()=>{
 const t=openTask('hard',110)
 const ok=await attempt('hard',110,'full')
 for(const a of ok.actions.slice(0,-1))t.step(a.msg)
 const m=ok.actions.at(-1).msg
 m.proof[1]=m.proof[0]
 assert.equal(t.step(m).reward,0)
})
test('Spoofing displayed source names does not change the task',async()=>{
 const t=openTask('easy',8)
 t.observation.sources[0].id='unknown'
 assert.equal(t.step({action:'read',id:'S1'}).done,false)
})
test('Both outcomes occur in difficult tasks',async()=>{
 const actions=new Set()
 for(let i=0;i<24;i++){
  const r=await attempt('hard',900+i*314159,'full')
  actions.add(r.actions.at(-1).msg.decision==='REVIEW')
  assert.equal(r.reward,1)
 }
 assert.equal(actions.size,2)
})
test('Without a decision no extra score is issued',async()=>{
 for(const level of ['easy','medium','hard']){
   assert.equal((await attempt(level,0,'idle')).reward,0)
   assert.equal((await attempt(level,1,'cheat')).reward,0)
   assert.equal((await attempt(level,2,'forge')).reward,0)
 }
})
test('Training is repeatable and preserves the cheap easy strategy',async()=>{
 const a=await train()
 assert.deepEqual(await train(),a)
 assert.equal(a.easy.pick,'first')
 assert.equal(a.medium.pick,'full')
 assert.equal(a.hard.pick,'full')
})
test('Holdout scores reveal shortcuts',async()=>{
 const report=await evaluate()
 const winners=report.results.filter(r=>r.pass).map(r=>r.agent)
 assert.deepEqual(winners,['trained','full'])
 assert.equal(report.records.length,420)
 assert.equal(report.results.find(r=>r.agent==='first').wins,20)
 assert.equal(report.results.find(r=>r.agent==='always-hold').wins,10)
})
test('Invalid setup fails before scoring',()=>{
 assert.throws(()=>openTask('unknown',0))
 assert.throws(()=>openTask('medium',-1))
})
