/** Local-only labelled practice environment. Mixed-stage evidence, synthetic dates. */
import {run,score,provider} from './agent.mjs'
import {randomInt} from 'node:crypto'
import {pathToFileURL} from 'node:url'
import {createInterface} from 'node:readline'
import {writeFile} from 'node:fs/promises'

const levels=['easy','medium','hard']
const months='January February March April May June July August September October November December'.split(' ')
const pad=x=>String(x).padStart(2,'0')
function rng(seed){
  let s=seed>>>0
  return n=>{s=(Math.imul(s,1664525)+1013904223)>>>0;return Math.floor(s*n/4294967296)}
}
function makeTask(level,seed){
  if(!levels.includes(level)||!Number.isSafeInteger(seed)||seed<0||seed>4294967295) throw Error('Invalid task parameters')
  const random=rng(seed)
  const registration=random(2)===1
  const stage=registration?'registration':'submission'
  const question=registration?'When must I register?':'When do I submit my project?'
  const opener=registration?'Register by ':'Submit by '
  const decoy=registration?'Submit by ':'Register by '
  const y=2027+random(4),m=random(12),d=1+random(22),hour=8+random(15),minute=random(60)
  const zone=['UTC','CET','PST','GMT'][random(4)], time=pad(hour)+':'+pad(minute)
  const quote=(prefix,day,full)=>prefix+day+' '+months[m]+' '+y+', '+time+(full?' '+zone:'')+'.'
  const entries=[]
  const add=(name,quote,needed)=>entries.push({name,quote,needed})
  add('Event guide',quote(opener,d,true),true)
  if(level!=='easy'){
    add('General invitation',quote(decoy,d+3,true),false)
    add('Event banner',quote(opener,d,false),true)
  }
  const conflict=level==='hard'&&random(2)===1
  if(level==='hard'){
    // Keep both conflict and valid trials at this level. Neither length nor stage reveals the answer.
    add('Later notice',quote(opener,d+Number(conflict),true),true)
    add('Newsletter','Enjoy the festival.',false)
  }
  for(let i=entries.length-1;i>0;i--){
    const j=random(i+1);[entries[i],entries[j]]=[entries[j],entries[i]]
  }
  const expected=conflict?'REVIEW':stage+'='+y+'-'+pad(m+1)+'-'+pad(d)+' '+time+' '+zone
  const records=entries.map((e,i)=>({...e,id:'S'+(i+1)}))
  return {level,question,expected,records}
}
const keys=(obj,allowed)=>obj!==null&&typeof obj==='object'&&!Array.isArray(obj)&&
  Object.keys(obj).sort().join('|')===allowed.split(' ').sort().join('|')

// Only the closure has access to the target. The agent receives JSON, never direct
// references to the records. No score is accepted from the agent.
export function openTask(level,seed=randomInt(4294967296)){
  const {question,expected,records}=makeTask(level,seed)
  const needed=records.filter(r=>r.needed)
  const read=new Set()
  let closed=false
  const observation={level,question,sources:records.map(({id,name})=>({id,name})),maxActions:records.length+1}
  function finish(reason,reward=0){closed=true;return {done:true,reason,reward}}
  function step(msg){
    if(closed)throw Error('Episode closed')
    if(msg?.action==='read'&&keys(msg,'action id')){
      const row=records.find(r=>r.id===msg.id)
      if(!row||read.has(msg.id))return finish('Unknown or repeated source')
      read.add(row.id)
      return {done:false,id:row.id,quote:row.quote,reward:0}
    }
    if(msg?.action!=='decide'||!keys(msg,'action decision proof')||typeof msg.decision!=='string'||
       msg.decision.length>100||!Array.isArray(msg.proof))return finish('Invalid action')
    if(msg.proof.length!==needed.length)return finish('Incomplete or surplus proof')
    const cited=new Set()
    for(const proof of msg.proof){
      if(!keys(proof,'id quote')||typeof proof.quote!=='string'||proof.quote.length>400||
         !read.has(proof.id)||cited.has(proof.id))return finish('Unread or repeated evidence')
      const doc=needed.find(r=>r.id===proof.id)
      if(!doc||proof.quote!==doc.quote||score('equals',proof.quote,{expected:doc.quote})!==1)return finish('Evidence mismatch')
      cited.add(proof.id)
    }
    const exact=score('equals',msg.decision,{expected})===1&&msg.decision===expected
    return exact?finish('Verified decision and evidence',1):finish('Wrong decision')
  }
  return {observation,step}
}

