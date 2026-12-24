const $ = id => document.getElementById(id)
const escape = s => String(s??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'",'&#39;')
const examples = await fetch('/examples').then(r=>r.json())
const api = async (url,payload={}) => {
  const res = await fetch(url,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(payload)})
  const data = await res.json()
  if(!res.ok) throw Error(data.error)
  return data
}
let last, revision=0, audit
const sourceList = docs => {
  $('count').textContent=docs.length+' EXCERPTS'
  $('evidence').innerHTML=docs.map(({name,url,quote,note,id},i)=>`
    <div class="source"><span class="code">${escape(id||'S'+(i+1))}</span>
      <div><div class="row"><h3>${url?`<a href="${escape(url)}" target="_blank" rel="noreferrer">${escape(name)} ↗</a>`:escape(name)}</h3>
        <small>${escape(note)}</small></div>
        <blockquote>${escape(quote)}</blockquote></div>
    </div>`).join('') || '<p>No matching excerpt. Check the source pack and stage.</p>'
}
const pasted = () => $('quotes').value.split('\n').map(q=>q.trim()).filter(Boolean)
function reset(){
  revision++
  last=undefined
  audit=undefined
  $('answer').className=''
  $('answer').innerHTML='<small>READY TO CHECK</small><h2>Registration and submission are separate.</h2><p>Run the agent to check the dates, times and source wording. It will hold an answer if the evidence conflicts.</p>'
  const docs = $('scenario').value==='custom'?pasted().map((quote,i)=>({name:'Pasted excerpt '+(i+1),quote})):examples[$('scenario').value].docs
  sourceList(docs)
}
function choose(){
  const key=$('scenario').value, item=examples[key]
  $('question').value=item.question
  $('paste').hidden=key!=='custom'
  $('quotes').value=item.docs.map(d=>d.quote).join('\n')
  $('meta').textContent=key==='public'?'Public excerpts · 20 Dec 2026':key==='custom'?'Local input · check authenticity yourself':'Synthetic demonstration'
  reset()
}
function deadline(value){
  const [day,time,zone]=value.split(' ')
  const date = new Date(day+'T00:00:00Z').toLocaleDateString('en-GB',{day:'numeric',month:'long',year:'numeric',timeZone:'UTC'})
  return `<div class="date">${date}</div><span class="time">${escape(time)} ${escape(zone)}</span>`
}
function showResult(result){
  const {issue,planner,findings,evidence}=result
  $('answer').className=issue?'warn':''
  $('answer').innerHTML=`<div class="row"><span class="tag">${issue?'HUMAN REVIEW':'✓ SOURCE CHECK PASSED'}</span><small>${escape(planner)}</small></div>`+
  (issue?`<h2>Answer withheld</h2><p>${escape(issue)}</p>`:
  `<div class="deadlines">${findings.map(f=>`<div><div class="row"><small>${f.stage.toUpperCase()}</small><span class="code">${escape(f.cite)}</span></div>${deadline(f.value)}</div>`).join('')}</div><p>Zone labels are shown as printed. Verify the current organizer page before acting.</p>`)+
  `<div class="strip">${issue?'<button class="link" id="review">Review evidence →</button>':'<p>Verbatim check · Future AGI</p>'}<button class="link" id="seeTrace">Inspect run trace →</button></div><div id="decision"></div>`
  sourceList(evidence)
  $('seeTrace').onclick=()=>$('trace').click()
  if (issue) $('review').onclick=()=>{
    $('decision').innerHTML=`<h3>Check with the organizer</h3><p>Keep this on hold, or paste a replacement excerpt you verified independently. A new check will run on that excerpt alone.</p>
    <textarea id="correction" rows="2" maxlength="500" placeholder="Submit by 7 January 2027, 23:59 UTC."></textarea>
    <div class="strip"><button class="link" id="hold">Keep on hold</button><button id="recheck" class="primary">Recheck excerpt</button></div>`
    $('hold').onclick=()=>{$('decision').innerHTML='<p>Held for organizer confirmation in this session. No date released.</p>'}
    $('recheck').onclick=()=>{
      const correction=$('correction').value.trim()
      if(!correction) return $('correction').focus()
      const question=$('question').value
      const previous={decision:last.decision,id:last.trace[0].traceId}
      $('scenario').value='custom';choose()
      audit=previous
      $('question').value=question;$('quotes').value=correction
      $('run').click()
    }
  }
}
$('run').onclick=async()=>{
  const stamp=++revision
  const button=$('run')
  button.disabled=true;button.textContent='Checking sources…'
  $('answer').className='';$('answer').innerHTML='<small>IN PROGRESS</small><h2>Planning the lookup…</h2><p>Checking each requested stage independently.</p>'
  try {
    const result=await api('/run',{scenario:$('scenario').value, question:$('question').value,quotes:pasted(),useModel:$('model').checked})
    if(stamp!==revision) return
    last=result;showResult(result)
    if(audit) { $('decision').textContent='New evidence only · previous run held '+audit.id.slice(0,8);audit=null }
  }catch(err){if(stamp===revision) $('answer').textContent=err.message}
  finally{button.disabled=false;button.textContent='Check deadlines  →'}
}
function trace(){
  if(!last) return $('timeline').textContent='Run a check first to see its trace.'
  const root=last.trace.at(-1)
  $('timeline').innerHTML=`<div class="row"><span class="code">${root.traceId}</span><b>${root.detail} · ${root.ms} ms</b></div>
    <div>${last.trace.slice(0,-1).map(s=>`<div class="step"><span class="tag">${escape(s.kind)}</span><b>${escape(s.name)}</b><p>${escape(s.detail)}</p><div class="time">${s.ms} ms</div></div>`).join('')}</div>`
}
async function evaluate(){
  $('repeat').disabled=true
  $('scores').textContent='Running the synthetic suite locally…'
  try {
    const r=await api('/evals')
    const card=(title,value,caption,style='')=>`<article class="${style}"><small>${title}</small><strong>${value}</strong><p>${caption}</p></article>`
    $('scores').innerHTML=`<div class="metrics">
      ${card('BASELINE',r.before+'/'+r.total,'First complete date')}
      ${card('STAGE CHECK',r.after+'/'+r.total,'Exact decision match','featured')}
      ${card('WITHHELD',r.abstentions,'Sent to human review')}
      ${card('WRONG RELEASES',r.unsupported,'On this suite only')}</div>
      <article><h2>What changed after the first failure?</h2>
      <p>The first-date rule returned 31 December for a project due on 7 January. We separated the retrieval tools by stage, then checked for conflicts and incomplete clocks.</p>
      <p>20 labeled synthetic cases · rules planner · @future-agi/agent-learning-kit · local equals metric · 1 = match, 0 = miss</p></article>
      <article><div class="check"><small>CASE</small><small>AGENT DECISION</small><small>FIRST</small><small>NOW</small></div>
      ${r.cases.map(c=>`<div class="check"><strong>${escape(c.case)}</strong><p>${escape(c.actual)}</p><b>${c.before}</b><b class="tag">${c.after}</b></div>`).join('')}</article>`
  }catch(err){$('scores').textContent=err.message}
  finally{$('repeat').disabled=false}
}
const pages={work:'desk',trace:'spans',evals:'benchmark'}
for(const key of Object.keys(pages)) $(key).onclick=()=>{
  for(const [k,id] of Object.entries(pages)){
    $(id).hidden=k!==key
    if(k===key) $(k).setAttribute('aria-current','page')
    else $(k).removeAttribute('aria-current')
  }
  if(key==='trace') trace()
  if(key==='evals') evaluate()
  window.scrollTo(0,0)
}
$('repeat').onclick=evaluate
$('scenario').innerHTML=Object.entries(examples).map(([key,e])=>`<option value="${key}">${escape(e.title)}</option>`).join('')
$('scenario').onchange=choose
for(const id of ['question','quotes','model']) $(id).oninput=reset
choose()
