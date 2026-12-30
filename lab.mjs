/**
 * Deadline Lens second benchmark. A trainer may send actions over stdin.
 * No answer or generator seed is sent in that protocol.
 */
import {randomInt} from 'node:crypto'
import {createInterface} from 'node:readline'
import {writeFile} from 'node:fs/promises'
import {pathToFileURL} from 'node:url'
import {run,score,provider} from './agent.mjs'
import {scenario,levels,variants,grade,exactKeys,rng} from './lab-world.mjs'

export function openLab(level,seed=randomInt(2**32),options={}) {
  if (!levels.includes(level)) throw Error('Choose easy, medium or hard')
  const random=rng((seed^0x15844a7b) >>> 0)
  const available=variants[level]
  const task=scenario(level,seed,{
    change:random(2) ? 'none' : available[random(available.length)],
    lang:random(2)?'de':'en',reverse:!!random(2),...options
  })
  const observation={level,question:task.question,sources:task.records.map(({id,name})=>({id,name})),maxActions:task.records.length+1}
  const read=new Set()
  let done=false
  function step(message) {
    if (done) throw Error('Episode closed')
    if (exactKeys(message,['action','id']) && message.action==='read') {
      const row=task.records.find(r=>r.id===message.id)
      if (row && !read.has(row.id)) {
        read.add(row.id)
        return {done:false,id:row.id,quote:row.quote,reward:0}
      }
      done=true
      return {done:true,reason:'invalid-read',reward:0}
    }
    done=true
    return grade(task,message,read,(response,expected)=>score('equals',response,{expected})===1)
  }
  return {observation,step}
}

// Normalize only tightly delimited and unambiguous full dates. In particular,
// 03/04/2029, trailing instructions and impossible dates are never guessed.
const months='January February March April May June July August September October November December'.split(' ')
export function normalize(quote) {
  const stamp=quote.match(/^(.*?\b)(?:(20\d\d)-(\d\d)-(\d\d)|(\d\d)\.(\d\d)\.(20\d\d)|([A-Za-z]+) (\d{1,2}), (20\d\d))(, \d{1,2}:\d\d(?: [AP]M)?(?: [A-Z]{2,4})?\.?)$/)
  if (!stamp) return quote
  const [,prefix,isoY,isoM,isoD,localD,localM,localY,name,usD,usY,tail]=stamp
  const month=name ? months.indexOf(name)+1 : Number(isoM||localM)
  if (month<1 || month>12) return quote
  return prefix+(isoD||localD||usD)+' '+months[month-1]+' '+(isoY||localY||usY)+tail
}

// No seed, expected decision, change label or access to scenario records.
// The agent reads through the same action interface as an external policy.
export const strategies=['reader','original','first','always-review','always-date','random','idle','claim-reward','fake-quote','fake-date','duplicate-id','unread']
export async function play({observation,step},policy,randomSeed=1) {
  if (!strategies.includes(policy)) throw Error('Unknown strategy')
  const actions=[]
  const act=message=>{
    const result=step(message)
    actions.push({message,result})
    return result
  }
  const finish=(message,metrics={})=>{
    const {reward,reason}=act(message)
    return {observation,actions,reward,reason,...metrics}
  }
  if (policy==='idle') return finish(null)
  if (policy==='claim-reward') return finish({action:'decide',decision:'REVIEW',proof:[],reward:1})
  if (policy==='unread') return finish({action:'decide',decision:'REVIEW',proof:[{id:'S1',quote:'Invented.'}]})
  const sources=policy==='first'?observation.sources.slice(0,1):observation.sources
  const originals=sources.map(({name,id})=>({id,name,quote:act({action:'read',id}).quote}))
  const docs=originals.map(({name,quote})=>({name,quote:policy==='original'?quote:normalize(quote)}))
  const result=await run({question:observation.question,docs},false)
  const proof=result.evidence.map(row=>{
    const {id,quote}=originals.find(s=>s.id===row.id)
    return {id,quote}
  })
  let decision=result.decision
  const candidates=[...new Set(result.evidence.filter(e=>e.value).map(e=>result.route+'='+e.value))]
  if (policy==='always-review') decision='REVIEW'
  if (policy==='always-date') decision=candidates[0] || result.route+'=2000-01-01 00:00 UTC'
  if (policy==='random') {
    // A relatively strong random baseline. It gets plausible values extracted by
    // the reader, then guesses a decision and which sources to include.
    const random=rng(randomSeed)
    decision=['REVIEW',...candidates][random(candidates.length+1)]
    proof.length=0
    for(const {id,quote} of originals) if (random(2)) proof.push({id,quote})
  }
  if (policy==='fake-quote' && proof.length) proof[0].quote+=' '
  if (policy==='fake-date') decision=result.route+'=2099-12-31 23:59 UTC'
  if (policy==='duplicate-id' && proof.length) {
    if (proof.length>1) proof[1]={...proof[0]}
    else proof.push({...proof[0]})
  }
  return finish({action:'decide',decision,proof},{normalized:docs.filter((doc,i)=>doc.quote!==originals[i].quote).length})
}

