// The two sides of a stream of shared signals, both in this browser: the provider that signs events, and the service that checks and acts on them.
// Runs in Node.js too, for the tests.

const text = new TextEncoder();
const encode = (bytes) => btoa(String.fromCharCode(...new Uint8Array(bytes))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const decode = (part) => Uint8Array.from(atob(part.replace(/-/g, '+').replace(/_/g, '/')), (one) => one.charCodeAt(0));
const json = (part) => JSON.parse(new TextDecoder().decode(decode(part)));
const RS256 = { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' };
const random = (bytes) => [...crypto.getRandomValues(new Uint8Array(bytes))].map((one) => one.toString(16).padStart(2, '0')).join('');

export const ISSUER = 'https://id.example.com';
export const SERVICE = 'https://suppliers.example.com';
export const ADDRESS = 'alex@example.com';
const CAEP = 'https://schemas.openid.net/secevent/caep/event-type/';
const RISC = 'https://schemas.openid.net/secevent/risc/event-type/';
const FRAMEWORK = 'https://schemas.openid.net/secevent/ssf/event-type/';
/** The draft isn't adopted, so its events have no addresses under schemas.openid.net. These are made up. */
const DRAFT = 'https://schemas.example.com/secevent/recovery/event-type/';
export const TYPES = {
  'session-revoked': CAEP, 'credential-change': CAEP, 'token-claims-change': CAEP, 'risk-level-change': CAEP,
  'account-disabled': RISC, 'account-enabled': RISC, 'account-purged': RISC, 'credential-compromise': RISC, 'identifier-recycled': RISC, 'recovery-activated': RISC,
  'recovery-granted': DRAFT, 'recovery-completed': DRAFT, 'recovery-cancelled': DRAFT, 'recovery-reversed': DRAFT,
  verification: FRAMEWORK,
};
const DAY = 86_400;

/** Signs what happens to Alex. Each thing to do gives the events it causes, as they would be sent. */
export async function makeProvider({ clock = () => Date.now() } = {}) {
  const pair = await crypto.subtle.generateKey({ ...RS256, modulusLength: 2048, publicExponent: Uint8Array.of(1, 0, 1) }, false, ['sign', 'verify']);
  const kid = random(8);
  const { kty, n, e } = await crypto.subtle.exportKey('jwk', pair.publicKey);
  let skipped = 0;
  const now = () => Math.floor(clock() / 1000) + skipped;
  const alex = { id: crypto.randomUUID(), there: true, enabled: true, finance: true, level: 'LOW', recoveries: [], link: undefined };
  const person = () => ({ format: 'iss_sub', iss: ISSUER, sub: alex.id });

  async function sign(type, event, subject = person(), txn) {
    const header = { alg: 'RS256', typ: 'secevent+jwt', kid };
    const claims = { iss: ISSUER, aud: SERVICE, jti: crypto.randomUUID(), iat: now(), ...(txn ? { txn } : {}), sub_id: subject, events: { [TYPES[type] + type]: event } };
    const input = [header, claims].map((one) => encode(text.encode(JSON.stringify(one)))).join('.');
    return `${input}.${encode(await crypto.subtle.sign(RS256, pair.privateKey, text.encode(input)))}`;
  }
  /** What came of one change has one txn. */
  const all = (list) => { const txn = random(12); return Promise.all(list.map(([type, event, subject]) => sign(type, event, subject, txn))); };
  const by = (who, reason) => ({ event_timestamp: now(), initiating_entity: who, ...(reason ? { reason_admin: { en: reason } } : {}) });
  const passkey = (how, reason) => ['credential-change', { credential_type: how === 'create' ? 'fido2-platform' : 'fido2-roaming', change_type: how, ...by('user', reason) }];
  function level(to, reason) {
    const from = alex.level;
    alex.level = to;
    // The others hear only that the doubts became serious, or stopped being so.
    return (from === 'HIGH') === (to === 'HIGH') ? [] : [['risk-level-change', { principal: 'USER', current_level: to, previous_level: from, ...(reason ? { risk_reason: reason } : {}), ...by('policy') }]];
  }
  const aal = (n) => ({ namespace: 'NIST-AAL', level: `nist-aal${n}` });
  const inUse = () => alex.there && alex.enabled;

  const DOES = {
    'take-over': {
      when: () => inUse() && !alex.recoveries.some((one) => one.stolen),
      work() {
        const recovery = { id: random(16), stolen: true };
        alex.recoveries.push(recovery);
        return [
          ['recovery-activated', { recovery_id: recovery.id, event_timestamp: now() }],
          ['recovery-completed', { recovery_id: recovery.id, prior_credentials: 'retained', limited_trust_until: now() + 7 * DAY, assurance: aal(1), prior_assurance: aal(2), ...by('user') }],
          ...level('HIGH', 'ACCOUNT_RECOVERED'), passkey('create', 'A passkey was added'),
        ];
      },
    },
    undo: {
      when: () => inUse() && alex.recoveries.some((one) => one.stolen),
      work() {
        const gone = alex.recoveries.filter((one) => one.stolen);
        alex.recoveries = alex.recoveries.filter((one) => !one.stolen);
        const reason = 'A recovery of the account was undone';
        return [
          ...gone.map((one) => ['recovery-reversed', { recovery_id: one.id, reversed_by: 'prior-credential', ...by('user') }]),
          passkey('revoke', reason), ['session-revoked', by('user', reason)], ...level(alex.recoveries.length ? 'MEDIUM' : 'LOW'),
        ];
      },
    },
    link: {
      when: () => inUse() && !alex.link,
      work() {
        alex.link = random(16);
        return [['recovery-activated', { recovery_id: alex.link, event_timestamp: now() }], ['recovery-granted', { recovery_id: alex.link, prior_credentials: 'retained', grant_expires_at: now() + 600, ...by('admin') }]];
      },
    },
    'use-link': {
      when: () => inUse() && Boolean(alex.link),
      work() {
        const id = alex.link;
        alex.link = undefined;
        alex.recoveries.push({ id });
        return [
          ['recovery-completed', { recovery_id: id, prior_credentials: 'retained', limited_trust_until: now() + 7 * DAY, prior_assurance: aal(2), ...by('admin') }],
          ...(alex.level === 'HIGH' ? [] : level('MEDIUM')), passkey('create', 'A passkey was added'),
        ];
      },
    },
    'wait-link': {
      when: () => Boolean(alex.link),
      work() {
        const id = alex.link;
        alex.link = undefined;
        skipped += 1200;
        return [['recovery-cancelled', { recovery_id: id, cancelled_by: 'expired', ...by('policy') }]];
      },
    },
    group: {
      when: inUse,
      work() {
        alex.finance = !alex.finance;
        return [
          ['token-claims-change', { claims: { groups: alex.finance ? ['staff', 'finance'] : ['staff'] }, ...by('admin', 'The groups of the user changed') }],
          ...(alex.finance ? [] : [['session-revoked', by('policy', 'The user is not in the groups this service is for')]]),
        ];
      },
    },
    'end-access': { when: inUse, work: () => [['session-revoked', by('admin', 'An administrator ended the access of the user')]] },
    password: {
      when: inUse,
      work: () => [['credential-change', { credential_type: 'password', change_type: 'update', ...by('user', 'The password was changed') }], ['session-revoked', by('user', 'The password was changed')]],
    },
    leak: { when: inUse, work: () => [['credential-compromise', { credential_type: 'password', event_timestamp: now() }]] },
    account: {
      when: () => alex.there,
      work() {
        alex.enabled = !alex.enabled;
        return alex.enabled ? [['account-enabled', {}]] : [['account-disabled', {}], ['session-revoked', by('admin', 'The account was disabled')]];
      },
    },
    finish: {
      when: () => alex.there,
      work() {
        Object.assign(alex, { there: false, link: undefined });
        return [['account-purged', {}], ['session-revoked', by('admin', 'The account was deleted')]];
      },
    },
    recycle: {
      when: () => !alex.there && !alex.recycled,
      work() {
        alex.recycled = true;
        skipped += 90 * DAY;
        return [['identifier-recycled', {}, { format: 'email', email: ADDRESS }]];
      },
    },
  };
  return {
    keys: { keys: [{ kty, n, e, kid, alg: 'RS256', use: 'sig' }] },
    alex,
    now,
    actions: Object.keys(DOES),
    may: (name) => name === 'verify' || DOES[name].when(),
    async act(name) {
      // The service asks for this one, and it is about the connection.
      if (name === 'verify') return [await sign('verification', { state: random(8) }, { format: 'opaque', id: 'stream-1' })];
      if (!DOES[name].when()) throw new Error('That can\'t happen now.');
      return all(DOES[name].work());
    },
  };
}

/** The other service. It takes nothing on trust: `take` refuses an event that it can't be sure of. */
export function makeService({ keys }) {
  const taken = new Set();
  const alex = { signedIn: true, doubts: 'none', closed: false, disabled: false };
  const refuse = (why) => { throw new Error(why); };
  async function take(set) {
    const parts = String(set).split('.');
    let header;
    let claims;
    try { [header, claims] = parts.slice(0, 2).map(json); } catch { refuse('It isn\'t a signed event'); }
    if (parts.length !== 3 || header.typ !== 'secevent+jwt') refuse('It isn\'t a signed event');
    const key = keys.keys.find((one) => one.kid === header.kid);
    if (header.alg !== 'RS256' || !key) refuse('It isn\'t signed with a key of the provider');
    const known = await crypto.subtle.importKey('jwk', key, RS256, false, ['verify']);
    if (!(await crypto.subtle.verify(RS256, known, decode(parts[2]), text.encode(`${parts[0]}.${parts[1]}`)))) refuse('The signature doesn\'t fit');
    if (claims.iss !== ISSUER) refuse('It is from somebody else');
    if (claims.aud !== SERVICE) refuse('It is for another service');
    if (taken.has(claims.jti)) refuse('It came before');
    taken.add(claims.jti);
    const [[address, event]] = Object.entries(claims.events);
    const type = Object.keys(TYPES).find((one) => TYPES[one] + one === address) ?? address;
    act(type, event);
    return { header, claims, type, event };
  }
  /** What this service makes of it. Another one may do more, or less. */
  function act(type, event) {
    if (type === 'risk-level-change') alex.doubts = event.current_level === 'HIGH' ? 'serious' : event.current_level === 'MEDIUM' ? 'some' : 'none';
    if (['recovery-granted', 'recovery-completed'].includes(type) && alex.doubts === 'none') alex.doubts = 'some';
    if (['recovery-cancelled', 'recovery-reversed'].includes(type) && alex.doubts === 'some') alex.doubts = 'none';
    if (type === 'credential-compromise') Object.assign(alex, { signedIn: false, doubts: alex.doubts === 'none' ? 'some' : alex.doubts, leaked: true });
    // A new password settles what a leaked one put in doubt.
    if (type === 'credential-change' && event.credential_type === 'password' && alex.leaked) Object.assign(alex, { leaked: false, doubts: alex.doubts === 'some' ? 'none' : alex.doubts });
    if (type === 'session-revoked') alex.signedIn = false;
    if (type === 'account-disabled') Object.assign(alex, { signedIn: false, disabled: true });
    if (type === 'account-enabled') alex.disabled = false;
    if (type === 'account-purged') Object.assign(alex, { signedIn: false, closed: true });
  }
  return {
    take,
    alex,
    /** May the agent pay, with what Alex allowed? */
    pays: () => (alex.closed ? 'no' : alex.disabled || alex.doubts === 'serious' ? 'hold' : 'yes'),
    signIn() { if (!alex.closed && !alex.disabled) alex.signedIn = true; },
  };
}
