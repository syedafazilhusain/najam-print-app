import { VIDEOS } from '../data/videos';
import { CSC_SERVICES } from '../data/shopData';
import SIZES from '../data/video-sizes.json';

// How the customer app looks. The shop changes it in Najam Counter (App design); it is saved in shop_settings.look.
// Everything read from there passes through cleanLook, so a missing or odd value never breaks the app.
export const MEDIA = `${import.meta.env.VITE_SUPABASE_URL}/storage/v1/object/public/app-media/`;
export const mediaUrl = (path) => (path ? MEDIA + path.split('/').map(encodeURIComponent).join('/') : '');

export const PALETTES = [
  ['Violet', '#5B3DF5', '#FFC21A'], ['Blue', '#1457D9', '#FFD23F'], ['Green', '#0B7A4B', '#FFD23F'], ['Red', '#C4213A', '#FFD66B'],
  ['Pink', '#B8246F', '#FFD0E4'], ['Teal', '#0A7280', '#FFC966'], ['Brown', '#7A4322', '#FFD08A'], ['Black', '#1C1930', '#FFC21A'],
];
// Eight layouts of the same app. Names, colours, sections and pictures stay when the shop changes from one to another.
export const UIS = { bold: 'Colourful', market: 'Delivery app', simple: 'Simple', blocks: 'Blocks', night: 'Night', menu: 'Rate card', poster: 'Poster', fast: 'Fast order' };
export const SHAPES = { round: '24px', soft: '14px', square: '5px', circle: '999px' };
export const CARD_COLOURS = ['c1', 'c2', 'c3', 'c4', 'c5', 'c6', 'brand', 'letter'];
export const SECTIONS = { offers: 'Offers', print: 'Print types and prices', tools: 'Free tools', videos: 'Videos', forms: 'Forms and certificates', note: 'Files are safe note' };

// The ways a section can come in. Each section starts with its own.
export const ANIMS = { none: 'No animation', up: 'From below', left: 'From the left', right: 'From the right', zoom: 'Grow', bounce: 'Bounce', flip: 'Flip', fade: 'Fade in' };
const ANIM_OF = { top: 'up', offers: 'right', print: 'bounce', tools: 'zoom', videos: 'left', forms: 'flip', note: 'up' };

// The size is one number, 70 to 150. It is zoom; where things stand all together, fewer of them also fit in a line.
export const SCALES = { s: 80, m: 100, l: 128 };
export const range = (id) => (id === 'top' ? [70, 125] : [70, 150]);
// In the two list layouts a print type is one line, so only the zoom changes there.
const sizeAt = (id, s, ui) => ((ui !== 'bold' && s.layout === 'grid' && (id === 'print' || id === 'tools')) || s.layout !== 'grid' || !['print', 'tools', 'videos', 'forms'].includes(id) ? 'm' : s.scale < 88 ? 's' : s.scale > 114 ? 'l' : 'm');
export const zoomOf = (id, s) => s.scale / (id === 'top' ? 100 : SCALES[s.size]);
export const withScale = (id, n) => { const [a, b] = range(id); return { scale: Math.min(b, Math.max(a, Math.round(n))) }; };

export const DEFAULT_LOOK = {
  ui: 'bold',
  motion: { on: true, speed: 'normal', auto: true, pages: true }, // auto: offers slide on by themselves
  colour: '#5B3DF5', accent: '#FFC21A', shape: 'round',
  top: { title: ['', '', ''], button: ['', '', ''], pic: 'kagzu', size: 'm', scale: 100, anim: ANIM_OF.top },
  tabs: { print: ['', '', ''], orders: ['', '', ''], scan: ['', '', ''], shop: ['', '', ''] },
  sections: ['offers', 'print', 'tools', 'videos', 'forms', 'note'].map((id) => ({ id, on: true, title: ['', '', ''], size: 'm', scale: 100, anim: ANIM_OF[id], shape: '', layout: id === 'print' || id === 'tools' ? 'grid' : 'row' })),
  videos: null, // null: the films that come with the app
  forms: null, // null: the forms that come with the app
  words: {}, // any other line the shop wrote itself: see withOwn in prefs.js
};

