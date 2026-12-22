import React, { useEffect, useState } from 'react';
import { MotionConfig } from 'framer-motion';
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

export default function App() {
  const [hash, setHash] = useState(() => window.location.hash);
  const [quantities, setQuantities] = useState({ 'pdf-bw': 10 });

  useEffect(() => {
    const onHash = () => setHash(window.location.hash);
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);

  const handleQuickAdd = (id) => {
    setQuantities((prev) => ({
      ...prev,
      [id]: (prev[id] || 0) + (id === 'passport-photo' || id.startsWith('lam') ? 1 : 10),
    }));
    const el = document.getElementById('calculator');
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  // Dedicated standalone Customer APK (Najam Print) — ONLY printing service, Instamart/Zomato UI!
  if (APP_MODE === 'customer' || hash === '#app') {
    return (
      <MotionConfig reducedMotion="user">
        <CustomerMobileApp />
      </MotionConfig>
    );
  }

  // Dedicated standalone Owner Partner APK (Najam Counter) — Zomato/Swiggy Partner UI!
  if (APP_MODE === 'counter' || hash === '#counter-app') {
    return (
      <MotionConfig reducedMotion="user">
        <CounterMobileApp />
      </MotionConfig>
    );
  }

  // Full marketing & showcase website (CSC, Storefront, Google Maps, Rate Card, Calculator, Upload)
  return (
    <MotionConfig reducedMotion="user">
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
