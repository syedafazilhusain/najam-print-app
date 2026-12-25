import React, { useState } from 'react';
import { ExternalLink, Search } from 'lucide-react';
import { CSC_SERVICES } from '../data/shopData';
import { formsOf } from '../lib/look';
import { Screen } from './shell';

/* Official websites that people come for: [name, what is done there, address]. */
const SITES = [
  ['Aadhaar', 'e-Aadhaar download, address change, PVC card', 'https://myaadhaar.uidai.gov.in', 'आधार'],
  ['PAN card (Protean)', 'New PAN, corrections, e-PAN', 'https://www.protean-tinpan.com', 'पैन'],
  ['PAN card (UTI)', 'New PAN, corrections', 'https://www.pan.utiitsl.com', 'पैन'],
  ['Income tax', 'Return, PAN and Aadhaar link', 'https://www.incometax.gov.in', 'इनकम टैक्स'],
  ['Voter ID', 'New voter card, name and address change, e-EPIC', 'https://voters.eci.gov.in', 'वोटर मतदान'],
  ['Aaple Sarkar', 'Income, domicile, caste and other certificates', 'https://aaplesarkar.mahaonline.gov.in', 'आय जाति रहिवासी दाखला'],
  ['MahaDBT', 'Scholarships and farmer schemes', 'https://mahadbt.maharashtra.gov.in', 'स्कॉलरशिप शिष्यवृत्ती'],
  ['Mahabhulekh', '7/12, 8A and property card', 'https://bhulekh.mahabhumi.gov.in', 'सातबारा'],
  ['Ration card', 'Ration card services of Maharashtra', 'https://rcms.mahafood.gov.in', 'राशन शिधा'],
  ['Passport Seva', 'New passport, renewal, appointment', 'https://www.passportindia.gov.in', 'पासपोर्ट'],
  ['Parivahan', 'Driving licence, vehicle papers', 'https://parivahan.gov.in', 'लाइसेंस गाड़ी'],
  ['DigiLocker', 'Marksheets, licence and other papers', 'https://www.digilocker.gov.in', 'डिजिलॉकर'],
  ['e-Shram', 'Workers card', 'https://eshram.gov.in', 'श्रमिक'],
  ['PM Kisan', 'Farmer payment, e-KYC, status', 'https://pmkisan.gov.in', 'किसान'],
  ['EPFO', 'PF passbook and claim', 'https://www.epfindia.gov.in', 'पीएफ'],
  ['Udyam', 'Small business registration, free', 'https://udyamregistration.gov.in', 'उद्योग'],
  ['Mahavitaran', 'Electricity bill', 'https://www.mahadiscom.in', 'बिजली वीज'],
  ['IRCTC', 'Train tickets', 'https://www.irctc.co.in', 'रेलवे टिकट'],
  ['NTA', 'JEE, NEET, CUET and other exams', 'https://nta.ac.in', 'परीक्षा'],
  ['MPSC', 'State jobs and exams', 'https://mpsc.gov.in', 'नौकरी'],
];

export default function Sites({ L, title, look, onClose }) {
  const [q, setQ] = useState(''); const [open, setOpen] = useState('');
  const hit = (t) => !q.trim() || t.toLowerCase().includes(q.trim().toLowerCase());
  const forms = (look ? formsOf(look) : CSC_SERVICES.map((s) => ({ id: s.id, title: [s.title], docs: s.docs, about: s.shortDesc }))).filter((f) => f.docs.length && hit(`${f.title.join(' ')} ${f.docs.join(' ')}`));
  return (
    <Screen L={L} title={title} onClose={onClose}>
      <div className="space-y-5">
        <div className="relative"><Search size={20} className="pointer-events-none absolute start-4 top-1/2 -translate-y-1/2 text-violet" /><input className="field !ps-12" dir="auto" value={q} onChange={(e) => setQ(e.target.value)} aria-label={L('Search', 'खोजें')} placeholder={L('Search, like PAN or licence', 'खोजें, जैसे PAN या लाइसेंस', 'تلاش کریں، جیسے PAN یا لائسنس', 'शोधा, जसे PAN किंवा लायसन्स')} /></div>
        <ul className="panel divide-y divide-line">{SITES.filter((s) => hit(s.join(' '))).map(([name, about, url]) => (
          <li key={url}><a href={url} target="_blank" rel="noopener noreferrer" className="flex min-h-[68px] items-center gap-3 px-4 py-2.5"><span className="min-w-0 flex-1 leading-tight"><b className="block font-semibold">{name}</b><span className="block text-[14px] text-soft">{about}</span><span className="block truncate text-[13px] text-violet" dir="ltr">{url.replace('https://', '')}</span></span><ExternalLink size={19} className="shrink-0 text-soft" /></a></li>))}</ul>
        {forms.length > 0 && <section><h3 className="mb-2 text-[19px]">{L('Which papers to ask for', 'कौन से काग़ज़ माँगने हैं', 'کون سے کاغذ مانگنے ہیں', 'कोणती कागदपत्रे मागायची')}</h3>
          <ul className="panel divide-y divide-line">{forms.map((f) => <li key={f.id}><button type="button" aria-expanded={open === f.id} onClick={() => setOpen(open === f.id ? '' : f.id)} className="flex min-h-[56px] w-full items-center px-4 text-start font-semibold" dir="auto">{f.title.find(Boolean)}</button>{open === f.id && <ul className="list-disc space-y-1 pb-4 pe-4 ps-9 text-[15px]">{f.docs.map((d) => <li key={d} dir="auto">{d}</li>)}</ul>}</li>)}</ul></section>}
        <p className="text-[14px] text-soft">{L('Check that the address is right before you type an OTP or pay.', 'OTP डालने या पैसे देने से पहले वेबसाइट का पता देख लें।', 'OTP ڈالنے یا پیسے دینے سے پہلے ویب سائٹ کا پتہ دیکھ لیں۔', 'OTP टाकण्यापूर्वी किंवा पैसे देण्यापूर्वी वेबसाइटचा पत्ता तपासा.')}</p>
      </div>
    </Screen>
  );
}
