import React, { useEffect, useState } from 'react';
import { MotionConfig } from 'framer-motion';
import { RefreshCw, Sparkles } from 'lucide-react';
import Navbar from './components/Navbar';
import Hero from './components/Hero';
import PrintOrderStudio from './components/PrintOrderStudio';
import PricingSection from './components/PricingSection';
import CostCalculator from './components/CostCalculator';
import CscServices from './components/CscServices';
import ShopShowcase from './components/ShopShowcase';
import LocationContact from './components/LocationContact';
import Footer from './components/Footer';
import FloatingActions from './components/FloatingActions';
import CustomerMobileApp from './apps/CustomerMobileApp';
import CounterMobileApp from './apps/CounterMobileApp';

const APP_MODE = import.meta.env.VITE_APP_MODE || 'both'; // 'customer' | 'counter' | 'both'
const CURRENT_APP_VERSION = '5.2.0';

function getInitialQueryMode() {
  try {
    return new URLSearchParams(window.location.search).get('mode');
  } catch {
    return null;
  }
}

export default function App() {
  const [hash, setHash] = useState(() => window.location.hash);
  const [queryMode] = useState(getInitialQueryMode);
  const [quantities, setQuantities] = useState({ 'pdf-bw': 10 });
  const [updateAvailable, setUpdateAvailable] = useState(null);

  useEffect(() => {
    const onHash = () => setHash(window.location.hash);
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);

  // Live version check — displays "Update Available · Update Now" banner whenever a new build ships!
  useEffect(() => {
    const checkVersion = async () => {
      try {
        const res = await fetch(`./version.json?t=${Date.now()}`, { cache: 'no-store' });
        if (!res.ok) return;
        const data = await res.json();
        if (data?.version && data.version !== CURRENT_APP_VERSION) {
          setUpdateAvailable(data);
        }
      } catch {
        // ignore offline
      }
    };
    checkVersion();
    const timer = setInterval(checkVersion, 5 * 60 * 1000);
    return () => clearInterval(timer);
  }, []);

  const handleApplyUpdate = async () => {
    try {
      if ('caches' in window) {
        const keys = await caches.keys();
        await Promise.all(keys.map((k) => caches.delete(k)));
      }
      if ('serviceWorker' in navigator) {
        const regs = await navigator.serviceWorker.getRegistrations();
        await Promise.all(regs.map((r) => r.update()));
      }
    } catch {
      // ignore
    }
    window.location.reload();
  };

  const updateBanner = updateAvailable && (
    <div className="fixed top-3 inset-x-0 z-[120] flex justify-center px-3 pointer-events-none">
      <div className="pointer-events-auto flex items-center gap-2.5 rounded-2xl bg-[#072B31] text-white border border-emerald-400/50 px-3.5 py-2.5 shadow-2xl max-w-md w-full">
        <Sparkles className="w-4 h-4 text-amber-300 shrink-0" />
        <div className="min-w-0 flex-1">
          <p className="text-xs font-extrabold leading-tight">
            App Update Available (v{updateAvailable.version})
          </p>
          <p className="text-[10px] text-white/75 truncate">
            {updateAvailable.notes || 'Tap update to load latest features'}
          </p>
        </div>
        <button
          type="button"
          onClick={handleApplyUpdate}
          className="shrink-0 inline-flex items-center gap-1 rounded-xl bg-emerald-400 text-[#052026] px-3 py-1.5 text-xs font-extrabold"
        >
          <RefreshCw className="w-3.5 h-3.5" />
          Update
        </button>
      </div>
    </div>
  );

  const handleQuickAdd = (id) => {
    setQuantities((prev) => ({
      ...prev,
      [id]: (prev[id] || 0) + (id === 'passport-photo' || id.startsWith('lam') ? 1 : 10),
    }));
    const el = document.getElementById('calculator');
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  // Dedicated standalone Customer APK (Najam Print) — ONLY printing service!
  if (APP_MODE === 'customer' || queryMode === 'customer' || hash === '#app') {
    return (
      <MotionConfig reducedMotion="user">
        {updateBanner}
        <CustomerMobileApp />
      </MotionConfig>
    );
  }

  // Dedicated standalone Owner Partner APK (Najam Counter)
  if (APP_MODE === 'counter' || queryMode === 'counter' || hash === '#counter-app') {
    return (
      <MotionConfig reducedMotion="user">
        {updateBanner}
        <CounterMobileApp />
      </MotionConfig>
    );
  }

  // Full marketing & showcase website
  return (
    <MotionConfig reducedMotion="user">
      {updateBanner}
      <div className="bg-grain min-h-screen bg-navy-950 text-ivory-50">
        <Navbar />
        <main>
          <Hero />
          <PrintOrderStudio />
          <PricingSection onQuickAdd={handleQuickAdd} />
          <CostCalculator quantities={quantities} setQuantities={setQuantities} />
          <CscServices />
          <ShopShowcase />
          <LocationContact />
        </main>
        <Footer />
        <FloatingActions />
      </div>
    </MotionConfig>
  );
}
