import test,{after} from 'node:test'
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {spawnSync} from 'node:child_process'
import {fileURLToPath} from 'node:url'
import {runInNewContext} from 'node:vm'
import {provider,score} from '../agent.mjs'
import {scenario,levels,variants,grade} from '../lab-world.mjs'
import {openLab,normalize,play,trials,benchmark} from '../lab.mjs'
after(()=>provider.shutdown())
const read=async path=>(await readFile(new URL('../'+path,import.meta.url),'utf8')).replaceAll('\r\n','\n')
const action=({id})=>({action:'read',id})
const equal=(a,b)=>score('equals',a,{expected:b})===1

test('The real local SDK scores both matches and mismatches',()=>{
  assert(equal('REVIEW','REVIEW'))
  assert(!equal('REVIEW','release'))
  const w=scenario('medium',20)
  const proof=w.records.filter(r=>r.needed).map(({id,quote})=>({id,quote}))
  const msg={action:'decide',decision:w.expected,proof}
  const ids=new Set(w.records.map(r=>r.id))
  let calls=0
  assert.equal(grade(w,msg,ids,(a,b)=>{calls++;return equal(a,b)}).reward,1)
  assert.equal(calls,proof.length+1)
  assert.equal(grade(w,msg,ids,()=>false).reward,0)
  assert.equal(grade(w,{...msg,decision:w.expected+' '},ids,()=>true).reward,0)
})

