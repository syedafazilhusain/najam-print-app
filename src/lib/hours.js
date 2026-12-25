// When the shop is open. Everything is worked out in India time, whatever the phone is set to.
const MIN = 60000;
const DAY = 1440 * MIN;
const IST = 330 * MIN;

// days: weekday (0 = Sunday) -> 'closed' or [opens, closes]. off: holidays, both dates included.
// orders: true lets customers order while closed; those orders wait for the opening.
// until: when a "close now" or "open now" press ends by itself; null = till the owner changes it.
export const HOURS = { open: '10:00', close: '23:30', days: {}, off: [], until: null, orders: false };

const mins = (s) => { const [h, m] = s.split(':').map(Number); return h * 60 + m; };
const dayNo = (at) => Math.floor((at + IST) / DAY);
export const dateKey = (at) => new Date(at + IST).toISOString().slice(0, 10);
export const isNight = (at) => { const h = new Date(at + IST).getUTCHours(); return h >= 20 || h < 7; };
const weekday = (n) => new Date(n * DAY).getUTCDay();
const holiday = (h, n) => { const k = new Date(n * DAY).toISOString().slice(0, 10); return h.off.find((o) => o.from <= k && k <= o.to); };

// Opening and closing moment of one date, or null. A closing time before the opening time means after midnight.
function shift(h, n) {
  const d = h.days[weekday(n)];
  if (d === 'closed' || holiday(h, n)) return null;
  const [a, b] = d || [h.open, h.close];
  const midnight = n * DAY - IST;
  return { start: midnight + mins(a) * MIN, end: midnight + (mins(b) + (mins(b) <= mins(a) ? 1440 : 0)) * MIN };
}
const during = (h, at) => [dayNo(at) - 1, dayNo(at)].map((n) => shift(h, n)).find((s) => s && s.start <= at && at < s.end);
function nextStart(h, at) {
  for (let i = 0; i < 400; i += 1) { const s = shift(h, dayNo(at) + i); if (s && s.start > at) return s.start; }
  return null;
}

// { open, closes, opens, kind: 'closed' | 'break' | 'holiday', note, hold }
export function shopState(settings, at = Date.now()) {
  const h = settings?.hours || HOURS;
  const until = h.until ? Date.parse(h.until) : null;
  const hold = ['open', 'closed'].includes(settings?.forceStatus) && (until === null || until > at) ? settings.forceStatus : null;
  const now = during(h, at);
  if (hold === 'open' || (!hold && now)) {
    return { open: true, hold, late: !now, closes: !hold ? now.end : until === null ? null : during(h, until)?.end ?? until };
  }
  const opens = !hold ? nextStart(h, at) : until === null ? null : during(h, until) ? until : nextStart(h, until);
  const last = opens ? dayNo(opens) : dayNo(at);
  let off = null;
  for (let n = dayNo(at); n <= last && !off && (!hold || until); n += 1) off = holiday(h, n);
  const short = hold && opens && opens - at <= 4 * 60 * MIN && dayNo(opens) === dayNo(at);
  return { open: false, hold, opens, kind: short ? 'break' : off && holiday(h, dayNo(at)) ? 'holiday' : 'closed', note: (!short && off?.note) || '' };
}

// The next opening on a later day: what "closed for today" waits for.
export function nextDay(h, at = Date.now()) {
  const today = during(h, at) || shift(h, dayNo(at));
  return nextStart(h, today && today.end > at ? today.end - 1 : at);
}
// Tonight's closing time when the shop has not opened yet today.
export const closesToday = (h, at = Date.now()) => { const s = shift(h, dayNo(at)); return s && s.start > at ? s.end : null; };

// Whole hours a customer can pick for a day (0 = today).
export function pickupHours(settings, day, at = Date.now()) {
  const h = settings.hours;
  const n = dayNo(at) + day;
  const s = shift(h, n);
  if (!s) return [];
  const st = shopState(settings, at);
  const from = Math.max(s.start, day === 0 ? at + 10 * MIN : 0, !st.open && st.opens ? st.opens : 0);
  const out = [];
  for (let i = 0; i < 24; i += 1) { const t = n * DAY - IST + i * 60 * MIN; if (t >= from && t < s.end) out.push(`${i}:00`); }
  return out;
}

/* ---------- in words ---------- */
const PART = [[4, 'रात', 'رات', 'रात्री'], [12, 'सुबह', 'صبح', 'सकाळी'], [16, 'दोपहर', 'دوپہر', 'दुपारी'], [20, 'शाम', 'شام', 'संध्याकाळी'], [24, 'रात', 'رات', 'रात्री']];
export function clock(L, hhmm) {
  const m = mins(hhmm) % 1440;
  const h = Math.floor(m / 60);
  const t = `${h % 12 || 12}:${String(m % 60).padStart(2, '0')}`;
  const p = PART.find((x) => h < x[0]);
  return L(`${t}\u00a0${h < 12 ? 'AM' : 'PM'}`, `${p[1]} ${t}`, `${p[2]} ${t}`, `${p[3]} ${t}`);
}
const hhmm = (at) => new Date(at + IST).toISOString().slice(11, 16);
export const clockAt = (L, at) => clock(L, hhmm(at));
const date = (L, at, o) => new Date(at).toLocaleDateString(L('en-IN', 'hi-IN', 'ur-IN-u-nu-latn', 'mr-IN-u-nu-latn'), { timeZone: 'Asia/Kolkata', ...o });

