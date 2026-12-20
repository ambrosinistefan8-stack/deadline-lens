import { register, ProjectType } from '@traceai/fi-core'
import { SimpleSpanProcessor } from '@opentelemetry/sdk-trace-base'
import { LocalEvaluator } from '@future-agi/agent-learning-kit/local'

// Keep completed spans local and separate simultaneous runs by trace id.
const buffer = new Map()
const memory = {
  export(spans, done) {
    for (const span of spans) {
      const { traceId, spanId } = span.spanContext()
      if (!buffer.has(traceId)) buffer.set(traceId, [])
      buffer.get(traceId).push({
        traceId, spanId, parent: span.parentSpanContext?.spanId || null,
        name: span.name, ms: +(span.duration[0] * 1000 + span.duration[1] / 1e6).toFixed(2),
        ...span.attributes
      })
    }
    done({code: 0})
  },
  async shutdown() { buffer.clear() }
}
export const provider = register({
  projectName: 'deadline-lens', projectType: ProjectType.OBSERVE,
  spanProcessors: [new SimpleSpanProcessor(memory)]
})
const tracer = provider.getTracer('deadline-lens')
const evaluator = new LocalEvaluator()
export function score(metric, response, config) {
  const report = evaluator.evaluate(metric, [{response}], config)
  const item = report.results.eval_results[0]
  if (report.executedCloud.length || !report.executedLocally.includes(metric) ||
      !['KEYWORD_FOUND','KEYWORD_MISSING','EQUAL','NOT_EQUAL'].includes(item.reason))
    throw Error('Local metric unavailable: ' + item.reason)
  return item.output
}
async function step(name, kind, task) {
  return tracer.startActiveSpan(name, async span => {
    span.setAttribute('kind', kind)
    try {
      const [result, summary] = await task()
      span.setAttribute('detail', summary)
      return result
    } finally { span.end() }
  })
}
const stages = ['registration', 'submission']
const model = 'qwen3:4b-instruct'
export function intent(text) {
  const a = /\b(regist\w*|sign[- ]?up|enrol\w*|applications?|apply|join)\b/i.test(text)
  const b = /\b(submit\w*|submissions?|deliver\w*|hand in|upload\w*)\b/i.test(text)
  return a && b ? 'both' : a ? stages[0] : b ? stages[1] : 'unknown'
}
async function plan(question, useModel) {
  const explicit = intent(question)
  if (!useModel) return [{route: explicit, planner:'Rules'}, explicit]
  const format = { type:'object', properties:{stage:{type:'string',enum:[...stages, 'both','unknown']}},required:['stage'] }
  try {
    const response = await fetch('http://127.0.0.1:11434/api/chat', {
      method:'POST', headers:{'Content-Type':'application/json'}, redirect:'error',
      body: JSON.stringify({
        model, format, stream:false, keep_alive:'10m', options:{temperature:0, num_ctx:1024, num_predict:32},
        messages:[{role:'system',content:'If the word BOTH occurs always choose both. Choose which deadline lookup tools to use. Registration means apply, sign up or join. Submission means submit or upload a project. If the question asks for registration AND submission use both. For an unclear stage use unknown. '},{role:'user',content:question}]
      }), signal:AbortSignal.timeout(25000)
    })
    const stage = JSON.parse((await response.json()).message.content).stage
    const route = stage === explicit ? explicit : 'unknown'
    return [{route, planner:'Qwen3 · Ollama'}, model + ' → ' + stage + ' / wording → ' + explicit]
  } catch {
    return [{route:explicit, planner:'Rules · model unavailable'}, 'Local model unavailable. Using explicit wording only → ' + explicit]
  }
}
const months = 'jan feb mar apr may jun jul aug sep oct nov dec'.split(' ')
const pad = n => String(n).padStart(2,'0')
export function parse(quote) {
  const text = quote.replace(/\s+/g, ' ').trim()
  const dates = [...text.matchAll(/\b(\d{1,2}) (January|February|March|April|May|June|July|August|September|October|November|December|Jan|Feb|Mar|Apr|Jun|Jul|Aug|Sep|Oct|Nov|Dec)(?: (20\d\d))?\b/gi)]
  const clocks = [...text.matchAll(/\b(\d{1,2}):(\d\d)(?: (AM|PM))?(?: (UTC|IST|GMT))?\b/gi)]
  if (dates.length !== 1 || clocks.length !== 1) return {error:'Need one date and one clock'}
  const [, d, month, y] = dates[0], [, h, min, ap, zone] = clocks[0]
  const m = months.indexOf(month.slice(0,3).toLowerCase())+1
  if (new Date(Date.UTC(+(y||2000),m-1,+d)).getUTCDate() !== +d ||
     +min>59 || (ap ? (+h>12 || +h===0) : +h>23)) return {error:'Invalid date or clock'}
  const hh = ap ? (+h%12 + (ap.toLowerCase()==='pm'?12:0)) : +h
  const fields = [y,pad(m),pad(d),pad(hh),min,zone?.toUpperCase()]
  return {fields, value:y && zone ? y+'-'+pad(m)+'-'+pad(d)+' '+pad(hh)+':'+min+' '+zone.toUpperCase() : null}
}
function inspect(doc, stage) {
  const quote = doc.quote, {value,fields,error} = parse(quote)
  const cleaned = quote.replace(/\s+/g,' ').trim()
  const grammar = /^(?:(?:\d{1,2} [A-Za-z]+ )?(?:registrations? close|applications? close|apply by|register by|submit(?: your project)? by|submission deadline|registration deadline|when is the submission deadline\?)[:, ]+)(?:\d{1,2} [A-Za-z]+(?: 20\d\d)?[, ]+)?\d{1,2}:\d\d(?: (?:AM|PM))?(?: (?:UTC|IST|GMT))?[.!]?$/i
  const problem = intent(quote)!==stage ? 'Stage unclear' : error || (!grammar.test(cleaned) ? 'Wording needs review' : '')
  return {...doc,fields,value:problem?null:value, note:problem || (value ? 'Complete' : 'Partial · year or zone missing'),problem}
}
export function verify(stage, docs) {
  const complete = docs.find(d=>d.value)
  if (!docs.length) return {stage,reason:'No source for this stage.'}
  if (docs.some(d=>d.problem)) return {stage,reason:'One or more excerpts cannot be verified.'}
  if (!complete) return {stage,reason:'No excerpt gives a full date, year, time and zone.'}
  if (docs.some(d=>d.fields.some((f,i)=> f && f!==complete.fields[i])))
    return {stage,reason:'The sources disagree. Ask the organizer which deadline applies.'}
  // Verify each citation against the original excerpt, never a normalized paraphrase.
  const exact = docs.every(d => score('contains',d.original,{keyword:d.quote})===1 &&
    d.quote===d.original.trim() && parse(d.original).value===d.value)
  if (!exact) return {stage,reason:'Citation failed the verbatim check.'}
  return {stage, value:complete.value, cite:complete.id, exact}
}
export async function run({question,docs}, useModel=true) {
  let id
  try {
    const result = await tracer.startActiveSpan('Deadline Lens', async root => {
      id = root.spanContext().traceId
      try {
        const {route, planner} = await step('Plan research',useModel?'MODEL':'RULES',()=>plan(question,useModel))
        const targets = route==='both' ? stages : stages.filter(s=>s===route)
        const findings=[], evidence=[]
        for (const stage of targets) {
          const matches = await step('Find '+stage, 'RETRIEVE',()=>{
            const selected = docs.map((d,i)=>({...d, original:d.quote, quote:d.quote.trim(), id:'S'+(i+1)}))
              .filter(d=>{
                const label=intent(d.quote)
                // Do not silently drop a conflicting date whose stage was omitted.
                return [stage,'both'].includes(label) || (label==='unknown' &&
                  /\b(deadline|extension|extended|close[sd]?|\d{1,2}:\d{2}|20\d{2})\b/i.test(d.quote))
              })
            return [selected,selected.map(d=>d.id).join(' + ') || 'No matches']
          })
          const rows = await step('Read '+stage,'TOOL',()=>{
            const read = matches.map(d=>inspect(d,stage))
            return [read,read.map(d=>d.id+' · '+(d.value||d.note)).join(' / ') || 'No candidate']
          })
          evidence.push(...rows)
          findings.push(await step('Verify '+stage,'GUARD',()=>{
            const v=verify(stage,rows)
            return [v,v.reason || 'Future AGI contains · exact quote · '+v.cite]
          }))
        }
        const issue = !targets.length ? 'Specify registration or project submission. The stage is unclear.' : findings.find(f=>f.reason)?.reason
        const decision = await step(issue?'Request human review':'Release cited answer','DECISION',()=>{
          const value = issue?'REVIEW':findings.map(f=>f.stage+'='+f.value).join(' | ')
          return [value,issue||value]
        })
        root.setAttributes({kind:'AGENT',detail:issue?'Held for review':'Verified'})
        return {planner,route,decision,issue,findings,evidence:evidence.map(({original,fields,...d})=>d)}
      } finally {root.end()}
    })
    await provider.forceFlush()
    return {...result, trace:buffer.get(id)}
  } finally {buffer.delete(id)}
}


