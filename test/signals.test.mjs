import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { about } from '../site/kinds.js';
import { ALL, SCENARIOS } from '../site/scenarios.js';
import { SERVICE, TYPES, makeProvider, makeService } from '../site/signals.js';

async function both() {
  const provider = await makeProvider();
  const service = makeService({ keys: provider.keys });
  const play = async (...names) => { const types = []; for (const name of names) for (const set of await provider.act(name)) types.push((await service.take(set)).type); return types; };
  return { provider, service, play };
}
/** What one scenario takes, with every way through it. */
const WAYS = {
  taken: [['take-over', 'undo']], lost: [['link', 'use-link'], ['link', 'wait-link']], leaked: [['leak', 'password']], job: [['group', 'group']], laptop: [['end-access']],
  leaves: [['account', 'account', 'finish', 'recycle']], listening: [['verify']],
};
for (const { id, title, signals, steps } of SCENARIOS) test(`${title}: exactly the signals it promises`, async () => {
  const came = new Set();
  const { play } = await both();
  for (const way of WAYS[id]) for (const type of await play(...way)) came.add(type);
  assert.deepEqual([...came].sort(), [...signals].sort());
  assert.deepEqual([...new Set(WAYS[id].flat())].sort(), steps.map((one) => one.does).sort());
});
test('between them, every signal there is, and each is explained', () => {
  assert.deepEqual([...ALL].sort(), Object.keys(TYPES).sort());
  for (const type of ALL) assert.ok(about(type).title({}) && about(type).then({}), type);
});
test('the agent waits while there are serious doubts, and goes on after', async () => {
  const { service, play } = await both();
  assert.equal(service.pays(), 'yes');
  await play('take-over');
  assert.deepEqual([service.pays(), service.alex.doubts], ['hold', 'serious']);
  await play('undo');
  assert.deepEqual([service.pays(), service.alex.doubts, service.alex.signedIn], ['yes', 'none', false]);
  await play('link');
  assert.equal(service.alex.doubts, 'some');
  await play('wait-link');
  assert.equal(service.alex.doubts, 'none');
  await play('link', 'use-link');
  assert.deepEqual([service.pays(), service.alex.doubts], ['yes', 'some'], 'the help desk answered for them');
  await play('take-over', 'undo');
  await play('account');
  assert.equal(service.pays(), 'hold');
  await play('account', 'finish');
  assert.equal(service.pays(), 'no');
});
test('a leaked password is settled by a new one', async () => {
  const { service, play } = await both();
  await play('leak');
  assert.deepEqual([service.alex.signedIn, service.alex.doubts], [false, 'some']);
  await play('password');
  assert.equal(service.alex.doubts, 'none');
});
test('an address that goes to somebody else is about the address, and not about Alex', async () => {
  const { provider, service, play } = await both();
  await play('finish');
  const [set] = await provider.act('recycle');
  assert.deepEqual((await service.take(set)).claims.sub_id, { format: 'email', email: 'alex@example.com' });
});
test('what came of one change has one txn', async () => {
  const { provider, service } = await both();
  const txns = [];
  for (const set of await provider.act('take-over')) txns.push((await service.take(set)).claims.txn);
  assert.equal(new Set(txns).size, 1);
  assert.equal(txns.length, 4);
});
test('the service refuses what it can\'t be sure of', async () => {
  const { provider, service } = await both();
  const [set] = await provider.act('end-access');
  const [header, claims, signature] = set.split('.');
  const pack = (value) => Buffer.from(JSON.stringify(value)).toString('base64url');
  const read = (part) => JSON.parse(Buffer.from(part, 'base64url'));
  const no = (made, why) => assert.rejects(service.take(made), { message: why });
  await no('nonsense', 'It isn\'t a signed event');
  await no(`${pack({ ...read(header), typ: 'JWT' })}.${claims}.${signature}`, 'It isn\'t a signed event');
  await no(`${pack({ ...read(header), alg: 'none' })}.${claims}.`, 'It isn\'t signed with a key of the provider');
  await no(`${header}.${pack({ ...read(claims), sub_id: { format: 'iss_sub', sub: 'somebody else' } })}.${signature}`, 'The signature doesn\'t fit');
  const [other] = await (await makeProvider()).act('end-access');
  await no(other, 'It isn\'t signed with a key of the provider');
  assert.equal(service.alex.signedIn, true, 'none of those did anything');
  assert.equal((await service.take(set)).claims.aud, SERVICE);
  await no(set, 'It came before');
});
test('the page asks for nothing from elsewhere', () => {
  const page = readFileSync(new URL('../site/index.html', import.meta.url), 'utf8');
  assert.ok(!/(?:src|<link[^>]*href)="(?:https?:)?\/\//.test(page) && !page.includes('connect-src'));
});
