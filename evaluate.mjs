import { run, score, parse, intent, provider } from './agent.mjs'
import { suite } from './cases.mjs'
import { pathToFileURL } from 'node:url'

// Deliberately simple comparator: call the first complete date the requested one.
function baseline({docs,question}) {
  const first = docs.map(d=>parse(d.quote)).find(d=>d.value)
  return first ? intent(question)+'='+first.value : 'REVIEW'
}
export async function evaluate(useModel=false) {
  const cases = []
  for (const test of suite) {
    const result = await run(test,useModel)
    const original = baseline(test)
    const compare = x => score('equals',x,{expected:test.expected})
    cases.push({
      case:test.name,expected:test.expected, original, actual:result.decision,
      before:compare(original),after:compare(result.decision),planner:result.planner,
      citations:result.issue ? null : result.findings.every(f=>f.exact)
    })
  }
  const count = metric => cases.reduce((n,c)=>n+c[metric],0)
  return {before:count('before'),after:count('after'),total:cases.length,
    abstentions:cases.filter(c=>c.actual==='REVIEW').length,
    unsupported:cases.filter(c=>c.actual!=='REVIEW' && !c.after).length,
    cases}
}
if (process.argv[1] && import.meta.url===pathToFileURL(process.argv[1]).href) {
  const useModel = process.argv.includes('--model')
  const results = await evaluate(useModel)
  console.log(JSON.stringify(results,null,2))
  if (results.after!==results.total || (useModel && results.cases.some(x=>x.planner!=='Qwen3 · Ollama'))) process.exitCode=1
  await provider.shutdown()
}

