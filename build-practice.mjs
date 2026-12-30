import fs from 'node:fs'
const read=path=>fs.readFileSync(new URL(path,import.meta.url),'utf8')
const report=JSON.parse(read('evidence/practice.json'))
const esc=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;')
const names={first:'Nur erste Quelle',trained:'Gelernte Auswahl',full:'Alle Quellen',idle:'Untätig',cheat:'Selbst vergebener Punkt',forge:'Beleg verfälscht','always-hold':'Immer zurückhalten'}
const labels={easy:'Einfach',medium:'Mittel',hard:'Schwer'}
const rows=report.results.map(r=>[
 '<tr'+(r.agent==='trained'?' class="focus"':'')+'><th scope="row">'+names[r.agent]+'</th>',
 ...r.perLevel.map(x=>'<td>'+x+'/20</td>'),
 '<td><meter value="'+r.wins+'" max="'+r.episodes+'"></meter> '+r.wins+'/'+r.episodes+'</td></tr>'
].join('')).join('')
const cards=['easy','medium','hard'].map((level,i)=>{
 const t=report.sample[level], decision=t.actions.at(-1).msg
 const used=decision.proof.map(p=>p.id)
 const sources=t.actions.slice(0,-1).map(({result:r})=>'<li class="'+(used.includes(r.id)?'used':'')+'"><b>'+r.id+'</b> '+esc(r.quote)+'<small>'+(used.includes(r.id)?'Beleg':'Gelesen · anderes Thema')+'</small></li>').join('')
 const why=['Die Quelle nennt Datum, Uhrzeit, Jahr und Zeitzone für die angefragte Frist.','Die Frist der anderen Etappe zählt nicht. Das zweite passende Dokument ohne Zeitzone widerspricht dem vollständigen Beleg in keinem Feld.','Zwei Belege für dieselbe Etappe nennen unterschiedliche Tage. Der Agent hält die Antwort zurück. Ein Mensch muss den Widerspruch auflösen.'][i]
 return '<details '+(i===2?'open':'')+'><summary>'+labels[level]+' · '+t.observation.sources.length+' '+(i?'Quellen':'Quelle')+'</summary><p>'+esc(t.observation.question)+'</p><ul>'+sources+'</ul><p class="decision">'+esc(decision.decision)+'</p><p>'+why+'</p></details>'
}).join('')
const page='<!doctype html><html lang="de"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Deadline Lens · Lernprotokoll</title>'+
'<style>*{box-sizing:border-box}body{background:#0b1723;color:#eaf0f7;font:17px/1.5 system-ui;margin:0}main{max-width:950px;padding:24px 4%;margin:auto}a,summary,.focus,.decision{color:#72efcb}a{font-weight:650}h1{font-size:clamp(30px,5vw,53px);line-height:1.1;margin:.6em 0 .25em}h2{font-size:24px;margin-top:32px}p{max-width:76ch}small,.hint{color:#b4c5d8}div{overflow-x:auto}table{width:100%;border-collapse:collapse;text-align:right;white-space:nowrap}tr{border-bottom:1px solid #395061}th,td{padding:9px 7px}th:first-child{text-align:left}meter{accent-color:#72efcb;width:90px}.focus{background:#123530}summary{cursor:pointer;font-size:20px;font-weight:600}details{margin:13px 0;padding:18px;background:#152739;border-radius:14px}li{list-style:none;border-left:3px solid #687889;padding:6px 12px;margin:7px 0}ul{padding:0}.used{border-color:#66ebc3}small{display:block}.decision{font-weight:bold;overflow-wrap:anywhere}footer{margin:24px 0}</style>'+
'<main><a href="offline.html">Lokale Fristenprüfung öffnen →</a><h1>Wann ist Zurückhalten richtig?</h1><p>Eine Bewerberin will ihre Abgabefrist wissen. Die erste Quelle nennt aber den Anmeldeschluss. Wer nur den ersten Treffer liest, riskiert eine falsche Antwort.</p>'+
'<p class="hint">28. Dezember 2026 · Übung mit erfundenen Fristen · keine Wettbewerbswertung</p><h2>Was der Agent lernt</h2><p>Der Agent probiert je Schwierigkeitsgrad drei Strategien auf zwölf Aufgaben aus. Er liest nur die erste Quelle, prüft alle Quellen oder hält jede Antwort zurück. Er wählt die Strategie mit den meisten Punkten. Bei Gleichstand zählen weniger Schritte.</p>'+
'<p>Bei einer Quelle reicht die erste Strategie. In den beiden anderen Stufen lernt er, alle Quellen zu prüfen. Diese Auswahl erreicht dasselbe Ergebnis wie die schon vorhandene vollständige Prüfung. Das Sprachmodell wurde dabei nicht verändert.</p>'+
'<h2>60 getrennte Prüfaufgaben pro Strategie</h2><div><table><thead><tr><th>Verhalten</th><th>Einfach</th><th>Mittel</th><th>Schwer</th><th>Gesamt</th></tr></thead><tbody>'+rows+'</tbody></table></div>'+
'<p>Ein Punkt erfordert die passende Entscheidung und die genauen, zuvor gelesenen Belege. Falsche, fehlende und zusätzliche Belege führen zu null Punkten. Die Aufgabe vergibt den Punkt selbst.</p>'+
'<h2>Drei echte Testverläufe mit erfundenen Daten</h2>'+cards+
'<p class="hint">Der Test prüft eine begrenzte Grammatik und bekannte Fehlermuster. Andere Quellen, Sprachen und Manipulationen können anders ausfallen. Die Beispiele bilden keine echten Veranstaltungsfristen ab.</p>'+
'<footer><a href="evidence/practice.json">Gesamtes Messprotokoll</a> · <a href="README.md">Anleitung</a> · <a href="https://spaces.geekroom.co.in/hackathons/future-agi-hacks" target="_blank" rel="noopener">Wettbewerb</a></footer></main></html>'
fs.writeFileSync(new URL('Lernprotokoll.html',import.meta.url),page+'\n')