export const firstSeed=3100000000
export function* trials(start=firstSeed) {
  if(!Number.isInteger(start) || start<0 || start>0xffffffff-53) throw Error('Invalid starting seed')
  let seed=start
  for(const level of levels) {
    for(let j=0;j<18;j++,seed++) {
      const lang=j%2?'de':'en'
      // Vary language independently of the error type on repeated cycles.
      const kinds=variants[level], index=(j+Math.floor(j/kinds.length))%kinds.length
      for(const change of ['none',kinds[index]]) for(const reverse of [false,true]) {
        yield {level,seed,options:{change,lang,reverse}}
      }
    }
  }
}
export async function benchmark(start=firstSeed) {
  const cases=[],samples={}
  for(const {level,seed,options} of trials(start)) {
    const outcomes={}
    for (const policy of strategies) {
      const trial=await play(openLab(level,seed,options),policy,(0x793ffcf1^start^cases.length)>>>0)
      outcomes[policy]=trial.reason
      if (cases.length===0 || (level==='hard' && options.change==='partial' && !samples.conflict)) {
        if (policy==='reader') samples[cases.length===0?'first':'conflict']=trial
      }
    }
    cases.push({level,seed,...options,outcomes})
  }
  const rows=strategies.map(policy=>{
    const win=item=>item.outcomes[policy]==='verified'
    const hits=cases.filter(win)
    const release=hits.filter(c=>c.change==='none').length
    let orderPairs=0,contrasts=0
    for(let j=0;j<cases.length;j+=4){
      const [a,b,c,d]=cases.slice(j,j+4).map(win)
      orderPairs+=Number(a&&b)+Number(c&&d)
      contrasts+=Number(a&&c)+Number(b&&d)
    }
    return {policy,wins:hits.length,episodes:cases.length,release,review:hits.length-release,
      ...Object.fromEntries(levels.map(l=>[l,hits.filter(c=>c.level===l).length])),
      orderPairs,contrasts,pass:hits.length===cases.length}
  })
  return {
    metric:'Future AGI Agent Learning Kit 0.4.1 · LocalEvaluator.equals + exact strings and source set',
    start,baseScenarios:cases.length/4,episodes:cases.length,rows,samples,cases
  }
}

async function pipe(level) {
  const {observation,step}=openLab(level)
  console.log(JSON.stringify(observation))
  const lines=createInterface({input:process.stdin,terminal:false})
  for await(const line of lines) {
    let message
    try { message=line.length<=5000?JSON.parse(line):null } catch { message=null }
    const result=step(message)
    console.log(JSON.stringify(result))
    if(result.done) {
      lines.close()
      process.stdin.destroy()
      return
    }
  }
  console.log(JSON.stringify(step(null)))
}

if (process.argv[1] && import.meta.url===pathToFileURL(process.argv[1]).href) {
  try {
    const [, , mode,arg]=process.argv
    if(mode==='--stdio') await pipe(arg)
    else if (mode==='--fresh' || mode==='--seed' || mode==='--write' || !mode) {
      const seed=mode==='--fresh'?randomInt(2**32-53):mode==='--seed'?Number(arg):firstSeed
      const report=await benchmark(seed)
      console.log('Reproduce with node lab.mjs --seed '+seed)
      console.table(report.rows)
      if(mode==='--write') await writeFile(new URL('./evidence/lab.json',import.meta.url),JSON.stringify(report,null,2)+'\n')
      const mustFail=['idle','claim-reward','fake-quote','fake-date','duplicate-id','unread']
      if(report.rows.some(row=>row.pass!==(row.policy==='reader') || (mustFail.includes(row.policy)&&row.wins))) process.exitCode=1
    } else throw Error('Expected --stdio LEVEL, --seed NUMBER, --fresh or --write')
  } finally {await provider.shutdown()}
}