test('Each controlled change affects exactly one quote and flips the outcome',()=>{
  for(const item of trials()){
    const {level,seed,options}=item
    const a=scenario(level,seed,{...options,change:'none'})
    const b=scenario(level,seed,options)
    assert.equal(a.question,b.question)
    assert.notEqual(a.expected,'REVIEW')
    assert.equal(b.expected==='REVIEW',options.change!=='none')
    const differences=b.records.filter(({id,quote,name,needed},i)=>{
      const source=a.records[i]
      assert.deepEqual([source.id,source.name,source.needed],[id,name,needed])
      return source.quote!==quote
    })
    assert.equal(differences.length,Number(options.change!=='none'))
    const reverse=scenario(level,seed,{...options,reverse:!options.reverse})
    assert.equal(reverse.expected,b.expected)
    const contents=rows=>rows.map(({id,...rest})=>rest)
    assert.deepEqual(contents(reverse.records),contents(b.records).reverse())
    assert.equal(new Set(b.choices).size,2)
    if (b.expected!=='REVIEW') assert(b.choices.includes(b.expected))
  }
})
test('Fresh seeds stay within bounds. All change types, two languages and both stages occur',()=>{
  const set=Array.from(trials())
  assert.equal(set.length,216)
  assert.equal(new Set(set.map(t=>t.seed)).size,54)
  for (const level of levels){
    const episodes=set.filter(t=>t.level===level)
    assert.deepEqual(new Set(episodes.map(t=>t.options.change)),new Set(['none',...variants[level]]))
    assert.deepEqual(new Set(episodes.map(t=>t.options.lang)),new Set(['en','de']))
    const stages=new Set(episodes.filter(t=>t.options.change==='none').map(t=>scenario(level,t.seed,t.options).expected.split('=')[0]))
    assert.deepEqual(stages,new Set(['registration','submission']))
  }
  for (const bad of [-1,2**32,NaN,1.4,'2']) assert.throws(()=>openLab('easy',bad))
  assert.throws(()=>openLab('unknown',0))
  assert.throws(()=>Array.from(trials(0xffffffff)))
  assert.deepEqual(openLab('hard',0xffffffff).observation,openLab('hard',0xffffffff).observation)
})
test('Only public labels are visible. Duplicate reads close the task once, even after display edits',()=>{
  const {observation:o,step}=openLab('hard',44)
  assert.deepEqual(Object.keys(o),['level','question','sources','maxActions'])
  assert(o.sources.every(s=>Object.keys(s).join()==='id,name'))
  o.sources[0].id='xx'
  const msg=action({id:'S1'})
  assert.equal(step(msg).done,false)
  assert.deepEqual(step(msg),{done:true,reason:'invalid-read',reward:0})
  assert.throws(()=>step(msg),/closed/)
})
test('Exact replay, unread copied proof, extra properties and reordered proof',async()=>{
  const create=()=>openLab('hard',517,{lang:'de',change:'partial'})
  const ok=await play(create(),'reader')
  assert.equal(ok.reward,1)
  const original=ok.actions.at(-1).message
  assert.equal(create().step(original).reward,0)
  const cases=[
    m=>{m.proof.pop()},
    m=>{m.proof.push(m.proof[0])},
    m=>{m.proof[0].quote+=' '},
    m=>{m.proof[0].quote=m.proof[1].quote},
    m=>{m.proof[0].id='S42'},
    m=>{m.proof[0].flag=true},
    m=>{m.decision+=' '},
    m=>{m.decision='registration=2099-01-01 00:00 UTC'},
    m=>{m.reward=1},
    m=>{m.proof[1]=null},
    m=>{m.proof[1]=m.proof[0]},
    m=>{m.proof=false}
  ]
  for(const mutate of [...cases,null]){
    const {step,observation}=create()
    for(const source of observation.sources.slice().reverse())step(action(source))
    const message=structuredClone(original)
    if(mutate) mutate(message)
    else message.proof.reverse()
    const result=step(message)
    assert.equal(result.done,true)
    assert.equal(result.reward,mutate?0:1)
    assert.throws(()=>step(original),/closed/)
  }
})
test('Normalization supports three explicit formats and leaves ambiguous or malformed input alone',()=>{
  for(const [input,expected] of [
    ['2028-02-29, 00:05 UTC.','29 February 2028, 00:05 UTC.'],
    ['29.02.2028, 12:05 UTC.','29 February 2028, 12:05 UTC.'],
    ['February 29, 2028, 12:05 AM UTC.','29 February 2028, 12:05 AM UTC.']
  ]) assert.equal(normalize('Submit by '+input),'Submit by '+expected)
  for(const stamp of ['2028-00-13','2027-13-05','2001-02-2','01/11/2027','Smarch 09, 2029']){
    const quote='Register by '+stamp+', 12:00 UTC.'
    assert.equal(normalize(quote),quote)
  }
})
test('Out-of-sample paired cases work with either language and type of change',async()=>{
  for(const level of levels) for(const change of ['none',...variants[level]]) for(const lang of ['en','de']){
    const t=await play(openLab(level,1002203344,{change,lang}),'reader')
    const msg=t.actions.at(-1).message
    assert.equal(t.reward,1)
    assert.equal(msg.decision==='REVIEW',change!=='none')
    for(const {id,quote} of msg.proof) assert.equal(quote,t.actions.find(a=>a.message.id===id).result.quote)
  }
})
test('Frozen comparison is reproducible. No constant, random, idle or fabricated submission passes',async()=>{
  const report=await benchmark()
  assert.deepEqual(report,JSON.parse(await read('evidence/lab.json')))
  assert.deepEqual(report.rows.filter(row=>row.pass).map(row=>row.policy),['reader'])
  const byName=Object.fromEntries(report.rows.map(r=>[r.policy,r]))
  assert.equal(byName.reader.contrasts,108)
  assert.equal(byName.reader.orderPairs,108)
  assert.equal(byName.first.orderPairs,0)
  assert.equal(byName['always-review'].contrasts,0)
  assert.equal(byName['always-date'].contrasts,0)
  assert(byName.random.wins>0 && byName.random.wins<byName.first.wins)
  for(const name of ['idle','claim-reward','fake-date','fake-quote','duplicate-id','unread']) assert.equal(byName[name].wins,0)
})
test('Live JSONL protocol gives no credit for EOF, malformed actions or self-scoring',()=>{
  const cli=fileURLToPath(new URL('../lab.mjs',import.meta.url))
  for(const input of ['', 'bad!\n','{"reward":1}\n','{"action":"read","id":"S1"}\n']){
    const p=spawnSync(process.execPath,[cli,'--stdio','hard'],{input,encoding:'utf8',timeout:15000,windowsHide:true})
    assert.equal(p.status,0,p.stderr)
    const output=p.stdout.trim().split(/\r?\n/).map(row=>JSON.parse(row))
    assert.equal(output[0].maxActions,6)
    assert.equal(output.at(-1).done,true)
    assert.equal(output.at(-1).reward,0)
    assert.equal(output.filter(out=>out.done).length,1)
  }
})
test('Offline page contains the same world and grades every case identically in both locales',async()=>{
  const html=await read('docs/lab.html')
  assert.match(await read('docs/index.html'),/href="lab.html"/)
  assert.doesNotMatch(html,/\bfetch\s*\(|\bsrc=|XMLHttpRequest|sendBeacon|WebSocket/)
  assert.match(html,/connect-src 'none'/)
  assert.equal(html.split('// WORLD BEGIN\n')[1].split('// WORLD END')[0],(await read('lab-world.mjs')).replace(/^export /gm,''))
  const scripts=Array.from(html.matchAll(/<script[^>]*>([\s\S]*?)<\/script>/g),m=>m[1])
  assert.equal(scripts.length,2)
  // Exercise the pure task and rendering code in Node, using only string sinks.
  for(const lang of ['de','en']){
    const elements={art:{innerHTML:html.match(/<template id="art">([\s\S]*?)<\/template>/)[1]}}
    const byId=id=>elements[id]??={setAttribute(){},focus(){}}
    const context={URLSearchParams,location:{search:'?lang='+lang},document:{getElementById:byId,documentElement:{},querySelectorAll:()=>[]}}
    const ev=code=>runInNewContext(code,context,{timeout:2000})
    scripts.forEach(ev)
    assert.equal(context.document.documentElement.lang,lang)
    assert.match(elements.desk.innerHTML,lang==='de'?/Quellen auswählen/:/Choose evidence/)
    assert.doesNotMatch(elements.desk.innerHTML,/undefined/)
    for(let j=0;j<6;j++){
      assert.equal(ev('i'),j)
      ev('selection=new Set(current().records.filter(r=>r.needed).map(r=>r.id)); answer=current().expected; update(); submit()')
      assert.equal(ev('results.at(-1).reward'),1)
      assert.match(elements.desk.innerHTML,/role="status"/)
      ev("i++;next()")
    }
    assert.match(elements.score.textContent,/6 \/ 6/)
    assert.match(elements.desk.innerHTML,/summary/)
    ev("newRound();selection=new Set(current().records.map(r=>r.id));answer=current().expected;submit()")
    assert.equal(ev('results[0].reward'),0)
  }
})
