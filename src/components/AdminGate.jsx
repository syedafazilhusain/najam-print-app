import React, { useEffect, useState } from 'react';
import { Loader2, ShieldCheck } from 'lucide-react';
import { adminEnter, adminState } from '../lib/supabase';
import { Labelled } from '../ui';

const PinBox = ({ label, value, onChange, auto }) => <Labelled label={label}><input className="field num text-center text-[24px] font-semibold tracking-[.4em]" type="password" inputMode="numeric" autoComplete="off" autoFocus={auto} maxLength={6} value={value} onChange={(e) => onChange(e.target.value.replace(/\D/g, ''))} /></Labelled>;

/* The admin app opens only on a phone that gave the admin PIN once. The database checks it. */
export default function AdminGate({ children, onLogout }) {
  const [state, setState] = useState(''); // new | pin | in | off
  const [pin, setPin] = useState(''); const [again, setAgain] = useState(''); const [busy, setBusy] = useState(false); const [error, setError] = useState('');
  const look = () => { setState(''); adminState().then(setState).catch((e) => { setError(/find the function|schema cache/i.test(e.message) ? 'The database is not ready for the admin app yet.' : 'Could not reach the server. Check the internet.'); setState('off'); }); };
  useEffect(look, []);
  if (state === 'in') return children;
  const go = async (e) => {
    e.preventDefault(); setError('');
    if (pin.length !== 6) { setError('The admin PIN has 6 digits.'); return; }
    if (state === 'new' && pin !== again) { setError('The two PINs are not the same.'); return; }
    setBusy(true);
    try { const r = await adminEnter(pin); if (r === 'in') setState('in'); else { setPin(''); setError(r === 'locked' ? 'Too many wrong PINs. Try again after 15 minutes.' : 'That PIN is wrong.'); } } catch (x) { setError(`Did not work: ${x.message}`); }
    setBusy(false);
  };
  return (
    <div className="min-h-[100dvh] bg-page"><div className="safe-t mx-auto max-w-md p-5">
      {!state && <p className="flex items-center gap-2 text-soft"><Loader2 className="animate-spin" size={20} /> Opening</p>}
      {state === 'off' && <><p className="mb-4">{error}</p><button type="button" className="btn-main" onClick={look}>Try again</button></>}
      {(state === 'new' || state === 'pin') && (
        <form onSubmit={go} className="space-y-4">
          <div className="flex h-[190px] items-center justify-center rounded-[34px] bg-c5 text-letter"><ShieldCheck size={92} strokeWidth={1.5} /></div>
          <div className="text-center"><h1 className="text-[26px]">{state === 'new' ? 'Choose the admin PIN' : 'Admin PIN'}</h1><p className="mt-1 text-soft">{state === 'new' ? 'Only you should know it. Whoever has it can change everything, so do not give it to the shop.' : 'This phone asks for it only once.'}</p></div>
          <PinBox key={state} auto label="6-digit PIN" value={pin} onChange={setPin} />
          {state === 'new' && <PinBox label="The same PIN again" value={again} onChange={setAgain} />}
          {error && <p role="alert" className="text-bad">{error}</p>}
          <button type="submit" disabled={busy} className="btn-main min-h-[58px] w-full text-[17px]">{busy && <Loader2 size={20} className="animate-spin" />}Open the admin app</button>
        </form>
      )}
      {state && <button type="button" className="btn mt-3 w-full text-soft" onClick={onLogout}>Log out</button>}
    </div></div>
  );
}
