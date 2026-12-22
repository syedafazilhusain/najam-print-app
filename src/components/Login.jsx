import React, { useState } from 'react';
import { Loader2, Lock } from 'lucide-react';
import { customerLogin } from '../lib/supabase';
import { Labelled } from '../ui';
import { LANGS } from './LangPicker';

const ME = 'najam_me';
export const loadMe = () => {
  try {
    const m = JSON.parse(localStorage.getItem(ME));
    return m?.name && /^[6-9]\d{9}$/.test(m.phone) ? m : null; // m.pin: this phone has logged in with a PIN
  } catch { return null; }
};

// Asked once, then remembered on this phone. The number is not checked by SMS, so a number
// alone never opens old orders: the customer's own 4-digit PIN does.
export default function Login({ L, me, mode, lang, setLang, onSaved, onClose }) {
  const [name, setName] = useState(me?.name || '');
  const [phone, setPhone] = useState(me?.phone || '');
  const [pin, setPin] = useState('');
  const [errs, setErrs] = useState({});
  const [busy, setBusy] = useState(false);

  const save = async (ev) => {
    ev.preventDefault();
    const digits = phone.replace(/\D/g, '').replace(/^(91|0)(?=\d{10}$)/, '');
    const e = {};
    if (!/^[6-9]\d{9}$/.test(digits)) e.phone = L('Write a 10-digit mobile number.', '10 अंकों का मोबाइल नंबर लिखिए।');
    if (!name.trim()) e.name = L('Write your name.', 'अपना नाम लिखिए।');
    if (!/^\d{4}$/.test(pin)) e.pin = L('Write 4 digits.', '4 अंक लिखिए।');
    setErrs(e);
    if (Object.keys(e).length || busy) return;
    setBusy(true);
    const next = { name: name.trim(), phone: digits };
    try {
      const result = await customerLogin({ ...next, pin });
      const no = {
        wrong: L('This number already has a PIN, and this is not it. Try again, or ask the shop to reset it.', 'इस नंबर का PIN पहले से बना है, और यह वो नहीं है। फिर कोशिश करें, या दुकान से PIN हटवाएँ।'),
        locked: L('Too many wrong tries. Wait a while, or ask the shop to reset the PIN.', 'कई बार गलत PIN डाला गया। थोड़ी देर रुकें, या दुकान से PIN हटवाएँ।'),
        ask_shop: L('This PIN is locked. Call the shop to reset it.', 'यह PIN बंद हो गया है। दुकान को कॉल करके हटवाएँ।'),
        weak: L('This PIN is too easy to guess. Choose another.', 'यह PIN बहुत आसान है। दूसरा चुनिए।'),
      }[result];
      if (no) { setBusy(false); setErrs({ pin: no }); return; }
      next.pin = true;
      try { localStorage.setItem(ME, JSON.stringify(next)); } catch { /* full */ }
      onSaved(next, result);
    } catch (err) {
      setBusy(false);
      setErrs({ save: `${L('Could not save. Check your internet and try again.', 'सेव नहीं हुआ। इंटरनेट देखकर फिर कोशिश करें।')} (${err.message || err})` });
    }
  };

  const edit = mode === 'edit';
  return (
    <div role="dialog" aria-modal="true" aria-label={L('Mobile login', 'मोबाइल लॉगिन')} className="safe-t fixed inset-0 z-50 overflow-y-auto bg-page">
      <form onSubmit={save} noValidate className="mx-auto flex min-h-full max-w-lg flex-col p-4">
        <div className="relative flex h-[196px] shrink-0 items-end justify-center rounded-[34px] bg-board pb-3">
          <div role="radiogroup" aria-label={L('Language', 'भाषा')} dir="ltr" className="absolute inset-x-3 top-3 z-10 flex justify-center gap-1.5">
            {LANGS.map((l) => <button key={l.id} type="button" role="radio" lang={l.id} aria-checked={lang === l.id} onClick={() => setLang(l.id)} className={`min-h-[44px] rounded-full px-4 text-[15px] font-semibold ${lang === l.id ? 'bg-letter text-white' : 'bg-white/60 text-letter'}`}>{l.label}</button>)}
          </div>
          <img src="./art/shop.webp" alt="" className="pop h-[122px]" />
        </div>
        <h1 className="mt-5 text-[26px]">{mode === 'pin' ? L('Keep your orders safe', 'अपने ऑर्डर सुरक्षित रखें') : edit ? L('Your details', 'आपकी जानकारी') : L('Log in with your mobile', 'मोबाइल नंबर से लॉगिन करें')}</h1>
        <p className="mt-1 text-soft">{mode === 'pin' ? L('Choose a PIN. On a new phone it brings your orders back.', 'एक PIN चुनें। नए फ़ोन पर इसी से ऑर्डर वापस आएँगे।') : edit ? L('Used for your next orders.', 'अगले ऑर्डर में यही इस्तेमाल होगा।') : L('Only once. We will not ask again on this phone.', 'सिर्फ़ एक बार। इस फ़ोन पर दोबारा नहीं पूछेंगे।')}</p>
        <div className="mt-4 space-y-3.5">
          <Labelled label={L('Mobile number', 'मोबाइल नंबर')} error={errs.phone}>
            <span dir="ltr" className="flex gap-2"><span className="num flex min-h-[50px] items-center rounded-2xl bg-tint px-4 text-[18px] font-semibold">+91</span>
              <input className="field num text-[18px] font-semibold tracking-wide" type="tel" inputMode="numeric" autoComplete="tel-national" value={phone} onChange={(e) => { setPhone(e.target.value); setErrs((x) => ({ ...x, phone: '' })); }} /></span>
          </Labelled>
          <Labelled label={L('Your name', 'आपका नाम')} error={errs.name}>
            <input className="field text-[18px] font-semibold" autoComplete="name" maxLength={60} value={name} onChange={(e) => { setName(e.target.value); setErrs((x) => ({ ...x, name: '' })); }} />
          </Labelled>
          <Labelled label={L('4-digit PIN', '4 अंकों का PIN')} error={errs.pin}>
            <input className="field num text-[22px] font-semibold tracking-[.5em]" dir="ltr" type="tel" inputMode="numeric" autoComplete="off" maxLength={4} value={pin} onChange={(e) => { setPin(e.target.value.replace(/\D/g, '')); setErrs((x) => ({ ...x, pin: '' })); }} />
            <span className="mt-1.5 block text-[14px] text-soft">{L('First time? Choose any 4 digits and remember them. Came before? Use the same PIN and your old orders come back.', 'पहली बार? कोई भी 4 अंक चुनें और याद रखें। पहले आ चुके हैं? वही PIN डालें, पुराने ऑर्डर वापस आ जाएँगे।')}</span>
          </Labelled>
        </div>
        <p className="mt-4 flex gap-2.5 text-[14px] text-soft"><Lock size={17} className="mt-0.5 shrink-0" />{L('Only the shop sees your name and number.', 'आपका नाम और नंबर सिर्फ़ दुकान देखती है।')}</p>
        {errs.save && <p role="alert" className="mt-4 text-bad">{errs.save}</p>}
        <div className="safe-b mt-auto space-y-1 pt-6">
          <button type="submit" disabled={busy} className="btn-main min-h-[58px] w-full text-[17px]">{busy && <Loader2 size={20} className="animate-spin" />}{edit ? L('Save', 'सेव करें') : L('Continue', 'आगे बढ़ें')}</button>
          <button type="button" onClick={onClose} disabled={busy} className="btn w-full text-soft">{mode === 'welcome' || mode === 'pin' ? L('Later', 'बाद में') : L('Go back', 'वापस')}</button>
        </div>
      </form>
    </div>
  );
}
