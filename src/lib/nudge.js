// Friendly reminders for someone who left without ordering. The phone shows them by itself, so they
// work with the app closed. They must never annoy, so:
//  - a chosen file that was not ordered: one reminder, about 45 minutes later, at most one in three days
//  - a service that was looked at: one reminder the next day
//  - otherwise one idea after 1 week, 3 weeks and 6 weeks, then silence until the app is opened again
//  - only between 11 AM and 8 PM on an open day, at least 3 days apart, none while an order is running
//  - one switch in Settings turns them all off
import { shopState } from './hours';
import { NUDGES } from './lines';
import { canNudge, setNudges } from './native';
import { readJson } from './hash';

const SLOT = 'najam_nudge';
const MIN = 60000;
const DAY = 1440 * MIN;
const IST = 330 * MIN;
const load = () => ({ on: true, plan: [], turn: 0, ...readJson(SLOT) });
const save = (s) => { try { localStorage.setItem(SLOT, JSON.stringify(s)); } catch { /* full */ } };

export const nudgesOn = () => load().on;
export function setNudgesOn(on) { save({ ...load(), on }); if (!on) setNudges([]); }

// Which reminder fits a rate card.
export const kindOf = (p) => (!p ? null : p.paperSize === 'Passport-4x6' ? 'passport' : p.paperSize === 'ID-card' ? 'idcard' : p.paperSize === 'Glossy-A4' ? 'photo' : p.colorMode === 'color-photo' || p.colorMode === 'color-text' ? 'colour' : 'bw');
export function sawService(kind) { if (kind) save({ ...load(), saw: kind }); }
export function ordered() { save({ ...load(), saw: null }); }

const hourOf = (at) => Math.floor(((at + IST) % DAY) / (60 * MIN));
// The first moment from then on that is in the daytime with the shop open.
export function goodTime(at, settings) {
  for (let t = at; t < at + 8 * DAY; t += 15 * MIN) { const h = hourOf(t); if (h >= 11 && h < 20 && shopState(settings, t).open) return t; }
  return null;
}
const evening = (at) => at - ((at + IST) % DAY) + 17.5 * 60 * MIN; // 5:30 PM of that day

// What to plan when the app goes to the background. Pure, so it can be tested.
export function makePlan(s, { now, settings, cart, active, delivery }) {
  if (!s.on || active) return [];
  const past = s.plan.filter((p) => p.at <= now);
  const last = Math.max(0, ...past.map((p) => p.at));
  const lastCart = Math.max(0, ...past.filter((p) => p.kind === 'cart').map((p) => p.at));
  const out = [];
  const add = (kind, at, gap) => {
    const before = out.length ? out[out.length - 1].at : last;
    const t = goodTime(Math.max(at, before + gap), settings);
    if (t) out.push({ kind, at: t });
  };
  if (cart && now - lastCart > 3 * DAY) add('cart', now + 45 * MIN, 0);
  else if (s.saw) add(s.saw, evening(now + DAY), 3 * DAY);
  const ideas = ['bw', 'passport', 'photo', 'idcard', 'colour', ...(delivery ? ['home'] : []), 'forms'];
  [7, 21, 42].forEach((d, i) => add(ideas[(s.turn + i) % ideas.length], evening(now + d * DAY), 3 * DAY));
  return out;
}

export function planNudges(L, more) {
  if (!canNudge()) return;
  const s = load();
  const plan = makePlan(s, more);
  setNudges(plan.map(({ kind, at }) => {
    const l = NUDGES[kind];
    const n = l[Math.floor(Math.random() * l.length)];
    return { at, pic: n[0], title: L(n[1], n[3], n[5]), text: L(n[2], n[4], n[6]) };
  }));
  // Shown ones stay in the list for the gaps; anything planned earlier and not shown is replaced.
  save({ ...s, plan: [...s.plan.filter((p) => p.at <= more.now && p.at > more.now - 30 * DAY), ...plan] });
}
// The app is open again: nothing may pop up over it.
export function holdNudges(now = Date.now()) {
  if (!canNudge()) return;
  const s = load();
  const shown = s.plan.filter((p) => p.at <= now);
  setNudges([]);
  save({ ...s, plan: shown, turn: (s.turn + shown.filter((p) => p.at > (s.opened || 0) && p.kind !== 'cart').length) % 7, opened: now, saw: shown.some((p) => p.kind === s.saw && p.at > (s.opened || 0)) ? null : s.saw });
}
