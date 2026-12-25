import React, { Suspense, lazy, useEffect, useState } from 'react';
import { appVersion, isApp, isStore } from './lib/native';

const CustomerMobileApp = lazy(() => import('./apps/CustomerMobileApp'));
const CounterMobileApp = lazy(() => import('./apps/CounterMobileApp'));
const AdminApp = lazy(() => import('./apps/CounterMobileApp').then((m) => ({ default: () => <m.default admin /> })));
const Website = lazy(() => import('./apps/Website'));

const APP_MODE = import.meta.env.VITE_APP_MODE || 'both';

function screenNow() {
  const mode = new URLSearchParams(window.location.search).get('mode');
  const hash = window.location.hash;
  if (APP_MODE !== 'both') return APP_MODE;
  if (hash === '#counter-app' || hash === '#counter') return 'counter';
  if (hash === '#admin-app') return 'admin';
  if (hash === '#app') return 'customer';
  return mode === 'counter' || mode === 'customer' || mode === 'admin' ? mode : 'site';
}

export default function App() {
  const [screen, setScreen] = useState(screenNow);
  const [update, setUpdate] = useState(false);

  useEffect(() => {
    const go = () => setScreen(screenNow());
    window.addEventListener('hashchange', go);
    // version.json is written by every build. A different build id means a newer app is live.
    const check = () => fetch(`./version.json?t=${Date.now()}`, { cache: 'no-store' }).then((r) => r.json()).then((v) => {
      if (isApp() && !isStore() && v.apk?.[screenNow()] > appVersion()) setUpdate('apk');
      else setUpdate(v.build && v.build !== __BUILD__ ? 'web' : false);
    }).catch(() => {});
    check();
    const wake = () => document.visibilityState === 'visible' && check();
    document.addEventListener('visibilitychange', wake);
    const t = setInterval(check, 120000);
    return () => { window.removeEventListener('hashchange', go); document.removeEventListener('visibilitychange', wake); clearInterval(t); };
  }, []);

  const T = (l) => l[screen === 'customer' ? Math.max(0, ['en', 'hi', 'ur', 'mr'].indexOf(document.documentElement.lang)) : 0];
  const Screen = { customer: CustomerMobileApp, counter: CounterMobileApp, admin: AdminApp, site: Website }[screen];
  return (
    <Oops>
      {update && (
        <div role="status" className="safe-t fixed inset-x-0 top-0 z-[41] bg-violet text-white">
          <div className="flex h-[58px] items-center justify-between gap-3 px-4 py-2">
            <span className="text-[15px] font-medium leading-tight">{T(update === 'apk' ? ['New app version is out', 'ऐप का नया वर्ज़न आया है', 'ایپ کا نیا ورژن آیا ہے', 'अ‍ॅपचे नवीन व्हर्जन आले आहे'] : ['App update available', 'ऐप का अपडेट आया है', 'ایپ کا اپ ڈیٹ آیا ہے', 'अ‍ॅपचे अपडेट आले आहे'])}</span>
            <button type="button" className="btn min-h-[42px] bg-white px-4 text-[15px] text-letter" onClick={() => {
              if (update === 'apk') window.location.assign(`./app/${{ counter: 'NajamCounter', admin: 'NajamAdmin' }[screen] || 'NajamPrint'}.apk`);
              else window.location.reload();
            }}>{T(update === 'apk' ? ['Download', 'डाउनलोड करें', 'ڈاؤن لوڈ کریں', 'डाउनलोड करा'] : ['Update', 'अपडेट करें', 'اپ ڈیٹ کریں', 'अपडेट करा'])}</button>
          </div>
        </div>
      )}
      {/* The update bar counts as part of the phone's own top bar, so every screen starts right below it. */}
      <div style={{ '--sat': 'var(--safe-area-inset-top, env(safe-area-inset-top, 0px))' }}>
        <div style={update ? { '--safe-area-inset-top': 'calc(var(--sat) + 58px)' } : undefined}>
          <Suspense fallback={<div className="min-h-[100dvh] bg-page" />}><Screen /></Suspense>
        </div>
      </div>
    </Oops>
  );
}

// If a bad update ever breaks a screen, people get a way forward instead of a blank page.
class Oops extends React.Component {
  state = { broken: false };
  static getDerivedStateFromError() { return { broken: true }; }
  render() {
    if (!this.state.broken) return this.props.children;
    return (
      <div className="mx-auto max-w-md p-6 pt-16">
        <h1 className="text-3xl">This screen did not open</h1>
        <p className="my-4">Reload it once. If it still does not open, send your file on WhatsApp.</p>
        <button type="button" className="btn-main mr-3" onClick={() => window.location.reload()}>Reload</button>
        <a className="btn-line" href="https://wa.me/919307574957">WhatsApp</a>
      </div>
    );
  }
}
