import { ENDS, LETTERS } from '../data/letters';
import { PW, Paper, fontsFor } from './paper';

export { JOBS, RESUMES, SAMPLE_JOB, coverText, resume, resumeWords } from './resumes';
export { BIO, BIODATAS, BIO_LINES, HEADS, SAMPLE_BIO, bioWords, biodata, biodataStart, yearsOld } from './biodatas';

/* ---------- applications ---------- */
const showDate = (s) => (/^\d{4}-\d\d-\d\d$/.test(s || '') ? s.split('-').reverse().join('/') : s);
export function letterText(id, lang, v) {
  const l = LETTERS.find((x) => x.id === id);
  const put = (t) => t.replace(/\{(\w+)\}/g, (_, k) => showDate((v[k] || '').trim()) || '____________');
  const [to, subject, body] = l[lang].map(put);
  return { to, subject, body };
}
export async function letter({ lang, to, subject, body, name, date }) {
  await fontsFor(to + subject + body + name);
  const [dateWord, subjectWord, toWord, end] = ENDS[lang];
  const p = new Paper(); const o = { size: 15.5 }; p.left = 76; p.wide = PW - 152; p.top = 76; p.y = 76;
  const free = !to.trim() && !subject.trim(); // an empty page: only what was written
  if (!free) p.text(`${dateWord}: ${showDate(date)}`, { ...o, align: 'end', after: 10 });
  if (to.trim()) p.text(`${toWord}\n${to}`, { ...o, after: 20 });
  if (subject.trim()) p.text(`${subjectWord}: ${subject}`, { ...o, weight: 600, after: 18 });
  p.text(body, { ...o, after: 26 });
  if (free) return p;
  p.need(110); p.text(end, { ...o, align: 'end', after: 44 }); p.text(name || '____________', { ...o, weight: 600, align: 'end' });
  return p;
}
