import React, { useEffect, useRef, useState } from 'react';
import { Delete, Fingerprint } from 'lucide-react';
import { askBio, bioReady, isApp } from '../lib/native';
import { randomHex, readJson, sha256 } from '../lib/hash';
import { Logo } from '../ui';

const SLOT = 'najam_lock';
const TRIES = 5;
const AWAY = isApp() ? 30000 : 300000; // locks again after this long in the background
const load = () => readJson(SLOT);
const store = (l) => localStorage.setItem(SLOT, JSON.stringify(l));
export const clearLock = () => localStorage.removeItem(SLOT);
export const lockHasBio = () => Boolean(load()?.bio);
export const setLockBio = (bio) => store({ ...load(), bio });

function Pad({ title, sub, error, onDone, children, below }) {
  const [pin, setPin] = useState('');
  const box = useRef(null);
  const add = (d) => setPin((p) => (p.length < 4 ? p + d : p));
  useEffect(() => { box.current?.focus(); }, []);
  useEffect(() => {
    if (pin.length !== 4) return undefined;
    const t = setTimeout(() => { setPin(''); onDone(pin); }, 120);
    return () => clearTimeout(t);
  }, [pin]);
  const key = 'num flex h-[72px] items-center justify-center rounded-[26px] text-[28px] font-semibold transition active:scale-95';
  return (
    <div ref={box} tabIndex={-1} role="dialog" aria-modal="true" aria-label={title} className="safe-t fixed inset-0 z-[70] overflow-y-auto bg-c6 text-letter outline-none"
      onKeyDown={(e) => { if (/^\d$/.test(e.key)) add(e.key); else if (e.key === 'Backspace') setPin((p) => p.slice(0, -1)); }}>
      <div className="mx-auto flex min-h-full max-w-sm flex-col items-center justify-center p-6">
        <Logo counter size={68} />
        <h1 className="mt-5 text-center text-[27px]">{title}</h1>
        <p className="mt-1 text-center text-[15px]">{sub}</p>
        <div className="mt-6 flex gap-4" role="status" aria-label={`${pin.length} of 4 digits`}>{[0, 1, 2, 3].map((i) => <span key={i} className={`h-[18px] w-[18px] rounded-full border-2 border-letter ${i < pin.length ? 'bg-letter' : ''}`} />)}</div>
        <p role="alert" className="mt-3 min-h-[24px] text-center text-[15px] font-semibold text-[#A3122B]">{error}</p>
        <div className="mt-2 grid w-full grid-cols-3 gap-3">
          {[1, 2, 3, 4, 5, 6, 7, 8, 9].map((d) => <button key={d} type="button" className={`${key} bg-white/65`} onClick={() => add(String(d))}>{d}</button>)}
          <span className="flex items-center justify-center">{children}</span>
          <button type="button" className={`${key} bg-white/65`} onClick={() => add('0')}>0</button>
          <button type="button" className={key} aria-label="Delete last digit" onClick={() => setPin((p) => p.slice(0, -1))}><Delete size={26} /></button>
        </div>
        {below}
      </div>
    </div>
  );
}

export function ChoosePin({ onDone }) {
  const [first, setFirst] = useState('');
  const [error, setError] = useState('');
  const got = async (pin) => {
    if (!first) {
      if (/^(.)\1{3}$/.test(pin) || pin === '1234') { setError('Too easy to guess. Choose another.'); return; }
      setError('');
      setFirst(pin);
    } else if (pin !== first) {
      setFirst('');
      setError('The two PINs did not match. Start again.');
    } else {
      const salt = randomHex(16);
      store({ salt, hash: await sha256(salt + pin), fails: 0, bio: bioReady() });
      onDone();
    }
  };
  return <Pad key={first ? 'b' : 'a'} title={first ? 'Type it once more' : 'Choose a 4-digit PIN'} sub="This phone asks for it each time the app opens." error={error} onDone={got} />;
}

function Unlock({ onDone, onGiveUp }) {
  const [error, setError] = useState('');
  const bio = lockHasBio() && bioReady();
  const finger = () => askBio('Open Najam counter').then((ok) => { if (ok) { store({ ...load(), fails: 0 }); onDone(); } });
  useEffect(() => { if (bio) finger(); }, []);
  const got = async (pin) => {
    const l = load();
    if (await sha256(l.salt + pin) === l.hash) { store({ ...l, fails: 0 }); onDone(); return; }
    const fails = (l.fails || 0) + 1;
    store({ ...l, fails });
    if (fails >= TRIES) onGiveUp(); else setError(`Wrong PIN. ${TRIES - fails} ${TRIES - fails === 1 ? 'try' : 'tries'} left.`);
  };
  return (
    <Pad title="Enter PIN" sub="Najam counter is locked" error={error} onDone={got}
      below={<button type="button" className="mt-5 min-h-[48px] text-[15px] font-semibold underline underline-offset-4" onClick={onGiveUp}>Forgot PIN? Log in with the password</button>}>
      {bio && <button type="button" aria-label="Use fingerprint" className="flex h-[72px] w-full items-center justify-center rounded-[26px] bg-letter text-white" onClick={finger}><Fingerprint size={32} /></button>}
    </Pad>
  );
}

/* Nothing of the shop is on screen until the PIN is right. Five wrong tries log this phone out. */
export default function LockGate({ onGiveUp, children }) {
  const [state, setState] = useState(() => (load()?.hash ? 'locked' : 'new'));
  const [opened, setOpened] = useState(false);
  useEffect(() => {
    let left = 0;
    const on = () => {
      if (document.visibilityState === 'hidden') left = Date.now();
      else if (left && Date.now() - left > AWAY) setState((s) => (s === 'open' ? 'locked' : s));
    };
    document.addEventListener('visibilitychange', on);
    return () => document.removeEventListener('visibilitychange', on);
  }, []);
  const open = () => { setOpened(true); setState('open'); };
  return (
    <>
      {opened && <div inert={state === 'open' ? undefined : ''}>{children(() => setState('new'))}</div>}
      {state === 'new' && <ChoosePin onDone={open} />}
      {state === 'locked' && <Unlock onDone={open} onGiveUp={onGiveUp} />}
    </>
  );
}
