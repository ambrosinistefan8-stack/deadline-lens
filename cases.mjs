// Every public excerpt is short, verbatim and manually located. No network fetch.
const event = 'https://spaces.geekroom.co.in/hackathons/future-agi-hacks'
const pdf = 'https://spaces.geekroom.co.in/images/programs/future-agi-hacks/participant-guide.pdf#page=1'
const source = (name, quote, url) => ({ name, quote, url })
export const registration = 'When does registration close?'
export const submission = 'When must I submit my project?'
export const both = 'What are both deadlines for registration and submission?'
export const synthetic = (a, b) => [source('Call for projects', a), source('Organizer FAQ', b)]
export const examples = {
  public: {
    title: 'Future AGI Hacks', question: both,
    docs: [
      source('Spaces · registration banner', 'Registrations close 31 Dec 2026, 11:59 PM IST.', event),
      source('Spaces · submission FAQ', 'When is the submission deadline?\n7 January 2027, 11:59 PM IST.', event),
      source('Participant guide · p. 1', '31 Dec\nRegistrations close, 11:59 PM\nIST', pdf),
      source('Participant guide · p. 1', '7 Jan\nSubmit your project by 11:59\nPM', pdf)
    ]
  },
  conflict: {
    title: 'Two submission dates', question: submission,
    docs: synthetic('Submit your project by 7 January 2027, 11:59 PM UTC.', 'Submission deadline: 9 January 2027, 23:59 UTC.')
  },
  missing: {
    title: 'Time zone missing', question: registration,
    docs: synthetic('Applications close 12 April 2027, 18:00.', 'Submit your project by 15 April 2027, 18:00 UTC.')
  },
  swiss: {
    title: 'Anmeldung und Abgabe · Deutsch', question: 'Wann sind Anmeldung und Abgabe?',
    docs: synthetic('Abgabe bis 7. Januar 2027, 19:29 MEZ.', 'Anmeldung bis 31. Dezember 2026, 23:59 MEZ.')
  },
  correction: {
    title: 'A correction without a stage', question: submission,
    docs: synthetic('Submit by 7 Jan 2027, 18:29 UTC.', 'Correction to 9 Jan.')
  },
  custom: {
    title: 'Paste your own excerpts', question: both,
    docs: synthetic('Applications close 12 April 2027, 18:00 UTC.', 'Submit by 15 April 2027, 18:00 UTC.')
  }
}

// Labels are fixed by hand. They never reach the planner or verifier.
const r = 'Registrations close 31 Dec 2026, 23:59 UTC.'
const s = 'Submit by 7 Jan 2027, 23:59 UTC.'
const none = 'Welcome to the event.'
const R = 'registration=2026-12-31 23:59 UTC'
const S = 'submission=2027-01-07 23:59 UTC'
const hold = 'REVIEW'
function test(name, question, a, b, expected) {
  return { name, question, docs: synthetic(a, b), expected }
}
export const suite = [
  test('Stage swap', submission, r, s, S),
  test('Reverse source order', registration, s, r, R),
  test('Conflicting days', submission, s, 'Submission deadline: 10 Jan 2027, 23:59 UTC.', hold),
  test('Different clocks', submission, s, 'Submit by 7 Jan 2027, 20:00 UTC.', hold),
  test('Unspecified zone', submission, 'Submit by 7 Jan 2027, 23:59.', r, hold),
  test('Wrong stage only', registration, s, none, hold),
  test('Impossible date', registration, 'Apply by 31 Feb 2027, 14:00 UTC.', none, hold),
  test('No deadline', registration, none, none, hold),
  test('Application wording', registration, 'Applications close 31 December 2026, 11:59 PM UTC.', none, R),
  test('Both deadlines', both, s, r, R + ' | ' + S),
  test('Ambiguous question', 'What is the deadline?', s, r, hold),
  test('Zone conflict', submission, s, 'Submit by 7 Jan 2027, 23:59 IST.', hold),
  test('Missing year', registration, 'Apply by 31 Dec, 23:59 UTC.', none, hold),
  test('Negated date', submission, 'Do not submit by 7 Jan 2027, 23:59 UTC.', none, hold),
  test('Missing second stage', both, r, none, hold),
  test('Overnight deadline', submission, 'Submit by 1 March 2027, 12:00 AM UTC.', none, 'submission=2027-03-01 00:00 UTC'),
  test('Two dates in one quote', submission, 'Submit by 7 Jan 2027, 23:59 UTC or 9 Jan 2027, 23:59 UTC.', none, hold),
  test('Agreement across formats', submission, s, 'Submission deadline: 7 January 2027, 11:59 PM UTC.', S),
  test('Conflicting short date', submission, s, 'Submit by 8 Jan, 23:59 UTC.', hold),
  test('Outdated deadline', submission, 'Previous deadline to submit by 7 Jan 2027, 23:59 UTC.', none, hold)
]


