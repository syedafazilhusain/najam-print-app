import React, { useEffect, useState } from 'react';
import { MapPin, MessageCircle, Phone } from 'lucide-react';
import { CSC_SERVICES, SHOP, buildWhatsAppUrl } from '../data/shopData';
import { mergeSettings, rateRows, shopIsOpen, withSale } from '../lib/shop';
import { fetchOffers, fetchSettings } from '../lib/supabase';
import InstallApp from '../components/InstallApp';
import { TopBar, lookOf } from '../ui';
import { formatINR } from '../utils/pdfUtils';

const APP = './?mode=customer#app';

export default function Website() {
  const [saved, setSettings] = useState(() => mergeSettings(null));
  useEffect(() => { fetchSettings('customer').then((s) => s && setSettings(mergeSettings(s))).catch(() => {}); }, []);
  const [offers, setOffers] = useState([]);
  useEffect(() => { fetchOffers('customer').then(setOffers).catch(() => {}); }, []);
  const settings = withSale(saved, offers);
  const offer = settings.sale || offers[0];
  const extras = settings.addOns.filter((a) => a.id !== 'none' && a.active !== false);
  const open = shopIsOpen(settings);
  const row = 'num flex items-baseline justify-between gap-4 border-b border-line py-3';
  return (
    <div className="bg-page">
      <header className="sticky top-0 z-30 bg-page"><div className="mx-auto max-w-6xl"><TopBar over="Jameel Colony, Amravati" name="Najam Cyber Cafe & Xerox">
        <nav className="hidden gap-7 pr-1 font-medium md:flex"><a href="#rates">Rates</a><a href="#services">Services</a><a href="#visit">Visit</a></nav>
      </TopBar></div></header>

      <section className="px-4 md:px-5">
        <div className="relative mx-auto max-w-6xl overflow-hidden rounded-[40px] bg-board px-6 pt-9 text-letter md:min-h-[520px] md:px-14 md:pb-12 md:pt-20">
          <h1 className="relative z-10 max-w-[8.5em] text-[42px] leading-[1.05] md:text-[64px]">Send it. We print it.</h1>
          <p className="relative z-10 mt-4 max-w-[34ch] text-[17px] md:text-[19px]">Upload a PDF, Word file or photo from your phone, see the price, and collect it with a code at our counter.</p>
          <div className="relative z-10 mt-7 flex flex-wrap gap-3">
            <a href={APP} className="btn min-h-[58px] bg-letter px-8 text-[17px] text-white">Send a file</a>
            <a href={buildWhatsAppUrl(SHOP.phones[0].raw, 'Hello, I want a print.')} target="_blank" rel="noopener noreferrer" className="btn min-h-[58px] bg-white/60 text-[17px]"><MessageCircle size={20} />WhatsApp</a>
          </div>
          <div className="relative z-10 mt-3 max-w-[320px]"><InstallApp className="btn min-h-[58px] w-full bg-brand text-[17px] text-white" note="text-letter" /></div>
          <p className="relative z-10 mt-5 text-[15px] font-medium">{open ? 'Open now, till 11:30 PM.' : 'Closed now. Opens at 10:00 AM.'}</p>
          {settings.delivery.on && <p className="num relative z-10 mt-2 text-[15px] font-medium">Home delivery in Amravati from ₹{formatINR(settings.delivery.stepRate)}{settings.delivery.freeAbove > 0 && `, free from ₹${formatINR(settings.delivery.freeAbove)}`}.</p>}
          {offer && <p className="relative z-10 mt-3 max-w-[34ch] rounded-[20px] bg-mango px-4 py-2 text-[15px]" dir="auto"><b className="font-semibold">{offer.title}</b>{offer.bwRate != null && <><br /><span className="num font-semibold">A4 black &amp; white ₹{formatINR(offer.bwRate)} per page</span></>}{offer.body && <><br />{offer.body}</>}</p>}
          {settings.announcement && <p className="relative z-10 mt-3 inline-block rounded-full bg-mango px-4 py-1.5 text-[15px] font-semibold">{settings.announcement}</p>}
          <img src="./art/printer.webp" alt="" className="relative ml-auto mt-2 w-[300px] md:absolute md:-bottom-4 md:right-6 md:mt-0 md:w-[500px]" />
        </div>
      </section>

      <section id="rates" className="scroll-mt-20">
        <div className="mx-auto max-w-6xl px-4 py-16 md:px-5 md:py-24">
          <h2 className="text-[34px] md:text-[44px]">Rates</h2>
          <div className="mt-7 grid grid-cols-2 gap-3 md:grid-cols-3 md:gap-5">
            {rateRows(settings).map((r) => {
              const [bg, art] = lookOf(r.preset.paperSize, r.preset.colorMode);
              return (
                <a key={r.key} href={APP} className={`relative h-[208px] overflow-hidden rounded-[28px] p-4 text-letter md:h-[260px] md:rounded-[34px] md:p-6 ${bg}`}>
                  <span className="block max-w-[9em] text-[17px] font-semibold leading-tight md:text-[21px]">{r.name}</span>
                  <span className="num mt-2 inline-block rounded-full bg-white/60 px-3 py-1 text-[14px] font-medium md:text-[16px]">{r.was != null && <s className="mr-1 opacity-60">₹{formatINR(r.was)}</s>}<b className="font-semibold">₹{formatINR(r.rate)}</b> {r.unit}</span>
                  {r.rate2 != null && <span className="num ml-1 mt-1 inline-block rounded-full bg-white/60 px-3 py-1 text-[14px] font-medium md:text-[16px]"><b className="font-semibold">₹{formatINR(r.rate2)}</b> {r.unit2}</span>}
                  {r.hint && <span className="mt-1.5 block text-[14px] leading-tight">{r.hint}</span>}
                  <img src={`./art/${art}.webp`} alt="" loading="lazy" className="absolute -bottom-3 -right-2 w-[122px] md:w-[178px]" />
                </a>
              );
            })}
            {!settings.sale && <div className="flex h-[208px] flex-col justify-between rounded-[28px] bg-letter p-4 text-white md:h-[260px] md:rounded-[34px] md:p-6">
              <span className="text-[16px] leading-tight md:text-[20px]">{settings.bulkThreshold}+ pages of A4 black &amp; white</span>
              <span className="num"><b className="text-[34px] font-semibold leading-none text-c1 md:text-[48px]">₹{formatINR(settings.bulkRate)}</b> <span className="text-[14px]">per page</span></span>
            </div>}
          </div>
          <div className="num mt-8 grid gap-x-14 md:grid-cols-2">
            {[['Xerox at the counter', 1, 'page'], ['Scanning', 10, 'page'], ...extras.map((a) => [a.label, a.price, a.per])].map(([n, v, u]) => <p key={n} className={row}><span>{n}</span><span className="shrink-0"><b className="text-[21px] font-semibold">₹{formatINR(v)}</b> <span className="text-soft">per {u}</span></span></p>)}
          </div>
          <p className="mt-4 text-soft">Bulk work rates are negotiable. Rates can change.</p>
        </div>
      </section>

      <section id="services" className="scroll-mt-20">
        <div className="mx-auto max-w-6xl px-5 py-16 md:py-20">
          <h2 className="text-[34px] md:text-[44px]">Forms and government services</h2>
          <p className="mt-3 max-w-[60ch] text-lg text-soft">We are a CSC centre. Open a service to see what to bring. Government fees and documents are extra.</p>
          <div className="mt-7 grid items-start gap-x-16 md:grid-cols-2">
            {CSC_SERVICES.map((s) => (
              <details key={s.id} className="group border-b border-line">
                <summary className="flex min-h-[60px] cursor-pointer list-none items-center justify-between gap-3 text-lg font-semibold [&::-webkit-details-marker]:hidden">{s.title}<span aria-hidden="true" className="text-2xl font-normal text-soft transition group-open:rotate-45">+</span></summary>
                <div className="pb-5"><p className="max-w-[56ch]">{s.shortDesc}</p><p className="mt-3 font-semibold">Bring</p><ul className="mt-1 list-disc space-y-1 pl-5 text-soft">{s.docs.map((d) => <li key={d}>{d}</li>)}</ul></div>
              </details>
            ))}
          </div>
        </div>
      </section>

      <section id="visit" className="mx-4 mb-4 scroll-mt-20 rounded-[40px] bg-letter text-white md:mx-5">
        <div className="mx-auto grid max-w-6xl gap-10 px-5 py-16 md:grid-cols-2 md:py-20">
          <div>
            <h2 className="text-[34px] md:text-[44px]">Visit</h2>
            <p className="mt-5 max-w-[34ch] text-xl">{SHOP.addressFull}</p>
            <p className="mt-3 text-xl">Every day, 10:00 AM to 11:30 PM</p>
            <div className="mt-6 flex flex-wrap gap-3">
              <a className="btn-mango" href={SHOP.mapsShareUrl} target="_blank" rel="noopener noreferrer"><MapPin size={18} />Directions</a>
              {SHOP.phones.map((p) => <a key={p.raw} className="btn num border border-white/40" href={`tel:${p.tel}`}><Phone size={17} />{p.display}</a>)}
            </div>
            <p className="mt-10 text-white/75"><a className="underline underline-offset-4" href="./?mode=counter#counter-app">Shop owner login</a></p>
          </div>
          <div className="space-y-4">
            <img src="./images/shopfront.webp" alt="Najam Cyber Cafe counter at night" loading="lazy" className="aspect-[4/3] w-full rounded-[28px] object-cover object-top" />
            <iframe title="Map to Najam Cyber Cafe" src={SHOP.mapsEmbedUrl} loading="lazy" className="h-56 w-full rounded-[28px] border-0" />
          </div>
        </div>
      </section>
    </div>
  );
}
