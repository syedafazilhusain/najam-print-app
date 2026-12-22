import React, { useEffect, useRef, useState } from 'react';
import { Loader2, Mic, Pause, Play, Square, Trash2 } from 'lucide-react';
import { appVersion, isApp } from '../lib/native';

const MAX = 120; // seconds
const TYPES = [['audio/webm;codecs=opus', 'webm'], ['audio/mp4', 'm4a'], ['audio/webm', 'webm'], ['audio/ogg', 'ogg']];
const clock = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
const mics = (stream) => stream?.getTracks().forEach((t) => t.stop());

// The length sits in the file name (voice-23s.webm): recorded files often do not carry it themselves.
const secondsOf = (path) => Number(/voice-(\d+)s\./.exec(path || '')?.[1]) || 0;

export function VoicePlayer({ L = (en) => en, path, getUrl, label, children }) {
  const audio = useRef(null);
  const [state, setState] = useState('idle'); // idle | loading | playing
  const [at, setAt] = useState(0);
  const [bad, setBad] = useState(false);
  const total = secondsOf(path);
  useEffect(() => () => audio.current?.pause(), []);

  const toggle = async () => {
    setBad(false);
    if (state === 'playing') { audio.current.pause(); return; }
    setState('loading');
    try {
      if (!audio.current || audio.current.ended || audio.current.error) {
        const url = await getUrl();
        if (!url) throw new Error('no address');
        const a = new Audio(url);
        a.ontimeupdate = () => setAt(a.currentTime);
        a.onpause = () => setState('idle');
        a.onended = () => { setState('idle'); setAt(0); };
        audio.current = a;
      }
      await audio.current.play();
      setState('playing');
    } catch {
      audio.current = null;
      setState('idle');
      setBad(true);
    }
  };

  return (
    <div>
      <div className="flex items-center gap-3 rounded-[22px] bg-c4 p-2 text-letter">
        <button type="button" onClick={toggle} disabled={state === 'loading'} aria-label={state === 'playing' ? L('Pause', 'रोकें') : L('Play', 'सुनें')} className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-letter text-white">
          {state === 'loading' ? <Loader2 size={20} className="animate-spin" /> : state === 'playing' ? <Pause size={20} /> : <Play size={20} />}
        </button>
        <div className="min-w-0 flex-1">
          <p className="text-[15px] font-semibold">{label || L('Voice note', 'आवाज़')}</p>
          <span dir="ltr" className="mt-1.5 block h-1.5 overflow-hidden rounded-full bg-letter/15"><span className="block h-full rounded-full bg-letter" style={{ width: `${total ? Math.min(100, (at / total) * 100) : 0}%` }} /></span>
        </div>
        <span className="num px-1 text-[14px] font-medium">{clock(state === 'playing' || at ? at : total)}</span>
        {children}
      </div>
      {bad && <p role="alert" className="mt-1 text-[15px] text-bad">{L('It did not play. Check the internet and try again.', 'आवाज़ नहीं चली। इंटरनेट देखकर फिर कोशिश करें।')}</p>}
    </div>
  );
}

