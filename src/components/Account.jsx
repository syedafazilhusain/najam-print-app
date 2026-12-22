import React, { useState } from 'react';
import { Loader2 } from 'lucide-react';
import { SHOP } from '../data/shopData';
import { stopAlerts } from '../lib/alerts';
import { deleteAccount } from '../lib/supabase';
import { Modal } from '../ui';

const PAGES = [['privacy.html', 'Privacy', 'प्राइवेसी'], ['terms.html', 'Terms', 'नियम'], ['contact.html', 'Contact', 'संपर्क']];

/* Links to the shop's pages, and deleting the account. */
export default function Account({ L, me }) {
  const [ask, setAsk] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const remove = async () => {
    setBusy(true); setError('');
    try {
      if (await deleteAccount() === 'open') { setError(L('You have an order in progress. Collect it first, or ask the shop to cancel it.', 'आपका एक ऑर्डर चल रहा है। पहले उसे ले लें, या दुकान से रद्द करवाएँ।')); setBusy(false); return; }
      await stopAlerts('customer');
      Object.keys(localStorage).filter((k) => /^najam/.test(k) && !/lang|theme/.test(k)).forEach((k) => localStorage.removeItem(k));
      window.location.reload();
    } catch { setError(L('Not deleted. Check the internet and try again.', 'डिलीट नहीं हुआ। इंटरनेट देखकर फिर कोशिश करें।')); setBusy(false); }
  };
  return (
    <div className="border-t border-line pt-3 text-[15px]">
      <p className="flex flex-wrap gap-x-5">{PAGES.map(([href, en, hi]) => <a key={href} href={`./${href}`} className="flex min-h-[44px] items-center underline underline-offset-4">{L(en, hi)}</a>)}</p>
      {me && <button type="button" className="min-h-[44px] text-bad underline underline-offset-4" onClick={() => { setError(''); setAsk(true); }}>{L('Delete my account', 'मेरा अकाउंट डिलीट करें')}</button>}
      {ask && (
        <Modal title={L('Delete my account', 'मेरा अकाउंट डिलीट करें')} onClose={() => !busy && setAsk(false)} footer={
          <div className="flex gap-3">
            <button type="button" className="btn-line flex-1" disabled={busy} onClick={() => setAsk(false)}>{L('Keep it', 'रहने दें')}</button>
            <button type="button" className="btn flex-1 bg-bad text-paper" disabled={busy} onClick={remove}>{busy && <Loader2 size={18} className="animate-spin" />}{L('Delete', 'डिलीट करें')}</button>
          </div>}>
          <p>{L('Your name, number, addresses and order list will be deleted. This cannot be undone.', 'आपका नाम, नंबर, पते और ऑर्डर की सूची डिलीट हो जाएगी। यह वापस नहीं आएगी।')}</p>
          <p className="mt-2 pb-1 text-soft">{L('The shop keeps only the order code and amount for its accounts.', 'दुकान हिसाब के लिए सिर्फ़ ऑर्डर कोड और रकम रखती है।')}</p>
          {error && <p role="alert" className="mt-3 text-bad">{error} <a className="font-semibold underline underline-offset-4" href={`tel:${SHOP.phones[0].tel}`}>{L('Call shop', 'कॉल करें')}</a></p>}
        </Modal>
      )}
    </div>
  );
}
