import React, { useEffect, useRef, useState } from 'react';
import { Download, MapPin, MessageCircle, Phone, Play } from 'lucide-react';
import { SHOP } from '../data/shopData';
import { Steps, android, chrome, iPhone, inside } from '../components/InstallApp';
import { mergeSettings, saleAt } from '../lib/shop';
import { hoursLines, openLine, opensLine, shopState } from '../lib/hours';
import { fetchOffers, fetchSettings } from '../lib/supabase';
import { Modal } from '../ui';
import { formatINR } from '../utils/pdfUtils';

const APK = './app/NajamPrint.apk';
const text = encodeURIComponent('Hello, I want a print.');
const web = `https://wa.me/${SHOP.phones[0].raw}?text=${text}`;
// On Android this opens WhatsApp itself, and the web page only when WhatsApp is not installed.
const whatsapp = android ? `intent://send?phone=${SHOP.phones[0].raw}&text=${text}#Intent;scheme=whatsapp;S.browser_fallback_url=${encodeURIComponent(web)};end` : web;

/* The website is there to get the app onto the phone. Rates and services are inside the app. */
export default function Website() {
  const [settings, setSettings] = useState(() => mergeSettings(null));
  const [offers, setOffers] = useState([]);
  const [help, setHelp] = useState('');
  const [done, setDone] = useState(false);
  const [playing, setPlaying] = useState(false);
  const film = useRef(null);
  useEffect(() => {
    fetchSettings('customer').then((s) => s && setSettings(mergeSettings(s))).catch(() => {});
    fetchOffers('customer').then(setOffers).catch(() => {});
    const ok = () => { window.__najamInstall = null; setDone(true); };
    window.addEventListener('appinstalled', ok);
    return () => window.removeEventListener('appinstalled', ok);
  }, []);
  const sale = saleAt(offers);
  const en = (t) => t;
  const st = shopState(settings);

  // Chrome's own install box when it is offered, otherwise the steps and the APK.
  const getAndroid = () => {
    const ask = window.__najamInstall;
    if (!ask || !android) { setHelp('android'); return; }
    window.__najamInstall = null; // Chrome allows one question for each event
    ask.prompt();
  };
  const big = 'btn min-h-[60px] w-full text-[17px]';
  const androidButton = android && inside
    ? <a key="a" href={chrome} className={`${big} bg-sun text-letter`}><Download size={20} />Open in Chrome to install</a>
    : <button key="a" type="button" onClick={getAndroid} className={`${big} ${iPhone ? 'bg-white text-letter' : 'bg-sun text-letter'}`}><Download size={20} />Download for Android</button>;
  const iosButton = <button key="i" type="button" onClick={() => setHelp('ios')} className={`${big} ${iPhone ? 'bg-sun text-letter' : 'bg-white text-letter'}`}><Download size={20} />Download for iPhone</button>;

  return (
    <div className="min-h-[100dvh] bg-page">
      <section className="safe-t relative overflow-hidden rounded-b-[36px] bg-brand text-white">
        <div className="relative mx-auto grid max-w-5xl px-5 pb-8 pt-5 md:min-h-[600px] md:grid-cols-[1.1fr_.9fr] md:items-center md:gap-10 md:px-8 md:pb-14">
          <div>
            <p className="flex items-center gap-3 text-[18px] font-semibold"><img src="./icons/customer-192.png" alt="" className="h-11 w-11 rounded-[13px] ring-1 ring-white/25" />Najam Print</p>
            <div className="mt-6 flex items-center justify-between md:mt-10">
              <h1 className="relative z-10 whitespace-nowrap text-[clamp(31px,10vw,42px)] leading-[1.06] md:text-[68px]">Send it.<br />We print it.</h1>
              <img src="./art/printu-hi.webp" alt="" className="-ms-2 -me-3 w-[clamp(112px,37vw,150px)] shrink-0 md:hidden" />
            </div>
            <p className="mt-3 max-w-[36ch] text-[17px] text-white/90 md:mt-5 md:text-[20px]">Send a PDF, Word file or photo from your phone, see the price first, and collect your print with a code. No waiting in line.</p>
            {done ? <p role="status" className="mt-6 rounded-[22px] bg-sun px-5 py-4 text-[17px] font-semibold text-letter">Installed. Open Najam Print from your phone screen.</p>
              : <div className="mt-6 grid max-w-[440px] gap-3">{iPhone ? [iosButton, androidButton] : [androidButton, iosButton]}</div>}
            <a href={whatsapp} {...(android || iPhone ? {} : { target: '_blank', rel: 'noopener noreferrer' })} className={`${big} mt-3 max-w-[440px] border border-white/50 text-white`}><MessageCircle size={20} />Send on WhatsApp</a>
            {sale && <p className="num mt-5 text-[17px] font-semibold text-sun">A4 black &amp; white print is ₹{formatINR(sale.bwRate)} right now.</p>}
          </div>
          <img src="./art/printu-hi.webp" alt="" className="mx-auto hidden w-[340px] md:block" />
        </div>
      </section>

      <section className="mx-auto max-w-5xl px-5 py-12 md:px-8 md:py-16">
        <h2 className="text-[28px] md:text-[36px]">How to use the app</h2>
        <div className="mt-5 grid items-center gap-6 md:grid-cols-[340px_1fr] md:gap-14">
          <div className="relative mx-auto w-full max-w-[340px]">
            <video ref={film} src="./guide.mp4" poster="./art/guide.webp" controls={playing} playsInline preload="none" onPlay={() => setPlaying(true)} aria-label="How to download and use Najam Print" className="aspect-[9/16] w-full rounded-[28px] bg-brand object-cover" />
            {!playing && <button type="button" onClick={() => { setPlaying(true); film.current.play().catch(() => {}); }} className="absolute inset-0 flex items-end justify-center rounded-[28px] pb-7"><span className="btn min-h-[60px] bg-sun px-7 text-[17px] text-letter"><Play size={22} fill="currentColor" />Watch the video</span></button>}
          </div>
          <ol className="grid gap-3">
            {[['Choose your file', 'PDF, photo, Word, Excel or PowerPoint.', 'bg-c1'], ['See the price', 'Pick paper, colour and copies. The price shows at once.', 'bg-c4'], ['Get your print', `Show your code at the counter${settings.delivery.on ? ', or ask for home delivery in Amravati' : ''}.`, 'bg-c5']].map(([t, d, bg], i) => (
              <li key={t} className={`flex gap-4 rounded-[26px] p-5 text-letter ${bg}`}><span className="num grid h-10 w-10 shrink-0 place-items-center rounded-full bg-letter font-semibold text-white">{i + 1}</span><span><b className="block text-[18px] font-semibold">{t}</b><span className="mt-0.5 block text-[16px]">{d}</span></span></li>
            ))}
          </ol>
        </div>
      </section>

      <footer className="mx-auto max-w-5xl border-t border-line px-5 pb-12 pt-7 md:px-8">
        <p className="text-[18px] font-semibold">Najam Cyber Cafe &amp; Xerox</p>
        <p className="mt-1 max-w-[44ch] text-soft">{SHOP.addressFull}</p>
        <p className="num mt-3 font-semibold">{st.open ? openLine(en, st) : `Closed now. ${opensLine(en, st)}`}</p>
        {hoursLines(en, settings.hours).map((t) => <p key={t} className="num mt-1 text-soft">{t}</p>)}
        <div className="mt-4 flex flex-wrap gap-3">
          <a className="btn-line num" href={`tel:${SHOP.phones[0].tel}`}><Phone size={17} />{SHOP.phones[0].display}</a>
          <a className="btn-line" href={SHOP.mapsShareUrl} target="_blank" rel="noopener noreferrer"><MapPin size={18} />Directions</a>
        </div>
        <p className="mt-5 flex gap-6 text-[15px]"><a className="flex min-h-[44px] items-center underline underline-offset-4" href="./privacy.html">Privacy</a><a className="flex min-h-[44px] items-center underline underline-offset-4" href="./terms.html">Terms</a></p>
      </footer>

      {help && (
        <Modal title={help === 'ios' ? 'Get it on iPhone' : 'Get it on Android'} onClose={() => setHelp('')}>
          <Steps ios={help === 'ios'} />
          {help === 'android' && <a href={APK} download className="btn-line mb-3 w-full"><Download size={19} />Download the APK instead</a>}
          {!android && !iPhone && <div className="pb-4 text-center"><img src="./art/qr.svg" alt="QR code for najamprint.github.io" className="mx-auto h-[180px] w-[180px] rounded-2xl bg-white p-3" /><p className="mt-2 text-soft">Scan this with your phone.</p></div>}
        </Modal>
      )}
    </div>
  );
}