// "tomorrow at 10:00 AM"
export function whenWords(L, at, now = Date.now()) {
  const gap = dayNo(at) - dayNo(now);
  const t = clockAt(L, at);
  if (gap === 0) return L(`today at ${t}`, `आज ${t} बजे`, `آج ${t} بجے`);
  if (gap === 1) return L(`tomorrow at ${t}`, `कल ${t} बजे`, `کل ${t} بجے`);
  const d = date(L, at, { weekday: 'long', day: 'numeric', month: 'short' });
  return L(`${d} at ${t}`, `${d}, ${t} बजे`, `${d}، ${t} بجے`, `${d}, ${t}`);
}
export function opensLine(L, st, now) {
  if (!st.opens) return L('We will open again soon', 'हम जल्दी फिर खुलेंगे', 'ہم جلد پھر کھلیں گے');
  const w = whenWords(L, st.opens, now);
  return L(`Opens ${w}`, `${w} खुलेगी`, `${w} کھلے گی`);
}
// Where an order sent while the shop is closed goes.
export function waitLine(L, st, now) {
  if (!st.opens) return L('Your order goes to the shop as soon as we open.', 'दुकान खुलते ही ऑर्डर पहुँच जाएगा।', 'دکان کھلتے ہی آرڈر پہنچ جائے گا۔');
  const w = whenWords(L, st.opens, now);
  return L(`Your order goes to the shop when we open, ${w}.`, `दुकान खुलते ही, ${w} ऑर्डर पहुँच जाएगा।`, `دکان کھلتے ہی، ${w} آرڈر پہنچ جائے گا۔`);
}
export function noOrderLine(L, st, now) {
  if (!st.opens) return L('You can order as soon as we open.', 'दुकान खुलते ही ऑर्डर कर सकेंगे।', 'دکان کھلتے ہی آرڈر کر سکیں گے۔');
  const w = whenWords(L, st.opens, now);
  return L(`You can order when we open, ${w}.`, `दुकान खुलने पर ऑर्डर करें, ${w}।`, `دکان کھلنے پر آرڈر کریں، ${w}۔`);
}
export function openLine(L, st) {
  if (!st.closes || st.late) return L('Open now', 'अभी खुली है', 'ابھی کھلی ہے');
  const t = clockAt(L, st.closes);
  return L(`Open till ${t}`, `${t} तक खुली है`, `${t} تک کھلی ہے`);
}
export function timeLeft(L, ms) {
  const m = Math.max(1, Math.ceil(ms / MIN));
  const h = Math.floor(m / 60);
  const r = m % 60;
  return [h && L(`${h} hr`, `${h} घंटे`, `${h} گھنٹے`), r && L(`${r} min`, `${r} मिनट`, `${r} منٹ`)].filter(Boolean).join(' ');
}

const span = (L, a, b) => L(`${clock(L, a)} to ${clock(L, b)}`, `${clock(L, a)} से ${clock(L, b)}`, `${clock(L, a)} سے ${clock(L, b)}`, `${clock(L, a)} ते ${clock(L, b)}`);
const dayName = (L, d) => date(L, (3 + d) * DAY + DAY / 2 - IST, { weekday: "long" });
// One line for the usual time, one for every weekday that differs, one for each coming holiday.
export function hoursLines(L, h, now = Date.now()) {
  const odd = Object.entries(h.days).sort((a, b) => a[0] - b[0]);
  const time = span(L, h.open, h.close);
  return [
    odd.length ? L(`Other days, ${time}`, `बाकी दिन, ${time}`, `باقی دن، ${time}`) : L(`Every day, ${time}`, `रोज़, ${time}`, `روزانہ، ${time}`),
    ...odd.map(([d, v]) => `${dayName(L, +d)}${L(', ', ', ', '، ')}${v === 'closed' ? L('closed', 'बंद', 'بند') : span(L, v[0], v[1])}`),
    ...h.off.filter((o) => o.to >= dateKey(now)).sort((a, b) => (a.from < b.from ? -1 : 1)).slice(0, 3).map((o) => {
      const f = (k) => date(L, Date.parse(`${k}T12:00:00+05:30`), { day: 'numeric', month: 'short' });
      const d = o.from === o.to ? f(o.from) : L(`${f(o.from)} to ${f(o.to)}`, `${f(o.from)} से ${f(o.to)}`, `${f(o.from)} سے ${f(o.to)}`, `${f(o.from)} ते ${f(o.to)}`);
      return `${L('Closed', 'बंद:', 'بند:')} ${d}${o.note ? ` (${o.note})` : ''}`;
    }),
  ];
}
