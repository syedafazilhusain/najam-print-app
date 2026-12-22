import React from 'react';
import { ChevronDown, MessageCircle } from 'lucide-react';
import { CSC_SERVICES, SHOP, buildWhatsAppUrl } from '../data/shopData';

export const FormInfo = ({ L, s }) => (
  <div dir="ltr" className="pb-4 text-start text-[15px]">
    <p>{s.shortDesc}</p>
    <ul className="mt-2 list-disc space-y-1 ps-5 text-soft">{s.docs.map((d) => <li key={d}>{d}</li>)}</ul>
    <a className="btn-line mt-3 w-full" href={buildWhatsAppUrl(SHOP.phones[0].raw, `Hello, I want help with: ${s.title}`)} target="_blank" rel="noopener noreferrer"><MessageCircle size={18} />{L('Ask on WhatsApp', 'WhatsApp पर पूछें')}</a>
  </div>
);

/* Forms and certificates done at the shop: what to bring, and a WhatsApp message ready to send. */
export default function OtherServices({ L }) {
  return (
    <section className="panel p-4">
      <h2 className="text-xl">{L('Forms and certificates', 'फ़ॉर्म और सर्टिफ़िकेट')}</h2>
      <p className="mt-1 text-[15px] text-soft">{L('Tap one to see which papers to bring.', 'कौन से काग़ज़ लाने हैं, देखने के लिए दबाएँ।')}</p>
      <p className="mt-1 text-[14px] text-soft">{L('We are a private shop, not a government office. We help you fill the forms.', 'हम एक निजी दुकान हैं, सरकारी दफ़्तर नहीं। हम फ़ॉर्म भरने में मदद करते हैं।')}</p>
      <div className="mt-2 divide-y divide-line">
        {CSC_SERVICES.map((s) => (
          <details key={s.id} className="group">
            <summary className="flex min-h-[54px] cursor-pointer list-none items-center justify-between gap-3 font-semibold [&::-webkit-details-marker]:hidden">{s.title}<ChevronDown size={19} className="shrink-0 transition group-open:rotate-180" /></summary>
            <FormInfo L={L} s={s} />
          </details>
        ))}
      </div>
    </section>
  );
}