const text = (v, max = 60) => (typeof v === 'string' ? v.slice(0, max) : '');
const words = (v, max) => [0, 1, 2, 3].map((i) => text(v?.[i], max));
const one = (v, list, d) => (list.includes(v) ? v : d);
const path = (v) => (typeof v === 'string' && /^[\w./-]{1,120}$/.test(v) && !v.includes('..') ? v : '');
export const goodLink = (v) => (typeof v === 'string' && /^(https:\/\/|tel:\+?\d)/i.test(v.trim()) ? v.trim().slice(0, 300) : '');

const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
const light = (hex) => { const [r, g, b] = rgb(hex).map((c) => { const x = c / 255; return x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4; }); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
const mix = (hex, to, k) => `#${rgb(hex).map((c) => Math.round(c + (to - c) * k).toString(16).padStart(2, '0')).join('')}`;
const isHex = (v) => typeof v === 'string' && /^#[0-9a-f]{6}$/i.test(v);
// White words sit on the main colour and dark words on the second one, so each is moved until they can be read.
export function readable(hex, dark) {
  let c = hex;
  for (let i = 0; i < 20 && (dark ? 1.05 / (light(c) + 0.05) < 4.6 : (light(c) + 0.05) / 0.058 < 6); i += 1) c = mix(c, dark ? 0 : 255, 0.1);
  return c;
}

export const NOTHING = '\u200b'; // a line the shop took away
const ownWords = (w) => Object.fromEntries((w && typeof w === 'object' && !Array.isArray(w) ? Object.entries(w) : [])
  .filter(([k, v]) => k.length <= 300 && Array.isArray(v) && words(v, 200).some(Boolean)).slice(0, 150).map(([k, v]) => [k, words(v, 200)]));

const defaultVideo = (v) => ({ id: v.id, name: v.name });
export const builtIn = (id) => VIDEOS.find((v) => v.id === id);

/* The forms the shop fills for people: { id, on, title: [en, hi, ur], about, docs: [papers to bring] }. */
export const formsOf = (look) => look?.forms || CSC_SERVICES.map((s) => {
  const w = look?.words?.[s.title]; // a name changed before the forms had their own list
  return { id: s.id, on: true, title: w?.some(Boolean) ? [w[0] || s.title, w[1], w[2]] : [s.title, '', ''], about: s.shortDesc, docs: s.docs };
});
export const shownForms = (look) => formsOf(look).filter((f) => f.on && f.title.some((t) => t.trim()));

export function cleanLook(raw) {
  const r = raw && typeof raw === 'object' ? raw : {};
  const d = DEFAULT_LOOK;
  const ui = one(r.ui, Object.keys(UIS), 'bold');
  const sections = [];
  (Array.isArray(r.sections) ? r.sections : []).slice(0, 30).forEach((s) => {
    if (!s || typeof s.id !== 'string' || sections.some((x) => x.id === s.id)) return;
    const base = { id: s.id, on: s.on !== false, title: words(s.title, s.id === 'note' ? 200 : 60), ...withScale(s.id, Number.isFinite(s.scale) ? s.scale : SCALES[one(s.size, ['s', 'm', 'l'], 'm')]), anim: one(s.anim, Object.keys(ANIMS), ANIM_OF[s.id] || 'zoom'), shape: one(s.shape, Object.keys(SHAPES), ''), layout: one(s.layout, ['row', 'grid'], s.id === 'print' ? 'grid' : 'row') };
    base.size = sizeAt(s.id, base, ui);
    if (SECTIONS[s.id]) sections.push(base);
    else if (s.title?.[0] === 'New card' && !words(s.text, 200).some(Boolean) && !s.img) return; // added and never filled in
    else if (/^card-\w{1,20}$/.test(s.id)) sections.push({ ...base, text: words(s.text, 200), bg: one(s.bg, CARD_COLOURS, 'c4'), img: path(s.img), tap: one(s.tap, ['none', 'file', 'whatsapp', 'link'], 'none'), link: goodLink(s.link) });
  });
  d.sections.forEach((s, i) => { if (!sections.some((x) => x.id === s.id)) sections.splice(!raw?.sections ? i : s.id === 'tools' ? sections.findIndex((x) => x.id === 'print') + 1 : sections.length, 0, s); });
  const videos = !Array.isArray(r.videos) ? null : r.videos.slice(0, 60).filter((v) => v && typeof v.id === 'string').map((v) => {
    if (builtIn(v.id)) return { id: v.id, name: words(v.name).some(Boolean) ? words(v.name) : builtIn(v.id).name };
    return path(v.src) ? { id: v.id.slice(0, 40), name: words(v.name), src: path(v.src), poster: path(v.poster), bytes: Number(v.bytes) || 0, secs: Number(v.secs) || 0 } : null;
  }).filter((v, i, l) => v && l.findIndex((x) => x?.id === v.id) === i);
  const forms = !Array.isArray(r.forms) ? null : r.forms.slice(0, 60).filter((f) => f && typeof f.id === 'string' && /^[\w-]{1,40}$/.test(f.id)).map((f) => ({
    id: f.id, on: f.on !== false, title: words(f.title, 60), about: text(f.about, 400),
    docs: (Array.isArray(f.docs) ? f.docs : []).map((x) => text(x, 150).trim()).filter(Boolean).slice(0, 25),
  })).filter((f, i, l) => l.findIndex((x) => x.id === f.id) === i);
  return {
    ui, colour: readable(isHex(r.colour) ? r.colour : d.colour, true), accent: readable(isHex(r.accent) ? r.accent : d.accent, false), shape: one(r.shape, ['round', 'soft', 'square'], 'round'),
    top: { title: words(r.top?.title), button: words(r.top?.button, 40), pic: r.top?.pic === 'none' ? 'none' : path(r.top?.pic) || 'kagzu', size: one(r.top?.size, ['s', 'm', 'l'], 'm'), ...withScale('top', Number.isFinite(r.top?.scale) ? r.top.scale : 100), anim: one(r.top?.anim, Object.keys(ANIMS), ANIM_OF.top) },
    motion: { on: r.motion?.on !== false, speed: one(r.motion?.speed, ['slow', 'normal', 'fast'], 'normal'), auto: r.motion?.auto !== false, pages: r.motion?.pages !== false },
    tabs: { print: words(r.tabs?.print, 14), orders: words(r.tabs?.orders, 14), scan: words(r.tabs?.scan, 14), shop: words(r.tabs?.shop, 14) },
    sections, videos, forms, words: ownWords(r.words),
  };
}

/* The films to show, in order. */
export const videosOf = (look, now = Date.now()) => (look?.videos || VIDEOS.map(defaultVideo))
  .filter((v) => { const u = builtIn(v.id)?.until; return !u || now < Date.parse(`${u}T23:59:59+05:30`); })
  .map((v) => ({
    ...v,
    url: v.src ? mediaUrl(v.src) : new URL(`./videos/${v.id}.mp4`, document.baseURI).href,
    pic: v.src ? mediaUrl(v.poster) : `./videos/${v.id}.webp`,
    bytes: v.src ? v.bytes : SIZES[v.id]?.bytes || 0,
    secs: v.src ? v.secs : SIZES[v.id]?.secs || 0,
  }));

/* The shop's own words when it wrote some, in every language it wrote them. */
export const say = (L, own, ...usual) => (own?.some(Boolean) ? (() => { const any = own.find(Boolean); return L(own[0] || any, own[1] || own[0] || any, own[2] || own[0] || any, own[3] || own[1] || own[0] || any); })() : L(...usual));

const three = (hex) => rgb(hex).join(' ');
export const lookVars = (look) => ({
  '--brand': three(look.colour), '--sun': three(look.accent), '--r': SHAPES[look.shape],
  '--rp': { round: '26px', soft: '16px', square: '6px' }[look.shape], '--rb': { round: '9999px', soft: '16px', square: '6px' }[look.shape],
});
export const secVars = (s) => (s.shape ? { '--r': SHAPES[s.shape] } : undefined);

// The last design is kept on the phone, so the app opens with it and does not change in front of the person.
const KEY = 'najam_look';
export const heldLook = () => { try { return cleanLook(JSON.parse(localStorage.getItem(KEY))); } catch { return cleanLook(null); } };
export const holdLook = (look) => { try { localStorage.setItem(KEY, JSON.stringify(look)); } catch { /* full */ } };
