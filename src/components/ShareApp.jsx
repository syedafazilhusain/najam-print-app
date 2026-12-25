import React, { useEffect, useRef, useState } from 'react';
import { Check, Copy, MessageCircle, Share2 } from 'lucide-react';
import { Modal, Segmented } from '../ui';
import { canShare, shareText } from '../lib/native';

const SITE = 'https://najamprint.github.io/';
// The customer link is always the website: it works on any phone and has the Android app on it.
const APPS = {
  customer: { name: 'Customer app', link: SITE },
  counter: { name: 'Shop app', link: `${SITE}app/NajamCounter.apk`, text: 'Najam Counter, the app for the shop. Download and install it, then log in with the shop email and password.', about: 'Only for the people of the shop. They need the shop email and password.' },
  admin: { name: 'Admin app', link: `${SITE}app/NajamAdmin.apk`, text: 'Najam Admin. Download and install it, then log in.', about: 'Only for your own phones. It needs the shop login and the 6-digit admin PIN.' },
};

async function copyText(text) {
  try { await navigator.clipboard.writeText(text); return true; } catch { /* older phones */ }
  const box = document.createElement('textarea');
  box.value = text;
  box.style.cssText = 'position:fixed;opacity:0';
  (document.querySelector('[role=dialog]') || document.body).append(box);
  box.select();
  const ok = document.execCommand('copy');
  box.remove();
  return ok;
}

/* apps: which ones can be shared from here. */
export default function ShareApp({ L = (en) => en, apps = ['customer'] }) {
  const [show, setShow] = useState(false); const [copied, setCopied] = useState(null); const [id, setId] = useState(apps[0]);
  const code = useRef(null); const shop = apps.length > 1; const app = APPS[id]; const link = app.link;
  const text = app.text || L('Send your PDF or photo to Najam Cyber Cafe from your phone, see the price and collect the print with a code.', 'अपने फ़ोन से नजम साइबर कैफ़े को PDF या फ़ोटो भेजें, रेट देखें और कोड दिखाकर प्रिंट ले जाएँ।');
  const copy = async () => { setCopied(await copyText(link)); setTimeout(() => setCopied(null), 2500); };
  useEffect(() => { if (show && id !== 'customer') import('qrcode').then((m) => (m.default || m).toCanvas(code.current, link, { width: 420, margin: 1, color: { dark: '#15132B', light: '#FFFFFF' } })).catch(() => {}); }, [show, id]);
  const title = shop ? 'Share the apps' : L('Share this app', 'यह ऐप शेयर करें');
  return (
    <>
      <button type="button" onClick={() => setShow(true)} className="panel flex w-full items-center gap-3.5 p-3.5 text-start">
        <span className="flex h-[52px] w-[52px] shrink-0 items-center justify-center rounded-full bg-c3 text-letter"><Share2 size={22} /></span>
        <span className="min-w-0 flex-1">
          <span className="block font-semibold">{title}</span>
          <span className="text-[14px] text-soft">{shop ? apps.map((a) => APPS[a].name).join(', ') : L('Send it to friends and family', 'दोस्तों और घरवालों को भेजें')}</span>
        </span>
      </button>
      {show && (
        <Modal title={title} onClose={() => setShow(false)}>
          {shop && <div className="mb-4"><Segmented label="Which app" value={id} onChange={(x) => { setId(x); setCopied(null); }} options={apps.map((a) => ({ id: a, label: APPS[a].name }))} /></div>}
          {id === 'customer' ? <img src="./art/qr.svg" alt={L('QR code that opens the app', 'ऐप खोलने वाला QR कोड')} className="mx-auto w-[210px] rounded-[24px] border border-line bg-white p-2" />
            : <canvas ref={code} role="img" aria-label={`QR code, ${app.name}`} className="mx-auto block !h-[210px] !w-[210px] rounded-[24px] border border-line bg-white p-2" />}
          <p className="mx-auto mt-3 max-w-[30ch] text-center text-soft">{app.about || L('Scan with any phone camera to open the app.', 'किसी भी फ़ोन के कैमरे से स्कैन करें, ऐप खुल जाएगा।')}</p>
          <div className="mt-5 space-y-2.5 pb-3">
            <a className="btn-main w-full" href={`https://wa.me/?text=${encodeURIComponent(`${text}\n${link}`)}`} target="_blank" rel="noopener noreferrer"><MessageCircle size={19} />{L('Send on WhatsApp', 'WhatsApp पर भेजें')}</a>
            <button type="button" className="btn-line w-full" onClick={copy}>{copied ? <Check size={19} /> : <Copy size={19} />}<span aria-live="polite">{copied === null ? L('Copy link', 'लिंक कॉपी करें') : copied ? L('Link copied', 'लिंक कॉपी हो गया') : L('Could not copy', 'कॉपी नहीं हुआ')}</span></button>
            {canShare() && <button type="button" className="btn-line w-full" onClick={() => shareText(text, link)}><Share2 size={19} />{L('More ways to share', 'और तरीके')}</button>}
          </div>
        </Modal>
      )}
    </>
  );
}
