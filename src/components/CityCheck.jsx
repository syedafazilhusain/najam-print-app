import React, { useEffect, useRef, useState } from 'react';
import { Check, Loader2, LocateFixed, MapPin, Phone, Search } from 'lucide-react';
import { findPhone, interestSent, isNear, loadSpot, sendInterest } from '../lib/area';
import { isApp } from '../lib/native';
import { SHOP } from '../data/shopData';
import { parseSpot, placeAt, searchIndia } from '../lib/places';
import { Labelled } from '../ui';
import { LANGS } from './LangPicker';
import { Moving } from './ClosedScreen';
import { loadMe } from './Login';

const STATE = { pending: ['Sent to the shop', 'दुकान को भेज दिया', 'دکان کو بھیج دیا'], accepted: ['Approved. Printing soon', 'मंज़ूर हुआ। जल्दी प्रिंट होगा', 'منظور ہوا۔ جلدی پرنٹ ہوگا'], printed: ['Ready', 'तैयार है', 'تیار ہے'], out: ['On the way', 'रास्ते में है', 'راستے میں ہے'] };

// What Kagzu says while he looks for the person.
const SAY = {
  wait: [['Bolo bhai, kidhar ho?', 'बोलो भाई, किधर हो?', 'بولو بھائی، کدھر ہو؟'], ['Main lens leke ready hu!', 'मैं लेंस लेके रेडी हूँ!', 'میں لینس لے کے ریڈی ہوں!'], ['Ek tap, aur main dhoondh lunga!', 'एक टैप, और मैं ढूँढ लूँगा!', 'ایک ٹیپ، اور میں ڈھونڈ لوں گا!']],
  look: [['Dhoondh raha hu...', 'ढूँढ रहा हूँ...', 'ڈھونڈ رہا ہوں...'], ['Ped ke peeche to nahi ho?', 'पेड़ के पीछे तो नहीं हो?', 'پیڑ کے پیچھے تو نہیں ہو؟'], ['Is gali me dekhta hu...', 'इस गली में देखता हूँ...', 'اس گلی میں دیکھتا ہوں...'], ['Chai ki tapri pe ho kya?', 'चाय की टपरी पे हो क्या?', 'چائے کی ٹپری پہ ہو کیا؟']],
  lost: [['Arre, kahan chhup gaye?', 'अरे, कहाँ छुप गए?', 'ارے، کہاں چھپ گئے؟']],
  found: [['Mil gaye! Aa jao!', 'मिल गए! आ जाओ!', 'مل گئے! آ جاؤ!']],
};
function Scene({ L, mood, children }) {
  const [i, setI] = useState(0);
  useEffect(() => { setI(0); const t = setInterval(() => setI((n) => n + 1), mood === 'look' ? 2400 : 4200); return () => clearInterval(t); }, [mood]);
  useEffect(() => { new Image().src = './art/found.webp'; }, []); // ready for the moment it is needed
  const line = L(...SAY[mood][i % SAY[mood].length]);
  return (
    <div className="relative flex min-h-[330px] flex-1 flex-col overflow-hidden rounded-[34px] bg-brand pt-[68px]">
      {children}
      <div aria-hidden="true" className="sky"><i /><i /><i /></div>
      <div aria-hidden="true" className={`radar ${mood === 'look' ? 'radar-on' : ''}`}><i /><i /><i /></div>
      <div className="relative flex min-h-0 flex-1 flex-col items-center justify-center pb-3">
        <p key={line} dir="auto" className="pop relative max-w-[88%] rounded-[22px] bg-white px-5 py-2.5 text-center text-[18px] font-semibold leading-snug text-letter after:absolute after:left-1/2 after:top-full after:-ml-2.5 after:-mt-px after:border-x-[10px] after:border-t-[12px] after:border-x-transparent after:border-t-white [[lang=ur]_&]:leading-[1.9]">{line}</p>
        <Moving key={mood === 'found' ? 'f' : 's'} name={mood === 'found' ? 'found' : 'seek'} width="680" height="540" className="mt-3 h-auto w-[min(104%,440px)] max-w-none" />
      </div>
    </div>
  );
}

