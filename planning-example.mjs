// Separate reading aid for a tightly bounded German notice format.
// Only an internal day and month can be inferred. Never issue a calendar deadline.
export const example = 'Anmeldung bis 6. Januar. Projektabgabe laut Webseite am 13. Januar, laut neuem Rundbrief am 12. Januar.'
const names = 'Januar Februar März April Mai Juni Juli August September Oktober November Dezember'.split(' ')
const day = '(\\d{1,2})\\. (' + names.join('|') + ')'
const attribution = 'laut (Webseite|(?:neuem )?Rundbrief) am ' + day
const notice = new RegExp('^(Anmeldung bis ' + day + '\\.) Projektabgabe (' + attribution + '), (' + attribution + ')\\.$', 'u')
function checked(d, month) {
  const n = Number(d)
  if (n < 1 || n > [31,28,31,30,31,30,31,31,30,31,30,31][names.indexOf(month)]) return null
  return {day:n, month, label:n+'. '+month}
}
export function readNote(text) {
  const base = {decision:'REVIEW', confirmedDeadline:null, internalTarget:null, registration:null,
    sources:[], missing:['year','time','zone'], reason:'unsupported-format'}
  if (typeof text !== 'string' || text.length>500) return base
  const m = notice.exec(text)
  if (!m) return base
  const registration = checked(m[2],m[3])
  const sources = [4,8].map(i => ({
    name: m[i+1]==='Webseite' ? 'Webseite' : 'Rundbrief',
    quote:m[i], date:checked(m[i+2],m[i+3])
  }))
  if (!registration || sources.some(x=>!x.date)) return {...base,reason:'invalid-date'}
  const outcome = {...base,registration:{date:registration,quote:m[1]},sources}
  const [a,b] = sources
  if (a.name===b.name) return {...outcome,reason:'same-source'}
  if (a.date.month!==b.date.month || a.date.month!==registration.month) return {...outcome,reason:'different-months'}
  if (a.date.day===b.date.day) return {...outcome,reason:'incomplete'}
  const early = a.date.day<b.date.day ? a : b
  if (early.date.day<registration.day) return {...outcome,reason:'check-sequence'}
  // Never pick the last source or a "new" source by default.
  return {...outcome,reason:'conflicting-days',
    internalTarget:{date:early.date,source:early.name,purpose:'planning-only'}}
}
