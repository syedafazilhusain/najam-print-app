import React, { useEffect, useRef, useState } from 'react';
import { goodUpi } from '../lib/upi';
import { newCanvas } from '../lib/cutout';
import { fontsFor, inkOn } from '../lib/paper';
import { Labelled } from '../ui';
import { Chips, Outs, Screen, Previous, fileOf, useDraft } from './shell';

const COLOURS = ['#5B3DF5', '#15132B', '#0B7A4B', '#C4213A', '#1457D9', '#B8246F'];
const esc = (s) => s.replace(/([\\;,:"])/g, '\\$1');
const START = { kind: 'link', link: '', upi: '', name: '', amount: '', wifi: '', pass: '', phone: '', mail: '', text: '', title: '', colour: COLOURS[0] };

/** The words inside the code, or '' while something is missing. */
export function qrText(v) {
  if (v.kind === 'upi') return goodUpi(v.upi.trim()) && v.name.trim() ? `upi://pay?pa=${v.upi.trim()}&pn=${encodeURIComponent(v.name.trim())}${Number(v.amount) > 0 ? `&am=${Number(v.amount).toFixed(2)}` : ''}&cu=INR` : '';
  if (v.kind === 'wifi') return v.wifi.trim() ? `WIFI:T:${v.pass ? 'WPA' : 'nopass'};S:${esc(v.wifi.trim())};${v.pass ? `P:${esc(v.pass)};` : ''};` : '';
  if (v.kind === 'card') return v.name.trim() && v.phone.replace(/\D/g, '').length >= 10 ? `BEGIN:VCARD\nVERSION:3.0\nN:;${esc(v.name.trim())};;;\nFN:${esc(v.name.trim())}\nTEL:${v.phone.replace(/[^\d+]/g, '')}\n${v.mail.trim() ? `EMAIL:${v.mail.trim()}\n` : ''}END:VCARD` : '';
  if (v.kind === 'chat') { const d = v.phone.replace(/\D/g, ''); return d.length >= 10 ? `https://wa.me/${d.length === 10 ? `91${d}` : d}${v.text.trim() ? `?text=${encodeURIComponent(v.text.trim())}` : ''}` : ''; }
  return v.link.trim();
}

export default function QrMaker({ L, onClose, onPrint }) {
  const [v, put, prev, bring] = useDraft('najam_qr', START, ['kind', 'colour'], (n) => ({ ...n, pass: '' }));
  const [busy, setBusy] = useState(''); const [note, setNote] = useState('');
  const view = useRef(null);
  const text = qrText(v);
  const usual = { link: L('Scan me', 'स्कैन करें', 'اسکین کریں'), upi: v.name.trim() || 'UPI', wifi: L('Free WiFi', 'फ़्री WiFi', 'فری WiFi'), card: v.name.trim() || L('My number', 'मेरा नंबर', 'میرا نمبر'), chat: L('Chat with us on WhatsApp', 'WhatsApp पर बात करें', 'WhatsApp پر بات کریں') }[v.kind];
  const under = { link: v.link.trim().length < 60 ? v.link.trim() : '', upi: v.upi.trim(), wifi: v.wifi.trim(), card: v.phone.trim(), chat: v.phone.trim() }[v.kind];
  const head = v.title.trim() || usual;
  const draw = async () => { // an A5 poster, 200 dots an inch
    const c = newCanvas(1165, 1654); const g = c.getContext('2d');
    await fontsFor(head + under);
    const { default: qr } = await import('qrcode').then((m) => ({ default: m.default || m }));
    const code = newCanvas(10, 10);
    await qr.toCanvas(code, text, { width: 820, margin: 1, errorCorrectionLevel: text.length > 300 ? 'M' : 'Q', color: { dark: '#15132B', light: '#FFFFFF' } });
    g.fillStyle = v.colour; g.fillRect(0, 0, c.width, c.height);
    const ink = inkOn(v.colour);
    const rtl = /[\u0600-\u06ff]/.test(head);
    g.fillStyle = ink; g.textAlign = 'center'; g.textBaseline = 'middle'; g.direction = rtl ? 'rtl' : 'ltr';
    const face = "Poppins, 'Noto Nastaliq Urdu', 'Noto Sans Devanagari', sans-serif";
    let size = 104; const words = head.split(/\s+/);
    const split = () => { const out = ['']; g.font = `700 ${size}px ${face}`; words.forEach((w) => { const t = out[out.length - 1] ? `${out[out.length - 1]} ${w}` : w; if (g.measureText(t).width > 1000 && out[out.length - 1]) out.push(w); else out[out.length - 1] = t; }); return out; };
    let lines = split();
    while (size > 40 && (lines.length > 2 || lines.some((l) => g.measureText(l).width > 1005))) { size -= 6; lines = split(); }
    const step = size * (rtl ? 1.8 : 1.2); lines.forEach((l, i) => g.fillText(l, 582, 205 + (i - (lines.length - 1) / 2) * step));
    g.fillStyle = '#fff'; g.beginPath(); if (g.roundRect) g.roundRect(112, 380, 941, 941, 64); else g.rect(112, 380, 941, 941); g.fill();
    g.imageSmoothingEnabled = false; g.drawImage(code, 162, 430, 841, 841);
    g.fillStyle = ink; g.direction = 'ltr'; size = 52; g.font = `500 ${size}px ${face}`; while (size > 24 && g.measureText(under).width > 1000) { size -= 3; g.font = `500 ${size}px ${face}`; }
    if (under) g.fillText(under, 582, 1420);
    if (v.kind === 'upi') { g.font = `600 44px ${face}`; g.fillText('Google Pay   PhonePe   Paytm   BHIM', 582, 1510); }
    return c;
  };
  useEffect(() => { let on = true; if (text) draw().then((c) => { const o = view.current; if (on && o) { o.width = c.width; o.height = c.height; o.getContext('2d').drawImage(c, 0, 0); } }).catch(() => on && setNote(L('This is too long for a QR code.', 'QR के लिए यह बहुत लंबा है।', 'QR کے لیے یہ بہت لمبا ہے۔'))); setNote(''); return () => { on = false; }; }, [text, head, under, v.colour]);
  const make = async () => { const c = await draw(); return fileOf(await new Promise((ok) => { c.toBlob(ok, 'image/png'); }), `QR ${head}`, 'png'); };
  const field = (k, label, o = {}) => <Labelled label={label} hint={o.hint}><input className="field" dir={o.dir || 'auto'} inputMode={o.mode} autoCapitalize={o.dir ? 'none' : undefined} maxLength={o.max || 80} value={v[k]} placeholder={o.eg} onChange={(e) => put({ [k]: e.target.value })} /></Labelled>;
  const maybe = L('optional', 'ज़रूरी नहीं', 'ضروری نہیں');
  return (
    <Screen L={L} title={L('QR maker', 'QR बनाएँ', 'QR بنائیں')} onClose={onClose} foot={text && <Outs L={L} make={make} onPrint={onPrint} busy={busy} setBusy={setBusy} say={setNote} />}>
      <div className="space-y-4">
        <Previous L={L} prev={!text && prev} name={prev?.name || prev?.link || prev?.phone} onClick={bring} />
        <Chips label={L('What is it for?', 'किसके लिए?', 'کس کے لیے؟')} value={v.kind} onChange={(kind) => put({ kind, title: '' })} options={[['link', L('Link or text', 'लिंक या टेक्स्ट', 'لنک یا ٹیکسٹ')], ['upi', L('UPI payment', 'UPI पेमेंट', 'UPI پیمنٹ')], ['wifi', 'WiFi'], ['chat', 'WhatsApp'], ['card', L('Contact', 'कॉन्टैक्ट', 'کانٹیکٹ')]]} />
        {v.kind === 'link' && field('link', L('Link or text', 'लिंक या टेक्स्ट', 'لنک یا ٹیکسٹ'), { max: 600, eg: 'https://' })}
        {v.kind === 'upi' && <>{field('name', L('Name of the shop or person', 'दुकान या व्यक्ति का नाम', 'دکان یا شخص کا نام'))}{field('upi', 'UPI ID', { dir: 'ltr', eg: 'name@bank' })}{v.upi.trim().length > 3 && !goodUpi(v.upi.trim()) && <p className="text-bad">{L('A UPI ID looks like name@bank.', 'UPI ID ऐसी होती है: name@bank', 'UPI ID ایسی ہوتی ہے: name@bank')}</p>}{field('amount', L('Amount', 'रकम', 'رقم'), { hint: maybe, mode: 'decimal', dir: 'ltr', max: 8 })}<p className="text-[15px] text-soft">{L('Scan it once yourself and check the name before you put it up.', 'लगाने से पहले एक बार खुद स्कैन करके नाम देख लें।', 'لگانے سے پہلے ایک بار خود اسکین کر کے نام دیکھ لیں۔')}</p></>}
        {v.kind === 'wifi' && <>{field('wifi', L('WiFi name', 'WiFi का नाम', 'WiFi کا نام'), { dir: 'ltr' })}{field('pass', L('Password', 'पासवर्ड', 'پاس ورڈ'), { dir: 'ltr' })}</>}
        {v.kind === 'chat' && <>{field('phone', L('WhatsApp number', 'WhatsApp नंबर', 'WhatsApp نمبر'), { mode: 'tel', dir: 'ltr', max: 16 })}{field('text', L('Message already written', 'पहले से लिखा मैसेज', 'پہلے سے لکھا میسج'), { hint: maybe, max: 150 })}</>}
        {v.kind === 'card' && <>{field('name', L('Name', 'नाम', 'نام'))}{field('phone', L('Mobile number', 'मोबाइल नंबर'), { mode: 'tel', dir: 'ltr', max: 16 })}{field('mail', L('Email', 'ईमेल', 'ای میل'), { hint: maybe, mode: 'email', dir: 'ltr' })}</>}
        {field('title', L('Heading on the poster', 'पोस्टर का शीर्षक', 'پوسٹر کی سرخی'), { hint: maybe, max: 50, eg: usual })}
        <Labelled group label={L('Colour', 'रंग', 'رنگ')}><div role="radiogroup" className="flex flex-wrap gap-3">{COLOURS.map((c, i) => <button key={c} type="button" role="radio" aria-checked={v.colour === c} aria-label={`${L('Colour', 'रंग', 'رنگ')} ${i + 1}`} onClick={() => put({ colour: c })} style={{ background: c }} className={`h-12 w-12 rounded-full ring-offset-2 ring-offset-page ${v.colour === c ? 'ring-[3px] ring-violet' : ''}`} />)}</div></Labelled>
        {note && <p role="status" className="rounded-[20px] bg-c4 px-4 py-3 font-medium text-letter">{note}</p>}
        {text && <canvas ref={view} role="img" aria-label={`QR, ${head}`} className="mx-auto block w-[72%] rounded-[20px] shadow-soft" />}
      </div>
    </Screen>
  );
}
