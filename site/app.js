// The page: scenarios on the left cause events, and the cards show each one as the other service gets it. Nothing leaves this browser.
import { KINDS, about, note, time } from './kinds.js';
import { make, panel } from './panel/panel.js';
import { ALL, SCENARIOS } from './scenarios.js';
import { SERVICE, makeProvider, makeService } from './signals.js';

const $ = (id) => document.getElementById(id);
const shown = panel($('panel'), { title: 'What the other service is told', kinds: KINDS, note, time, file: 'shared-signals', nothing: 'Nothing yet. Choose what happens to Alex.' });
const clock = (seconds) => new Date(seconds * 1000).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });

let provider;
let service;
let group = 0;
let busy = false;
/** Which signals each scenario has had. */
const had = new Map(SCENARIOS.map(({ id }) => [id, new Set()]));

for (const [i, { id, title, why, signals, steps }] of SCENARIOS.entries()) {
  const box = make('details', 'scenario');
  box.name = 'scenario';
  box.open = i === 0;
  const list = make('ul', 'scenario__signals');
  list.setAttribute('aria-label', 'Signals');
  for (const type of signals) {
    const chip = make('li', `signal kind--${about(type).kind}`, type);
    Object.assign(chip.dataset, { scenario: id, type });
    list.append(chip);
  }
  const does = make('ol', 'scenario__steps');
  for (const step of steps) {
    const button = make('button', 'do', step.label);
    button.type = 'button';
    button.dataset.do = step.does;
    if (step.again) Object.assign(button.dataset, { first: step.label, again: step.again });
    button.addEventListener('click', () => void play(step, id));
    const item = make('li');
    item.append(button, make('p', '', step.says));
    does.append(item);
  }
  box.append(make('summary', 'scenario__title', title), make('p', 'scenario__why', why), does, list);
  $('scenarios').append(box);
}

const DOUBTS = { none: ['good', 'None'], some: ['wait', 'Some'], serious: ['bad', 'Serious'] };
const PAYS = { yes: ['good', 'Yes'], hold: ['wait', 'On hold'], no: ['plain', 'No'] };
const badge = ([tone, text]) => make('span', `badge badge--${tone}`, text);
function draw() {
  const { alex } = provider;
  for (const button of document.querySelectorAll('[data-do]')) {
    button.disabled = busy || !provider.may(button.dataset.do);
    if (button.dataset.again) button.textContent = (button.dataset.do === 'group' ? alex.finance : alex.enabled) ? button.dataset.first : button.dataset.again;
  }
  $('doubts').replaceChildren(badge(DOUBTS[service.alex.doubts]));
  $('pays').replaceChildren(badge(PAYS[service.pays()]));
  $('there').replaceChildren(badge(service.alex.closed ? ['plain', 'Closed'] : service.alex.disabled ? ['bad', 'Kept out'] : service.alex.signedIn ? ['good', 'Signed in'] : ['wait', 'Signed out']));
  $('sign-in').hidden = service.alex.closed || service.alex.disabled || service.alex.signedIn;
  const all = new Set([...had.values()].flatMap((one) => [...one]));
  $('covered').textContent = `${all.size} of ${ALL.length} signals seen`;
  for (const chip of document.querySelectorAll('.signal')) {
    const seen = had.get(chip.dataset.scenario).has(chip.dataset.type);
    chip.classList.toggle('signal--seen', seen);
    chip.title = seen ? 'It came' : 'Not yet';
  }
}

function card(set, { header, claims, type, event }, title) {
  const { kind, from, title: what, then, risc } = about(type);
  return {
    key: claims.jti, kind, group: { id: String(group), title }, from: `${from}: ${type}`, title: what(event), then: then(event), small: risc, at: clock(claims.iat),
    badges: claims.sub_id.format === 'opaque' ? [] : [{ text: claims.sub_id.format === 'email' ? 'An address' : 'Alex' }],
    parts: [
      { title: 'What it says', value: claims },
      {
        title: 'How it arrives, and why it can be believed',
        value: { request: { POST: `${SERVICE}/signals`, 'Content-Type': 'application/secevent+jwt', body: `${set.slice(0, 28)}\u2026 (${set.length} characters)` }, 'header of the event': header, response: { status: 202 } },
        checks: ['It is an event, and not a sign-in token', 'The provider signed it: the signature fits its published key', 'It is for this service, and not another', 'It hasn\'t come before'],
      },
    ],
  };
}
async function play({ does, title }, scenario) {
  if (busy) return;
  busy = true;
  draw();
  group += 1;
  try {
    for (const set of await provider.act(does)) {
      const taken = await service.take(set);
      shown.add(card(set, taken, title));
      if (scenario) had.get(scenario).add(taken.type);
    }
    $('problem').hidden = true;
  } catch (error) {
    $('problem').textContent = `That didn't work: ${error.message}`;
    $('problem').hidden = false;
  }
  busy = false;
  draw();
}

async function start() {
  provider = await makeProvider();
  service = makeService({ keys: provider.keys });
  had.forEach((one) => one.clear());
  shown.replace([]);
  draw();
}
$('again').addEventListener('click', () => void start());
$('sign-in').addEventListener('click', () => { service.signIn(); draw(); });
start().catch(() => { $('problem').textContent = 'This browser can\'t sign events here. Use a current one, over https.'; $('problem').hidden = false; });
