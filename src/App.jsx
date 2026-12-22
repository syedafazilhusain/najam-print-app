import React, { useState } from 'react';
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
import BrandLogo from './components/BrandLogo';

const APP_MODE = import.meta.env.VITE_APP_MODE || 'both'; // 'customer' | 'counter' | 'both'

export default function App() {
  const [quantities, setQuantities] = useState({ 'pdf-bw': 10 });

  const handleQuickAdd = (id) => {
    setQuantities((prev) => ({
      ...prev,
      [id]: (prev[id] || 0) + (id === 'passport-photo' || id.startsWith('lam') ? 1 : 10),
    }));
    const el = document.getElementById('calculator');
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  // Dedicated standalone Shop Owner Android App mode (Najam Counter APK)
  if (APP_MODE === 'counter') {
    return (
      <MotionConfig reducedMotion="user">
        <div className="bg-grain min-h-screen bg-navy-950 text-ivory-50">
          <header className="sticky top-0 z-50 border-b border-tealbrand-400/15 bg-navy-950/85 backdrop-blur-md">
            <div className="mx-auto max-w-7xl px-4 sm:px-6 py-3 flex items-center justify-between">
              <BrandLogo showWordmark />
              <span className="rounded-full border border-brandgreen-400/35 bg-brandgreen-500/15 px-3 py-1 font-mono text-[11px] font-semibold text-brandgreen-300">
                Shop Counter App
              </span>
            </div>
          </header>
          <main className="pb-12">
            <PrintOrderStudio standaloneMode="counter" />
          </main>
        </div>
      </MotionConfig>
    );
  }

  return (
    <MotionConfig reducedMotion="user">
      <div className="bg-grain min-h-screen bg-navy-950 text-ivory-50">
        <Navbar />
        <main>
          <Hero />
          <PrintOrderStudio
            standaloneMode={APP_MODE === 'customer' ? 'customer' : undefined}
          />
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
