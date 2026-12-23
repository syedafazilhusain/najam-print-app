import React, { useEffect, useRef, useState } from 'react';
import { Check, Loader2, LocateFixed, MapPin, Search } from 'lucide-react';
import { interestSent, isNear, loadArea, saveArea, sendInterest } from '../lib/area';
import { parseSpot, placeAt, searchIndia } from '../lib/places';
import { Labelled } from '../ui';
import { LANGS } from './LangPicker';
import { loadMe } from './Login';

const locate = () => new Promise((ok, no) => {
  if (!navigator.geolocation) no(new Error('none'));
  else navigator.geolocation.getCurrentPosition((p) => ok({ lat: +p.coords.latitude.toFixed(6), lng: +p.coords.longitude.toFixed(6) }), no, { enableHighAccuracy: true, timeout: 15000, maximumAge: 600000 });
});

/* Asked once: Amravati or another city. Outside Amravati, a short survey instead of the shop. */
export default function CityCheck({ L, lang, setLang, onDone }) {
  const [step, setStep] = useState(() => (loadArea() === 'other' ? (interestSent() ? 'thanks' : 'survey') : 'ask'));
  const [finding, setFinding] = useState(false);
  const [error, setError] = useState('');
  const [spot, setSpot] = useState(null); // from the phone's location, handed to the survey
  const box = useRef(null);
  useEffect(() => { box.current?.scrollTo(0, 0); box.current?.focus(); }, [step]);

  const here = () => { saveArea('amravati'); onDone('amravati'); };
  const away = (p) => { setSpot(p || null); saveArea('other'); setStep('survey'); };
  const find = async () => {
    setFinding(true); setError('');
    try {
      const p = await locate();
      if (isNear(p)) here(); else away(p);
    } catch { setError(L('Your location was not found. Choose your city above.', 'लोकेशन नहीं मिली। ऊपर से अपना शहर चुनें।', 'لوکیشن نہیں ملی۔ اوپر سے اپنا شہر چنیں۔')); }
    setFinding(false);
  };

  return (
    <div ref={box} tabIndex={-1} role="dialog" aria-modal="true" aria-label={L('Your city', 'आपका शहर', 'آپ کا شہر')} className="safe-t fixed inset-0 z-50 overflow-y-auto bg-page outline-none">
      <div className="mx-auto flex min-h-full max-w-lg flex-col p-4">
        <div className={`relative flex shrink-0 items-end justify-center rounded-[34px] bg-brand pb-2 ${step === 'survey' ? 'h-[186px]' : 'h-[236px]'}`}>
          <div role="radiogroup" aria-label={L('Language', 'भाषा')} dir="ltr" className="absolute inset-x-3 top-3 z-10 flex justify-center gap-1.5">
            {LANGS.map((l) => <button key={l.id} type="button" role="radio" lang={l.id} aria-checked={lang === l.id} onClick={() => setLang(l.id)} className={`min-h-[44px] rounded-full px-4 text-[15px] font-semibold ${lang === l.id ? 'bg-sun text-letter' : 'bg-white/15 text-white'}`}>{l.label}</button>)}
          </div>
          <img src={`./art/${step === 'thanks' ? 'printu-jump' : 'printu-hi'}.webp`} alt="" className={step === 'survey' ? 'h-[122px]' : 'printu h-[166px]'} />
        </div>

        {step === 'ask' && (
          <>
            <h1 className="mt-5 text-[26px]">{L('Which city are you in?', 'आप किस शहर में हैं?', 'آپ کس شہر میں ہیں؟')}</h1>
            <p className="mt-1 text-soft">{L('We ask only once.', 'सिर्फ़ एक बार पूछ रहे हैं।', 'صرف ایک بار پوچھ رہے ہیں۔')}</p>
            <div className="mt-5 space-y-3">
              <button type="button" onClick={here} className="btn-main min-h-[64px] w-full text-[18px]"><MapPin size={21} />{L('Amravati', 'अमरावती', 'امراوتی')}</button>
              <button type="button" onClick={() => away()} className="btn-line min-h-[64px] w-full text-[18px]">{L('Another city', 'दूसरा शहर', 'دوسرا شہر')}</button>
              <button type="button" onClick={find} disabled={finding} className="btn w-full text-ink">{finding ? <Loader2 size={18} className="animate-spin" /> : <LocateFixed size={18} />}{L('Find it by my location', 'मेरी लोकेशन से पता करें', 'میری لوکیشن سے معلوم کریں')}</button>
            </div>
            {error && <p role="alert" className="mt-2 text-bad">{error}</p>}
          </>
        )}

        {step === 'survey' && <Survey L={L} start={spot} onNear={here} onSent={() => setStep('thanks')} onBack={() => onDone('other')} />}

        {step === 'thanks' && (
          <>
            <h1 className="mt-5 text-[26px]">{L('Thank you! Your answer has reached us.', 'शुक्रिया! आपका जवाब हम तक पहुँच गया।', 'شکریہ! آپ کا جواب ہم تک پہنچ گیا۔')}</h1>
            <p className="mt-2 text-soft">{L('We will open first in the city that sends the most answers. Share the app with your friends there.', 'जिस शहर से सबसे ज़्यादा जवाब आएँगे, हम पहले वहीं आएँगे। अपने शहर के दोस्तों को भी ऐप भेजें।', 'جس شہر سے سب سے زیادہ جواب آئیں گے، ہم پہلے وہیں آئیں گے۔ اپنے شہر کے دوستوں کو بھی ایپ بھیجیں۔')}</p>
            <div className="safe-b mt-auto space-y-1 pt-6">
              <button type="button" onClick={() => onDone('other')} className="btn-main min-h-[58px] w-full text-[17px]">{L('See the app', 'ऐप देखें', 'ایپ دیکھیں')}</button>
              <button type="button" onClick={() => setStep('survey')} className="btn w-full text-soft">{L('Change my answer', 'जवाब बदलें', 'جواب بدلیں')}</button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}

function Survey({ L, start, onNear, onSent, onBack }) {
  const [name, setName] = useState(() => loadMe()?.name || '');
  const [city, setCity] = useState('');
  const [address, setAddress] = useState('');
  const [spot, setSpot] = useState(null); // { lat, lng, name, about }
  const [q, setQ] = useState('');
  const [found, setFound] = useState(null);
  const [busy, setBusy] = useState(''); // search | gps | send
  const [note, setNote] = useState('');
  const [errs, setErrs] = useState({});
  const alive = useRef(true);
  useEffect(() => { alive.current = true; if (start) at(start); return () => { alive.current = false; }; }, []);

  const choose = (p) => {
    setSpot(p); setFound(null); setNote('');
    if (p.city) { setCity(p.city); setErrs((x) => ({ ...x, city: '', place: '' })); } else setErrs((x) => ({ ...x, place: '' }));
  };
  async function at(p) {
    setBusy('gps'); setNote('');
    const full = await placeAt(p.lat, p.lng).catch(() => ({ ...p, name: `${p.lat.toFixed(4)}, ${p.lng.toFixed(4)}`, about: '', city: '' }));
    if (alive.current) { choose(full); setBusy(''); }
  }
  const gps = async () => {
    setBusy('gps'); setNote('');
    try { const p = await locate(); if (alive.current) await at(p); } catch { if (alive.current) { setBusy(''); setNote(L('Your location was not found. Search for your area instead.', 'लोकेशन नहीं मिली। अपना इलाका खोजकर डालें।', 'لوکیشن نہیں ملی۔ اپنا علاقہ تلاش کر کے ڈالیں۔')); } }
  };
  const search = async () => {
    if (q.trim().length < 2 || busy) return;
    document.activeElement?.blur();
    const point = parseSpot(q);
    if (point) { at(point); return; }
    setBusy('search'); setNote('');
    try {
      const list = await searchIndia(q);
      if (!alive.current) return;
      setFound(list.length ? list : null);
      if (!list.length) setNote(L('Not found. Try only the name of your city or area.', 'नहीं मिला। सिर्फ़ शहर या इलाके का नाम लिखें।', 'نہیں ملا۔ صرف شہر یا علاقے کا نام لکھیں۔'));
    } catch { if (alive.current) setNote(L('Search did not work. Write your city below.', 'सर्च नहीं हुआ। नीचे अपना शहर लिख दें।', 'سرچ نہیں ہوا۔ نیچے اپنا شہر لکھ دیں۔')); }
    if (alive.current) setBusy('');
  };
  const send = async (ev) => {
    ev.preventDefault();
    const e = {};
    if (!name.trim()) e.name = L('Write your name.', 'अपना नाम लिखिए।');
    if (city.trim().length < 2) e.city = L('Write your city.', 'अपने शहर का नाम लिखें।', 'اپنے شہر کا نام لکھیں۔');
    if (address.trim().length < 5) e.address = L('Write your area and street.', 'अपना इलाका और गली लिखें।', 'اپنا علاقہ اور گلی لکھیں۔');
    setErrs(e);
    if (Object.keys(e).length || busy) return;
    setBusy('send');
    try {
      await sendInterest({ name: name.trim(), city: city.trim(), address: address.trim(), lat: spot?.lat, lng: spot?.lng });
      onSent();
    } catch { if (alive.current) { setBusy(''); setErrs({ send: L('Not sent. Check your internet and try again.', 'नहीं गया। इंटरनेट देखकर फिर कोशिश करें।', 'نہیں گیا۔ انٹرنیٹ دیکھ کر پھر کوشش کریں۔') }); } }
  };
  const near = spot ? isNear(spot) : /^\s*(amra?o?w?v?ati|अमरावती|امراوتی)\s*$/i.test(city);

  return (
    <form onSubmit={send} noValidate className="flex flex-1 flex-col">
      <h1 className="mt-5 text-[26px]">{L('Sorry, we are not in your city yet', 'सॉरी, हम अभी आपके शहर में नहीं हैं', 'سوری، ہم ابھی آپ کے شہر میں نہیں ہیں')}</h1>
      <p className="mt-2 text-soft">{L('Want this service in your city? Fill in this short survey. We will open soonest in the city that sends the most answers.', 'अपने शहर में यह सर्विस चाहिए? यह छोटा सा सर्वे भर दें। जिस शहर से सबसे ज़्यादा जवाब आएँगे, हम सबसे पहले वहाँ आएँगे।', 'اپنے شہر میں یہ سروس چاہیے؟ یہ چھوٹا سا سروے بھر دیں۔ جس شہر سے سب سے زیادہ جواب آئیں گے، ہم سب سے پہلے وہاں آئیں گے۔')}</p>

      <div className="mt-5 space-y-4">
        <Labelled label={L('Your name', 'आपका नाम')} error={errs.name}>
          <input className="field font-semibold" autoComplete="name" maxLength={60} value={name} onChange={(e) => { setName(e.target.value); setErrs((x) => ({ ...x, name: '' })); }} />
        </Labelled>

        <Labelled group label={L('Your location', 'आपकी लोकेशन', 'آپ کی لوکیشن')}>
          <div className="relative">
            <input type="search" className="field !pe-16" enterKeyHint="search" autoComplete="off" maxLength={300} value={q} onChange={(e) => { setQ(e.target.value); setFound(null); setNote(''); }}
              onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); search(); } }} aria-label={L('Search your area or city', 'अपना इलाका या शहर खोजें', 'اپنا علاقہ یا شہر تلاش کریں')} placeholder={L('Search your area or city', 'अपना इलाका या शहर खोजें', 'اپنا علاقہ یا شہر تلاش کریں')} />
            <button type="button" onClick={search} disabled={Boolean(busy)} aria-label={L('Search', 'खोजें')} className="absolute end-1.5 top-1/2 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-2xl bg-act text-onact">{busy === 'search' ? <Loader2 size={19} className="animate-spin" /> : <Search size={19} />}</button>
          </div>
          {found && (
            <ul className="mt-2 overflow-hidden rounded-[22px] border border-line bg-paper" aria-label={L('Places found', 'मिली हुई जगहें')}>
              {found.map((p) => (
                <li key={`${p.name}${p.lat}${p.lng}`} className="border-b border-line last:border-0">
                  <button type="button" onClick={() => choose(p)} className="flex min-h-[52px] w-full items-center gap-3 px-3.5 py-2 text-start"><MapPin size={19} className="shrink-0 text-soft" />
                    <span className="min-w-0 flex-1"><span className="block truncate font-semibold" dir="auto">{p.name}</span><span className="block truncate text-[14px] text-soft" dir="auto">{p.about}</span></span></button>
                </li>
              ))}
            </ul>
          )}
          {!found && spot && <p className="mt-2 flex items-center gap-2.5 rounded-[20px] bg-c5 px-4 py-2.5 text-letter"><Check size={19} className="shrink-0" /><span className="min-w-0" dir="auto"><b className="font-semibold">{spot.name}</b>{spot.about && <span className="block truncate text-[14px]">{spot.about}</span>}</span></p>}
          {note && <p role="alert" className="mt-2 text-[15px] text-bad">{note}</p>}
          <button type="button" onClick={gps} disabled={Boolean(busy)} className="btn-line mt-2 w-full">{busy === 'gps' ? <Loader2 size={18} className="animate-spin" /> : <LocateFixed size={18} />}{L('Use my location', 'मेरी लोकेशन लें')}</button>
        </Labelled>

        {near ? (
          <div className="rounded-[24px] bg-c4 p-4 text-letter">
            <p className="font-semibold">{L('Good news: we already work here!', 'अच्छी खबर: यहाँ तो हम पहले से हैं!', 'اچھی خبر: یہاں تو ہم پہلے سے ہیں!')}</p>
            <button type="button" onClick={onNear} className="btn mt-3 w-full bg-letter text-white">{L('Open the app', 'ऐप खोलें', 'ایپ کھولیں')}</button>
          </div>
        ) : null}

        <Labelled label={L('City', 'शहर', 'شہر')} error={errs.city}>
          <input className="field font-semibold" autoComplete="address-level2" maxLength={60} value={city} onChange={(e) => { setCity(e.target.value); setErrs((x) => ({ ...x, city: '' })); }} />
        </Labelled>
        <Labelled label={L('Your address', 'आपका पता', 'آپ کا پتہ')} error={errs.address}>
          <textarea className="field" rows={2} maxLength={250} autoComplete="street-address" value={address} onChange={(e) => { setAddress(e.target.value); setErrs((x) => ({ ...x, address: '' })); }} placeholder={L('Area, street, landmark', 'इलाका, गली, पास की पहचान', 'علاقہ، گلی، پاس کی پہچان')} />
        </Labelled>
      </div>
      <p className="mt-4 text-[14px] text-soft">{L('Only the shop sees your answer.', 'आपका जवाब सिर्फ़ दुकान देखती है।', 'آپ کا جواب صرف دکان دیکھتی ہے۔')} <a href="./privacy.html" className="underline underline-offset-4">{L('Privacy', 'प्राइवेसी')}</a></p>
      {errs.send && <p role="alert" className="mt-3 text-bad">{errs.send}</p>}
      <div className="safe-b mt-auto space-y-1 pt-6">
        <button type="submit" disabled={Boolean(busy)} className="btn-main min-h-[58px] w-full text-[17px]">{busy === 'send' && <Loader2 size={20} className="animate-spin" />}{L('Send my answer', 'जवाब भेजें', 'جواب بھیجیں')}</button>
        <button type="button" onClick={onNear} className="btn w-full text-soft">{L('I am in Amravati', 'मैं अमरावती में हूँ', 'میں امراوتی میں ہوں')}</button>
        <button type="button" onClick={onBack} className="btn w-full text-soft">{L('Only see the app', 'बस ऐप देखना है', 'بس ایپ دیکھنی ہے')}</button>
      </div>
    </form>
  );
}