export function VoiceRecorder({ L, value, onChange, onRecording }) {
  const rec = useRef(null);
  const gone = useRef(false);
  const [secs, setSecs] = useState(null); // null when not recording
  const [asking, setAsking] = useState(false);
  const [err, setErr] = useState('');
  const url = useRef(null);

  useEffect(() => {
    gone.current = false;
    return () => { gone.current = true; mics(rec.current?.stream); if (url.current) URL.revokeObjectURL(url.current); };
  }, []);
  useEffect(() => onRecording(secs !== null || asking), [secs !== null, asking]);
  useEffect(() => {
    if (secs === null) return undefined;
    const t = setInterval(() => {
      const s = (Date.now() - rec.current.from) / 1000;
      setSecs(s);
      if (s >= MAX) stop();
    }, 250);
    return () => clearInterval(t);
  }, [secs !== null]);

  const stop = () => { if (rec.current?.mr.state === 'recording') rec.current.mr.stop(); };

  const start = async () => {
    setErr('');
    if (isApp() && appVersion() < 7) { setErr('old'); return; } // the first app version has no microphone permission
    const type = window.MediaRecorder && TYPES.find(([t]) => MediaRecorder.isTypeSupported(t));
    if (!type || !navigator.mediaDevices?.getUserMedia) { setErr('none'); return; }
    setAsking(true);
    let stream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      if (gone.current) { mics(stream); return; }
      const mr = new MediaRecorder(stream, { mimeType: type[0], audioBitsPerSecond: 32000 });
      const parts = [];
      const from = Date.now();
      mr.ondataavailable = (e) => e.data.size && parts.push(e.data);
      mr.onstop = () => {
        mics(stream);
        if (gone.current) return;
        const len = (Date.now() - from) / 1000;
        setSecs(null);
        if (!parts.length || len < 0.7) { setErr('empty'); return; }
        if (url.current) URL.revokeObjectURL(url.current);
        const file = new File(parts, `voice-${Math.max(1, Math.round(len))}s.${type[1]}`, { type: type[0].split(';')[0] });
        url.current = URL.createObjectURL(file);
        onChange(file);
      };
      rec.current = { mr, stream, from };
      mr.start(500);
      setSecs(0);
    } catch (e) {
      mics(stream);
      if (!gone.current) setErr(e.name === 'NotFoundError' ? 'none' : 'blocked');
    } finally {
      if (!gone.current) setAsking(false);
    }
  };

  if (secs !== null) {
    return (
      <div className="flex items-center gap-3 rounded-[22px] bg-c3 p-2 text-letter">
        <span className="flex h-12 w-12 shrink-0 animate-pulse items-center justify-center rounded-full bg-white/65"><Mic size={21} /></span>
        <p role="status" className="min-w-0 flex-1 text-[15px] font-semibold">{L('Recording', 'रिकॉर्ड हो रहा है')}</p>
        <span className="num text-[15px] font-semibold">{clock(secs)}</span>
        <button type="button" onClick={stop} className="btn min-h-[48px] bg-letter px-4 text-white"><Square size={15} fill="currentColor" />{L('Stop', 'रोकें')}</button>
      </div>
    );
  }
  if (value) {
    return (
      <VoicePlayer key={value.name + value.size} L={L} path={value.name} getUrl={() => url.current} label={L('Your voice note', 'आपकी आवाज़')}>
        <button type="button" onClick={() => onChange(null)} aria-label={L('Delete voice note', 'आवाज़ हटाएँ')} className="flex h-12 w-11 shrink-0 items-center justify-center"><Trash2 size={19} /></button>
      </VoicePlayer>
    );
  }
  return (
    <div>
      <button type="button" onClick={start} disabled={asking} className="flex w-full items-center gap-3 rounded-[22px] bg-tint p-2 text-start">
        <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-act text-onact">{asking ? <Loader2 size={21} className="animate-spin" /> : <Mic size={21} />}</span>
        <span className="min-w-0"><span className="block font-semibold">{L('Tell it by voice', 'बोलकर बताएँ')}</span><span className="block text-[14px] text-soft">{L('Say how you want the print', 'बताएँ कि प्रिंट कैसा चाहिए')}</span></span>
      </button>
      {err && <p role="alert" className="mt-1.5 text-[15px] text-bad">{{
        old: L('Voice needs the new app version. Download it first.', 'आवाज़ के लिए ऐप का नया वर्ज़न चाहिए। पहले उसे डाउनलोड करें।'),
        none: L('No microphone found on this phone.', 'इस फ़ोन में माइक नहीं मिला।'),
        blocked: L('Microphone is off. Allow it for this app in the phone settings, then try again.', 'माइक बंद है। फ़ोन की सेटिंग में इस ऐप को माइक की इजाज़त दें, फिर कोशिश करें।'),
        empty: L('Nothing was recorded. Try again.', 'कुछ रिकॉर्ड नहीं हुआ। फिर कोशिश करें।'),
      }[err]}{err === 'old' && <> <a className="font-semibold underline underline-offset-4" href="./app/NajamPrint.apk">{L('Download', 'डाउनलोड करें')}</a></>}</p>}
    </div>
  );
}
