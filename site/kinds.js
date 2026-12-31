// What each signal means, in words for people.
import { round } from './panel/panel.js';

export const KINDS = {
  recovery: { name: 'Recoveries', icon: `M4 12a8 8 0 1 0 2.6-5.900L4 8.500M4 3.500v5h5${round(12, 12, 1.5)}M12 13.500V16` },
  risk: { name: 'Risk', icon: 'M12 3 2.500 20h19zM12 10v4.500M12 17.300v.2' },
  credential: { name: 'Passwords and passkeys', icon: `${round(8, 14, 4.5)}M11.200 10.800 20 2.500M16 6l3 3` },
  session: { name: 'Access that ends', icon: 'M10 4H5v16h5M14 8l4 4-4 4M18 12H9' },
  groups: { name: 'Groups', icon: `${round(9, 8, 3.5)}M2.500 20c0-3.500 2.800-6 6.500-6s6.500 2.500 6.500 6M16 5a3.500 3.500 0 0 1 0 6.500M18.500 14.500c2 1 3 3 3 5.500` },
  account: { name: 'Accounts', icon: `${round(12, 8, 4)}M4 21c0-4 3.500-7 8-7s8 3 8 7` },
  stream: { name: 'This connection', icon: 'M3 12h4l3-7 4 14 3-7h4' },
};

const CAEP = 'CAEP';
const RISC = 'RISC';
const DRAFT = 'Recovery Events draft';
const ONLY_BEGAN = 'No RISC equivalent: its recovery-activated only says that one began';
const added = ({ change_type: how }) => ({ create: 'added', revoke: 'taken away', delete: 'taken away', update: 'changed' }[how] ?? 'changed');
const THING = { password: 'password', 'fido2-platform': 'passkey', 'fido2-roaming': 'passkey' };
const high = (event) => event.current_level === 'HIGH';

/** `title` is what happened. `then` is what a service that hears it would do. `risc` is what RISC 1.0 has for it, for those that aren't RISC's own. */
const ABOUT = {
  'recovery-activated': { kind: 'recovery', from: RISC, title: () => 'A recovery of the account began', then: () => 'Be careful with this account from here.' },
  'recovery-granted': { kind: 'recovery', from: DRAFT, risc: ONLY_BEGAN, title: () => 'An administrator let somebody recover the account', then: () => 'Whoever has the link can get in. Be careful until it is used or runs out.' },
  'recovery-completed': { kind: 'recovery', from: DRAFT, risc: ONLY_BEGAN, title: () => 'Somebody got in without the old passkey', then: () => 'Hold what matters most until they have shown again who they are.' },
  'recovery-cancelled': { kind: 'recovery', from: DRAFT, risc: ONLY_BEGAN, title: () => 'The recovery came to nothing', then: () => 'Go on as before.' },
  'recovery-reversed': { kind: 'recovery', from: DRAFT, risc: ONLY_BEGAN, title: () => 'It wasn\'t the owner, and it was undone', then: () => 'Look at what was changed since the recovery, and take it back.' },
  'risk-level-change': {
    kind: 'risk', from: CAEP, risc: 'No RISC equivalent', title: (event) => (high(event) ? 'There are serious doubts about this person' : 'There are no serious doubts any more'),
    then: (event) => (high(event) ? 'Ask for more before anything risky, or wait.' : 'Go on as before.'),
  },
  'credential-change': { kind: 'credential', from: CAEP, risc: 'No RISC equivalent', title: (event) => `A ${THING[event.credential_type] ?? 'way to sign in'} was ${added(event)}`, then: () => 'Nothing by itself. It matters together with the others.' },
  'credential-compromise': { kind: 'credential', from: RISC, title: () => 'Somebody else may know this person\'s password', then: () => 'Sign them out. If they use the same password here, ask for a new one.' },
  'session-revoked': { kind: 'session', from: CAEP, risc: 'RISC equivalent: sessions-revoked, which is deprecated in favour of this one', title: () => 'This person\'s access was ended', then: () => 'Sign them out everywhere, now.' },
  'token-claims-change': { kind: 'groups', from: CAEP, risc: 'No RISC equivalent', title: () => 'This person\'s groups changed', then: () => 'Look again at what they may do.' },
  'account-disabled': { kind: 'account', from: RISC, title: () => 'The account was disabled', then: () => 'Sign them out, and don\'t let them back in.' },
  'account-enabled': { kind: 'account', from: RISC, title: () => 'The account was enabled', then: () => 'They may sign in again.' },
  'account-purged': { kind: 'account', from: RISC, title: () => 'The account was deleted', then: () => 'Sign them out, and close what they had here.' },
  'identifier-recycled': { kind: 'account', from: RISC, title: () => 'This address belongs to somebody else now', then: () => 'Don\'t give the new owner what belonged to the old one.' },
  verification: { kind: 'stream', from: 'Shared Signals Framework', title: () => 'The connection works', then: () => 'Nothing. This service asked for it, to see whether signals arrive.' },
};
export const about = (type) => ABOUT[type];

/** Around every event. Explained, and not marked. */
const AROUND = {
  iss: 'who says so', aud: 'for this service only', jti: 'the same if it comes twice', txn: 'the same for all that came of one change', sub_id: 'who or what it is about',
  typ: 'an event, so it can\'t pass for a sign-in', kid: 'the key it was signed with', iat: 'when it was signed', status: 'taken',
};
/** What an event says itself, which is marked. */
const IN_EVENT = {
  event_timestamp: 'when it happened', current_level: 'how serious the doubts are', previous_level: 'and before', risk_reason: 'why', credential_type: 'what kind', change_type: 'what became of it',
  prior_credentials: 'whether an older passkey still works', limited_trust_until: 'how long to be careful', assurance: 'how well they showed who they are', prior_assurance: 'how well they could before',
  recovery_id: 'one recovery, from beginning to end', reversed_by: 'who undid it', cancelled_by: 'why', grant_expires_at: 'how long the link works', reason_admin: 'for the administrator there',
  groups: 'all they are in now', state: 'what this service sent along', email: 'an address, because it is about that and not a person',
};
export const note = (name) => (Object.hasOwn(IN_EVENT, name) ? { text: IN_EVENT[name], marked: true } : Object.hasOwn(AROUND, name) ? { text: AROUND[name] } : undefined);
const TIMES = ['iat', 'event_timestamp', 'limited_trust_until', 'grant_expires_at'];
export const time = (name, value) => (TIMES.includes(name) && typeof value === 'number' ? new Date(value * 1000).toLocaleString() : undefined);
