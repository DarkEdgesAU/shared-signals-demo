// What can happen to somebody's account, and why another service would want to know. Between them they cause every signal that this page knows.
// A step is a button: `does` is what it does in signals.js, `title` heads its cards, and `says` is what comes of it.
export const SCENARIOS = [
  {
    id: 'taken', title: 'Somebody takes over the account',
    why: 'Every service that Alex signs in to would let them in. Told at once, each can hold back what matters most until it is settled.',
    signals: ['recovery-activated', 'recovery-completed', 'risk-level-change', 'credential-change', 'recovery-reversed', 'session-revoked'],
    steps: [
      { does: 'take-over', label: 'Get into Alex\'s account', title: 'Somebody gets into Alex\'s account', says: 'Somebody has Alex\'s password, and adds a passkey of their own. The agent has to wait.' },
      { does: 'undo', label: 'Say it wasn\'t them', title: 'Alex says it wasn\'t them', says: 'Alex signs in with the passkey they had first, and undoes it.' },
    ],
  },
  {
    id: 'lost', title: 'Alex loses their phone',
    why: 'The help desk gives Alex a link to add a new passkey. Whoever has that link can get in, so others are careful from then until it is used or runs out.',
    signals: ['recovery-activated', 'recovery-granted', 'recovery-completed', 'credential-change', 'recovery-cancelled'],
    steps: [
      { does: 'link', label: 'Give Alex a link', title: 'The help desk gives Alex a link', says: 'It works for 10 minutes.' },
      { does: 'use-link', label: 'Use the link', title: 'Alex uses the link', says: 'Alex adds a passkey. The help desk answers for them, so there are only some doubts and the agent may go on.' },
      { does: 'wait-link', label: 'Let it run out', title: 'Nobody used the link', says: 'Or nobody uses it, and the others can stop being careful.' },
    ],
  },
  {
    id: 'leaked', title: 'Alex\'s password is in a leak',
    why: 'People use one password in several places. The first to find out can warn the rest, before somebody tries it there.',
    signals: ['credential-compromise', 'credential-change', 'session-revoked'],
    steps: [
      { does: 'leak', label: 'Find the password in a list', title: 'Alex\'s password turns up in a published list', says: 'Nobody has used it yet, as far as anyone knows.' },
      { does: 'password', label: 'Choose a new password', title: 'Alex chooses a new password', says: 'That settles it, and signs out whoever was in with the old one.' },
    ],
  },
  {
    id: 'job', title: 'Alex changes jobs',
    why: 'A service that learnt Alex\'s groups at the last sign-in would go on with the old ones, for as long as that sign-in lasts.',
    signals: ['token-claims-change', 'session-revoked'],
    steps: [{ does: 'group', label: 'Take Alex out of Finance', again: 'Put Alex back in Finance', title: 'Alex\'s groups change', says: 'What was only for Finance ends too. Put them back, and only the groups change.' }],
  },
  {
    id: 'laptop', title: 'Alex leaves a laptop on the train',
    why: 'The laptop is still signed in, to more than one service. Ending it at one would leave the others open.',
    signals: ['session-revoked'],
    steps: [{ does: 'end-access', label: 'End Alex\'s access', title: 'An administrator ends Alex\'s access', says: 'Alex is signed out everywhere that listens, and can sign in again.' }],
  },
  {
    id: 'leaves', title: 'Alex goes on leave, and then leaves',
    why: 'An account that is closed here often lives on elsewhere. This is how the others find out the same minute, and not at the next yearly review.',
    signals: ['account-disabled', 'account-enabled', 'account-purged', 'session-revoked', 'identifier-recycled'],
    steps: [
      { does: 'account', label: 'Disable the account', again: 'Enable the account', title: 'An administrator disables or enables the account', says: 'Enable it again when Alex is back.' },
      { does: 'finish', label: 'Delete Alex', title: 'Alex\'s account is deleted', says: 'For good. Start again to play something else.' },
      { does: 'recycle', label: 'Give the address to somebody new', title: 'Three months later, a new colleague gets the address', says: 'Another Alex starts work, and gets alex@example.com. A service that knows people by their address would take them for the old one.' },
    ],
  },
  {
    id: 'listening', title: 'Is anybody listening?',
    why: 'No signals can mean that nothing happened, or that the connection is broken. So the other service asks for a test from time to time.',
    signals: ['verification'],
    steps: [{ does: 'verify', label: 'Ask for a test signal', title: 'The other service asks for a test signal', says: 'It sends a word along, and gets the same word back.' }],
  },
];
export const ALL = [...new Set(SCENARIOS.flatMap((one) => one.signals))];
