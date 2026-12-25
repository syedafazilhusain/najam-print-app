import React, { useRef, useState } from 'react';
import { Camera, Loader2, ScanFace, Trash2 } from 'lucide-react';
import { cutFrame, findPerson, frameFace, newCanvas, paintBehind, photoCanvas, touchUp } from '../lib/cutout';

/* A photo for the paper, kept small so the form is still there next time. */
export function PhotoField({ L, value, onChange, logo, plain }) {
  const pick = useRef(null);
  const take = async (e) => { const f = e.target.files[0]; e.target.value = ''; if (!f) return; try { if (logo) { const { openPhoto } = await import('../lib/photoOps'); onChange((await openPhoto(f, 420)).toDataURL('image/png')); } else onChange((await photoCanvas(f, plain ? 760 : 640)).toDataURL('image/jpeg', 0.88)); } catch { /* not a photo */ } };
  const [work, setWork] = useState(''); // the photo as a passport photo: face in the middle, white behind
  const neat = async () => { setWork('on'); try { const i = new Image(); i.src = value; await i.decode(); const c = newCanvas(i.naturalWidth, i.naturalHeight); c.getContext('2d').drawImage(i, 0, 0); const p = await findPerson(c); if (!p) throw new Error('nobody'); const at = frameFace(c, p, 35 / 45); const done = paintBehind(c, p, '#FFFFFF', touchUp(c, p, 'enhance', 0.4)); onChange((at ? cutFrame(done, at, 420, 540) : done).toDataURL('image/jpeg', 0.9)); setWork(''); } catch { setWork('no'); } };
  return (
    <div className="space-y-2">
    <div className="flex items-center gap-3">
      <input ref={pick} type="file" accept="image/*" hidden onChange={take} />
      {value && <img src={value} alt="" className="h-20 w-16 rounded-[14px] object-cover" />}
      <button type="button" className="btn-line flex-1" onClick={() => pick.current.click()}><Camera size={19} />{logo ? (value ? L('Change the logo', 'लोगो बदलें', 'لوگو بدلیں', 'लोगो बदला') : L('Add a logo or photo', 'लोगो या फ़ोटो जोड़ें', 'لوگو یا فوٹو جوڑیں', 'लोगो किंवा फोटो जोडा')) : value ? L('Change photo', 'फ़ोटो बदलें', 'فوٹو بدلیں') : L('Add a photo', 'फ़ोटो जोड़ें', 'فوٹو جوڑیں')}</button>
      {value && <button type="button" onClick={() => onChange('')} aria-label={L('Remove photo', 'फ़ोटो हटाएँ', 'فوٹو ہٹائیں')} className="flex h-12 w-12 items-center justify-center text-bad"><Trash2 size={20} /></button>}
    </div>
    {value && !logo && !plain && <button type="button" className="btn-line w-full" disabled={work === 'on'} onClick={neat}>{work === 'on' ? <Loader2 size={19} className="animate-spin" /> : <ScanFace size={19} />}{L('White background, face in the middle', 'सफ़ेद बैकग्राउंड, चेहरा बीच में', 'سفید بیک گراؤنڈ، چہرہ بیچ میں', 'पांढरे बॅकग्राउंड, चेहरा मध्ये')}</button>}
    {work === 'no' && <p role="status" className="text-[15px] text-bad">{L('No face was found in this photo.', 'इस फ़ोटो में चेहरा नहीं मिला।', 'اس فوٹو میں چہرہ نہیں ملا۔', 'या फोटोत चेहरा सापडला नाही.')}</p>}
    </div>
  );
}

/* A sign from paper: the paper goes, only the ink stays. */
export function SignField({ L, value, onChange }) {
  const pick = useRef(null);
  const take = async (e) => { const f = e.target.files[0]; e.target.value = ''; if (!f) return; try { const { openPhoto, inkOf } = await import('../lib/photoOps'); const c = inkOf(await openPhoto(f, 1600), ''); const s = newCanvas(360, (360 * c.height) / c.width); const g = s.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(c, 0, 0, s.width, s.height); onChange(s.toDataURL('image/png')); } catch { /* not a photo */ } };
  return <div className="flex items-center gap-3"><input ref={pick} type="file" accept="image/*" hidden onChange={take} />{value && <img src={value} alt="" className="h-14 w-24 rounded-[12px] bg-white object-contain p-1" />}<button type="button" className="btn-line flex-1" onClick={() => pick.current.click()}><Camera size={19} />{value ? L('Change the sign', 'साइन बदलें', 'سائن بدلیں', 'सही बदला') : L('Photo of the sign (if wanted)', 'साइन की फ़ोटो (चाहें तो)', 'سائن کی فوٹو (چاہیں تو)', 'सहीचा फोटो (हवा असल्यास)')}</button>{value && <button type="button" aria-label={L('Remove', 'हटाएँ', 'ہٹائیں')} onClick={() => onChange('')} className="flex h-12 w-12 items-center justify-center text-bad"><Trash2 size={20} /></button>}</div>;
}