/* The app stays shut until the phone's location is known. Outside Amravati there is only the survey. */
export default function CityCheck({ L, lang, setLang, active, onIn }) {
  const [step, setStep] = useState(() => { const p = loadSpot(); return p && !isNear(p) ? (interestSent() ? 'thanks' : 'survey') : 'ask'; });
  const [finding, setFinding] = useState(false);
  const [error, setError] = useState('');
  const [found, setFound] = useState(false);
  const box = useRef(null);
  useEffect(() => { box.current?.scrollTo(0, 0); box.current?.focus(); }, [step]);

  const settings = () => (isApp()
    ? L('Open your phone Settings, Apps, Najam Print, Permissions, Location and choose Allow. Then tap the button again.', 'फ़ोन की Settings, Apps, Najam Print, Permissions, Location में जाकर Allow चुनें। फिर बटन दोबारा दबाएँ।', 'فون کی Settings، Apps، Najam Print، Permissions، Location میں جا کر Allow چنیں۔ پھر بٹن دوبارہ دبائیں۔')
    : L('Allow location for this site in your browser settings, then tap the button again.', 'ब्राउज़र की सेटिंग में इस साइट के लिए लोकेशन Allow करें, फिर बटन दोबारा दबाएँ।', 'براؤزر کی سیٹنگ میں اس سائٹ کے لیے لوکیشن Allow کریں، پھر بٹن دوبارہ دبائیں۔'));
  const find = async () => {
    if (finding) return;
    setFinding(true); setError('');
    try {
      const p = await findPhone();
      if (isNear(p)) { setFound(true); setTimeout(onIn, 1500); return; } // Kagzu gets his moment first
      if (step === 'ask') setStep(interestSent() ? 'thanks' : 'survey');
      else setError(L('You are still outside Amravati.', 'आप अभी भी अमरावती से बाहर हैं।', 'آپ ابھی بھی امراوتی سے باہر ہیں۔'));
    } catch (e) {
      setError(e.message === 'denied' ? settings()
        : e.message === 'rough' ? L('Your exact place is not clear. Turn on GPS and precise location, then try again.', 'आपकी सही जगह पता नहीं चल रही। GPS और precise location चालू करके फिर कोशिश करें।', 'آپ کی صحیح جگہ معلوم نہیں ہو رہی۔ GPS اور precise location چالو کر کے پھر کوشش کریں۔')
          : L('Your location was not found. Turn on location (GPS) on your phone and try again.', 'लोकेशन नहीं मिली। फ़ोन की लोकेशन (GPS) चालू करके फिर कोशिश करें।', 'لوکیشن نہیں ملی۔ فون کی لوکیشن (GPS) چالو کر کے پھر کوشش کریں۔'));
    }
    setFinding(false);
  };
  // Someone who came back to Amravati gets in without pressing anything.
  useEffect(() => { let on = true; if (step !== 'ask') findPhone().then((p) => on && isNear(p) && onIn()).catch(() => {}); return () => { on = false; }; }, []);
  const Again = <button type="button" onClick={find} disabled={finding} className="btn w-full text-ink">{finding ? <Loader2 size={18} className="animate-spin" /> : <LocateFixed size={18} />}{L('Check my location again', 'मेरी लोकेशन फिर से देखें', 'میری لوکیشن پھر سے دیکھیں')}</button>;
  const Langs = (
    <div role="radiogroup" aria-label={L('Language', 'भाषा')} dir="ltr" className="absolute inset-x-3 top-3 z-10 flex justify-center gap-1.5">
      {LANGS.map((l) => <button key={l.id} type="button" role="radio" lang={l.id} aria-checked={lang === l.id} onClick={() => setLang(l.id)} className={`min-h-[44px] rounded-full px-4 text-[15px] font-semibold ${lang === l.id ? 'bg-sun text-letter' : 'bg-white/15 text-white'}`}>{l.label}</button>)}
    </div>
  );
  const Problem = error && <p role="alert" className="mt-3 rounded-[20px] bg-c1 px-4 py-3 text-[15px] font-medium text-letter">{error}</p>;

  return (
    <div ref={box} tabIndex={-1} role="dialog" aria-modal="true" aria-label={L('Your location', 'आपकी लोकेशन', 'آپ کی لوکیشن')} className="safe-t fixed inset-0 z-50 overflow-y-auto bg-page outline-none">
      <div className="mx-auto flex min-h-full max-w-lg flex-col p-4">
        {step === 'ask' ? <Scene L={L} mood={found ? 'found' : finding ? 'look' : error ? 'lost' : 'wait'}>{Langs}</Scene> : (
          <div className={`relative flex shrink-0 items-end justify-center rounded-[34px] bg-brand pb-2 ${step === 'survey' ? 'h-[186px]' : 'h-[236px]'}`}>
            {Langs}
            <img src={`./art/${step === 'thanks' ? 'printu-jump' : 'printu-hi'}.webp`} alt="" className={step === 'survey' ? 'h-[122px]' : 'printu h-[166px]'} />
          </div>
        )}

        {active.length > 0 && (
          <section className="mt-4 rounded-[24px] bg-c4 p-4 text-letter">
            <h2 className="text-[17px]">{L('Your order', 'आपका ऑर्डर', 'آپ کا آرڈر')}</h2>
            {active.map((o) => <p key={o.id} className="mt-1 flex justify-between gap-3"><b className="num font-semibold" dir="ltr">{o.code}</b><span className="text-[15px]">{L(...STATE[o.status])}</span></p>)}
            <a href={`tel:${SHOP.phones[0].tel}`} className="mt-1 flex min-h-[44px] items-center gap-2 font-semibold underline underline-offset-4"><Phone size={17} />{L('Call shop', 'कॉल करें')}</a>
          </section>
        )}

        {step === 'ask' && (
          <>
            <h1 className="mt-4 text-[26px]">{L('First, set your location', 'पहले अपनी लोकेशन सेट करें', 'پہلے اپنی لوکیشن سیٹ کریں')}</h1>
            <p className="mt-1.5 text-soft">{L('The app works only in Amravati. It opens as soon as we see that you are here.', 'ऐप सिर्फ़ अमरावती में चलती है। आप यहीं हैं, यह दिखते ही खुल जाएगी।', 'ایپ صرف امراوتی میں چلتی ہے۔ آپ یہیں ہیں، یہ دکھتے ہی کھل جائے گی۔')}</p>
            {Problem}
            <div className="safe-b space-y-2 pt-3">
              <p className="text-[14px] text-soft">{L('The shop sees only whether you are in Amravati, not your exact place.', 'दुकान को सिर्फ़ यह दिखता है कि आप अमरावती में हैं या नहीं, आपकी सही जगह नहीं।', 'دکان کو صرف یہ دکھتا ہے کہ آپ امراوتی میں ہیں یا نہیں، آپ کی صحیح جگہ نہیں۔')} <a href="./privacy.html" className="underline underline-offset-4">{L('Privacy', 'प्राइवेसी')}</a></p>
              <button type="button" onClick={find} disabled={finding || found} className="btn-main min-h-[62px] w-full text-[18px]">{found ? <Check size={21} /> : finding ? <Loader2 size={21} className="animate-spin" /> : <LocateFixed size={21} />}{found ? L('Found you', 'मिल गए', 'مل گئے') : finding ? L('Finding you', 'लोकेशन देख रहे हैं', 'لوکیشن دیکھ رہے ہیں') : L('Use my current location', 'मेरी अभी की लोकेशन लें', 'میری ابھی کی لوکیشن لیں')}</button>
            </div>
          </>
        )}

        {step === 'survey' && <Survey L={L} start={loadSpot()} onSent={() => { setError(''); setStep('thanks'); }}>{Problem}{Again}</Survey>}

        {step === 'thanks' && (
          <>
            <h1 className="mt-5 text-[26px]">{L('Thank you! Your answer has reached us.', 'शुक्रिया! आपका जवाब हम तक पहुँच गया।', 'شکریہ! آپ کا جواب ہم تک پہنچ گیا۔')}</h1>
            <p className="mt-2 text-soft">{L('We will open first in the city that sends the most answers. Share the app with your friends there. It will open here once we reach your city.', 'जिस शहर से सबसे ज़्यादा जवाब आएँगे, हम पहले वहीं आएँगे। अपने शहर के दोस्तों को भी ऐप भेजें। हम वहाँ पहुँचेंगे, तब ऐप खुल जाएगी।', 'جس شہر سے سب سے زیادہ جواب آئیں گے، ہم پہلے وہیں آئیں گے۔ اپنے شہر کے دوستوں کو بھی ایپ بھیجیں۔ ہم وہاں پہنچیں گے، تب ایپ کھل جائے گی۔')}</p>
            <div className="safe-b mt-auto space-y-1 pt-6">
              {Problem}
              {Again}
              <button type="button" onClick={() => setStep('survey')} className="btn w-full text-soft">{L('Change my answer', 'जवाब बदलें', 'جواب بدلیں')}</button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}

function Survey({ L, start, onSent, children }) {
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
    try { const p = await findPhone(); if (alive.current) await at(p); } catch { if (alive.current) { setBusy(''); setNote(L('Your location was not found. Search for your area instead.', 'लोकेशन नहीं मिली। अपना इलाका खोजकर डालें।', 'لوکیشن نہیں ملی۔ اپنا علاقہ تلاش کر کے ڈالیں۔')); } }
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
        {children}
      </div>
    </form>
  );
}
