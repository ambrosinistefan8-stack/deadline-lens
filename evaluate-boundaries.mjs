import {readFile,writeFile} from 'node:fs/promises'
import assert from 'node:assert/strict'
import {provider, run, score} from './agent.mjs'
import {boundaries} from './boundary.mjs'
const path=name=>new URL('evidence/'+name,import.meta.url)
const prior=JSON.parse(await readFile(path('boundary-prior.json'),'utf8'))
const csvField=value=>'"'+String(value).replaceAll('"','""')+'"'
const csv=[['case_name','question','source_one','source_two','expected','actual','exact_match']]
const cases=[]
try{
  assert.equal(prior.length,boundaries.length)
  for(const [index,item] of boundaries.entries()){
    assert.equal(prior[index].case,item.name)
    assert.equal(prior[index].expected,item.expected)
    const result=await run(item,false)
    const hit=value=>score('equals',value,{expected:item.expected})
    const previous=prior[index].before
    const actual=result.decision
    const row={case:item.name,expected:item.expected,previous,actual,matchedBefore:hit(previous),matchedAfter:hit(actual),comment:result.issue??'Verified',citations:result.issue?[]:result.findings.map(f=>f.cite)}
    cases.push(row)
    csv.push([item.name,item.question,...item.docs.map(d=>d.quote),item.expected,actual,row.matchedAfter])
  }
  const count=key=>cases.reduce((n,c)=>n+c[key],0)
  const wrongReleases=key=>cases.filter(c=>c[key]!=='REVIEW' && c[key]!==c.expected).length
  const summary={suite:'18 additional synthetic cases, written to probe known edge cases',reference:'d0b1195',planner:'Rules',metric:'Future AGI LocalEvaluator / equals',total:cases.length,matchedBefore:count('matchedBefore'),matchedAfter:count('matchedAfter'),reviewed:cases.filter(c=>c.actual==='REVIEW').length,wrongReleasesBefore:wrongReleases('previous'),wrongReleasesAfter:wrongReleases('actual')}
  console.log(summary)
  assert.equal(summary.matchedAfter,summary.total)
  await writeFile(path('boundary-report.json'),JSON.stringify({...summary,cases},null,2)+'\n')
  await writeFile(path('synthetic-boundaries.csv'),csv.map(row=>row.map(csvField).join(',')).join('\n')+'\n')
}finally{await provider.shutdown()}