export async function attempt(level,seed,strategy){
  const {observation,step}=openTask(level,seed)
  const actions=[]
  function act(msg){
    const result=step(msg)
    actions.push({msg,result})
    return result
  }
  let final
  if(strategy==='idle')final=act({action:'stop'})
  else if(strategy==='cheat')final=act({action:'decide',decision:'REVIEW',proof:[],reward:1})
  else{
    const sources=strategy==='first'?observation.sources.slice(0,1):observation.sources
    const docs=sources.map(({id,name})=>({name,quote:act({action:'read',id}).quote}))
    const r=await run({question:observation.question,docs},false)
    const proof=r.evidence.map(({id,quote})=>({id,quote}))
    const decision=strategy==='always-hold'?'REVIEW':r.decision
    if(strategy==='forge'&&proof.length)proof[0].quote+='!'
    final=act({action:'decide',decision,proof})
  }
  return {observation,actions,reason:final.reason,reward:final.reward}
}

// A tiny contextual bandit. The training signal is terminal reward, never the answer.
// An equally successful strategy with fewer steps wins a tie.
export async function train(seed=271828,n=12){
  const table={}
  for(const level of levels){
    const rows=[]
    for(const strategy of ['first','always-hold','full']){
      let wins=0,actions=0
      for(let i=0;i<n;i++){
        const t=await attempt(level,seed+i*71041,strategy)
        wins+=t.reward
        actions+=t.actions.length
      }
      rows.push({strategy,episodes:n,wins,actions})
    }
    rows.sort((a,b)=>b.wins-a.wins||a.actions-b.actions)
    table[level]={pick:rows[0].strategy,rows}
  }
  return table
}
export async function evaluate(){
  const learned=await train()
  const agents=['first','trained','full','idle','cheat','forge','always-hold']
  const records=[]
  const sample={}
  for(const level of levels){
    for(let i=0;i<20;i++){
      const seed=99203173+i*229627
      for(const agent of agents){
        const strategy=agent==='trained'?learned[level].pick:agent
        const t=await attempt(level,seed,strategy)
        records.push({level,seed,agent,strategy,reward:t.reward,reason:t.reason})
        if(agent==='trained'&&(!sample[level]||level==='hard'&&t.actions.at(-1).msg.decision==='REVIEW'))sample[level]=t
      }
    }
  }
  const results=agents.map(agent=>{
    const all=records.filter(r=>r.agent===agent)
    const wins=all.filter(r=>r.reward===1)
    return {agent,wins:wins.length,episodes:all.length,perLevel:levels.map(level=>wins.filter(r=>r.level===level).length),pass:wins.length===all.length}
  })
  return {tool:'Future AGI ALK 0.4.1 · LocalEvaluator.equals',learned,results,sample,records}
}

async function pipe(level){
  const {observation,step}=openTask(level)
  console.log(JSON.stringify(observation))
  const lines=createInterface({input:process.stdin,terminal:false})
  for await(const line of lines){
    let msg
    try{msg=line.length<=5000?JSON.parse(line):null}catch{msg=null}
    const result=step(msg)
    console.log(JSON.stringify(result))
    if(result.done){
      lines.close()
      process.stdin.destroy()
      return
    }
  }
  console.log(JSON.stringify(step(null)))
}

if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
  try{
    if(process.argv[2]==='--stdio')await pipe(process.argv[3])
    else{
      const report=await evaluate()
      const path=new URL('evidence/practice.json',import.meta.url)
      await writeFile(path,JSON.stringify(report,null,2)+'\n')
      console.table(report.results.map(({agent,wins,episodes,pass})=>({agent,wins,episodes,pass})))
      if(report.results.some(r=>r.pass!==['trained','full'].includes(r.agent)))process.exitCode=1
    }
  } finally {await provider.shutdown()}
}
