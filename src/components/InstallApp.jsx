import React, { useEffect, useState } from 'react';
import { Download } from 'lucide-react';
import { isApp } from '../lib/native';
import { Modal } from '../ui';

const ua = navigator.userAgent;
const iPhone = /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1);
const android = /Android/.test(ua);
const inside = /Instagram|FBAN|FBAV|FB_IAB|; wv\)/.test(ua); // a page opened inside Instagram or Facebook cannot be installed
const chrome = `intent://${window.location.host}${window.location.pathname}#Intent;scheme=https;package=com.android.chrome;end`;

/* Chrome installs the website as an app: no APK, so no "unsafe app" warning. The APK stays as the second choice. */
export default function InstallApp({ L = (en) => en, className = 'btn-main w-full', note = 'text-soft' }) {
  const [ask, setAsk] = useState(window.__najamInstall || null);
  const [help, setHelp] = useState(false);
  const [done, setDone] = useState(false);
  useEffect(() => {
    const on = () => setAsk(window.__najamInstall);
    const ok = () => { window.__najamInstall = null; setAsk(null); setDone(true); };
    window.addEventListener('najam-install', on);
    window.addEventListener('appinstalled', ok);
    return () => { window.removeEventListener('najam-install', on); window.removeEventListener('appinstalled', ok); };
  }, []);
  if (isApp() || window.matchMedia('(display-mode: standalone)').matches || navigator.standalone) return null;
  if (!ask && !android && !iPhone && !done) return null;
  const go = async () => {
    if (!ask) { setHelp(true); return; }
    ask.prompt();
    await ask.userChoice?.catch(() => {});
    window.__najamInstall = null; // Chrome allows one question for each event
    setAsk(null);
  };
  return (
    <div>
      {done ? <p role="status" className="font-semibold">{L('Installed. Open Najam Print from your phone screen.', 'इंस्टॉल हो गया। फ़ोन की स्क्रीन से Najam Print खोलें।')}</p>
        : android && inside ? <a href={chrome} className={className}><Download size={20} />{L('Open in Chrome to install', 'इंस्टॉल के लिए Chrome में खोलें')}</a>
          : <button type="button" onClick={go} className={className}><Download size={20} />{L('Install app', 'ऐप इंस्टॉल करें')}</button>}
      {android && !done && (
        <p className={`mt-2 text-[14px] ${note}`}>{L('Want alerts even when the app is closed?', 'ऐप बंद होने पर भी सूचना चाहिए?')} <a href="./app/NajamPrint.apk" download className="font-semibold underline underline-offset-4">{L('Download the APK', 'APK डाउनलोड करें')}</a></p>
      )}
      {help && (
        <Modal title={L('Install app', 'ऐप इंस्टॉल करें')} onClose={() => setHelp(false)}>
          <ol className="list-decimal space-y-2 pb-3 ps-5 text-[17px]">
            {iPhone ? <>
              <li>{L('Open this page in Safari.', 'यह पेज Safari में खोलें।')}</li>
              <li>{L('Tap the Share button at the bottom.', 'नीचे Share बटन दबाएँ।')}</li>
              <li>{L('Choose "Add to Home Screen", then Add.', '"Add to Home Screen" चुनें, फिर Add दबाएँ।')}</li>
            </> : <>
              <li>{L('Open this page in Chrome.', 'यह पेज Chrome में खोलें।')}</li>
              <li>{L('Tap the three dots at the top.', 'ऊपर तीन डॉट दबाएँ।')}</li>
              <li>{L('Choose "Add to Home screen", then Install.', '"Add to Home screen" चुनें, फिर Install दबाएँ।')}</li>
            </>}
          </ol>
        </Modal>
      )}
    </div>
  );
}
