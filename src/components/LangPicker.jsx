import React, { useState } from 'react';
import { Languages } from 'lucide-react';
import { Modal, roundBtn } from '../ui';

export const LANGS = [{ id: 'en', label: 'English', short: 'EN' }, { id: 'hi', label: 'हिंदी', short: 'हिं' }, { id: 'mr', label: 'मराठी', short: 'मरा' }, { id: 'ur', label: 'اردو', short: 'اردو' }];

export default function LangPicker({ L, lang, setLang, className = `${roundBtn} gap-1.5` }) {
  const [show, setShow] = useState(false);
  return (
    <>
      <button type="button" onClick={() => setShow(true)} className={className} aria-label="Language, भाषा, زبان">
        <Languages size={19} />{LANGS.find((l) => l.id === lang).short}
      </button>
      {show && (
        <Modal title={L('Language', 'भाषा')} onClose={() => setShow(false)}>
          <div role="radiogroup" aria-label={L('Language', 'भाषा')} className="space-y-2.5 pb-3">
            {LANGS.map((l) => (
              <button key={l.id} type="button" role="radio" lang={l.id} aria-checked={lang === l.id} onClick={() => { setLang(l.id); setShow(false); }}
                className={`min-h-[64px] w-full rounded-[22px] px-5 text-[20px] font-semibold ${lang === l.id ? 'bg-act text-onact' : 'bg-tint'}`}>{l.label}</button>
            ))}
          </div>
        </Modal>
      )}
    </>
  );
}
