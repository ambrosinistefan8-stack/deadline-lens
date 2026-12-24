import { synthetic, registration, submission, both } from './cases.mjs'

// Labels were written before the revised checks. Keep this group separate from the
// 20 original cases and recorded Qwen3 results to preserve their interpretation.
const deRegister='Wann ist die Anmeldung fällig?'
const deSubmit='Bis wann muss ich mein Projekt einreichen?'
const deBoth='Wann sind Anmeldung und Abgabe?'
const deRegDate='Anmeldung bis 31. Dezember 2026, 23:59 MEZ.'
const deSubDate='Abgabe bis 7. Januar 2027, 19:29 MEZ.'
const enSubDate='Submit by 7 Jan 2027, 18:29 UTC.'
const r='registration=2026-12-31 23:59 MEZ'
const s='submission=2027-01-07 19:29 MEZ'
const none='Welcome to our festival.'
const hold='REVIEW'
const row=(name,question,first,second,expected)=>({name,question,docs:synthetic(first,second),expected})
export const boundaries=[
  row('Swiss stage order',deRegister,deSubDate,deRegDate,r),
  row('Swiss submission',deSubmit,deRegDate,deSubDate,s),
  row('Swiss pair reversed',deBoth,deSubDate,deRegDate,r+' | '+s),
  row('German month with umlaut',deSubmit,'Einreichen bis 16. März 2027, 11:00 MEZ.',none,'submission=2027-03-16 11:00 MEZ'),
  row('Central European summer time',submission,'Submit by 5 July 2027, 3:05 PM CEST.',none,'submission=2027-07-05 15:05 CEST'),
  row('Leap day before midnight',registration,'Apply by 29 February 2028, 11:59 PM CET.',none,'registration=2028-02-29 23:59 CET'),
  row('Midnight Pacific label',submission,'Submit by 1 Jan 2027, 12:00 AM PST.',none,'submission=2027-01-01 00:00 PST'),
  row('Unlabelled short correction',submission,enSubDate,'Correction to 9 Jan.',hold),
  row('Unlabelled Swiss correction',submission,enSubDate,'Jetzt 9. Januar.',hold),
  row('Unlabelled US-style correction',submission,enSubDate,'Update: Jan 9.',hold),
  row('Unlabelled numeric short date',submission,enSubDate,'Changed to 09/01.',hold),
  row('Withdrawn deadline without a date',submission,enSubDate,'This date has been withdrawn.',hold),
  row('Swiss date conflict',deSubmit,deSubDate,'Abgabe bis 8. Januar 2027, 19:29 MEZ.',hold),
  row('Swiss impossible date',deRegister,'Anmeldung bis 29. Februar 2027, 19:00 MEZ.',none,hold),
  row('No cross-stage timezone borrowing',deBoth,deRegDate,'Abgabe bis 7. Januar 2027, 19:29.',hold),
  row('Different explicit zone labels',submission,enSubDate,'Submit by 7 Jan 2027, 19:29 CET.',hold),
  row('Unsupported format remains a hold',submission,'Submit by 01/07/2027, 6:29 PM UTC.',none,hold),
  row('Same zone in a bilingual pair',deSubmit,deSubDate,'Submit by 7 Jan 2027, 7:29 PM MEZ.',s)
]
