import React from 'react';
import { ChevronDown, MessageCircle } from 'lucide-react';
import { SHOP, buildWhatsAppUrl } from '../data/shopData';
import { say, shownForms } from '../lib/look';

export const formName = (L, s) => say(L, s.title);

export const FormInfo = ({ L, s }) => (
  <div className="pb-4 text-start text-[15px]">
    {s.about.trim() && <p dir="auto" className="whitespace-pre-line break-words">{s.about}</p>}
    {s.docs.length > 0 && <ul dir="auto" className="mt-2 list-disc space-y-1 ps-5 text-soft">{s.docs.map((d, i) => <li key={i} className="break-words">{d}</li>)}</ul>}
    <a className="btn-line mt-3 w-full" href={buildWhatsAppUrl(SHOP.phones[0].raw, `Hello, I want help with: ${s.title.find(Boolean)}`)} target="_blank" rel="noopener noreferrer"><MessageCircle size={18} />{L('Ask on WhatsApp', 'WhatsApp पर पूछें')}</a>
  </div>
);

/* Forms and certificates done at the shop: what to bring, and a WhatsApp message ready to send. */
export default function OtherServices({ L, look }) {
  const forms = shownForms(look);
  if (!forms.length) return null;
  return (
    <section className="panel p-4">
      <h2 className="text-xl">{L('Forms and certificates', 'फ़ॉर्म और सर्टिफ़िकेट')}</h2>
      <p className="mt-1 text-[15px] text-soft">{L('Tap one to see which papers to bring.', 'कौन से काग़ज़ लाने हैं, देखने के लिए दबाएँ।')}</p>
      <p className="mt-1 text-[14px] text-soft">{L('We are a private shop, not a government office. We help you fill the forms.', 'हम एक निजी दुकान हैं, सरकारी दफ़्तर नहीं। हम फ़ॉर्म भरने में मदद करते हैं।')}</p>
      <div className="mt-2 divide-y divide-line">
        {forms.map((s) => (
          <details key={s.id} className="group">
            <summary className="flex min-h-[54px] cursor-pointer list-none items-center justify-between gap-3 font-semibold [&::-webkit-details-marker]:hidden"><span dir="auto" className="min-w-0 break-words">{formName(L, s)}</span><ChevronDown size={19} className="shrink-0 transition group-open:rotate-180" /></summary>
            <FormInfo L={L} s={s} />
          </details>
        ))}
      </div>
    </section>
  );
}
