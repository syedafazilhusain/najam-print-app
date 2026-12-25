import React from 'react';
import AgeTool from './AgeTool';
import PaperMaker from './PaperMaker';
import PhotoMaker from './PhotoMaker';
import QrMaker from './QrMaker';

export default function Tools({ tool, onPrint, ...o }) {
  if (tool === 'passport') return <PhotoMaker key="p" kind="passport" {...o} onPrint={(f) => onPrint([f], { paperSize: 'Passport-4x6', colorMode: 'color-photo' })} />;
  if (tool === 'form') return <PhotoMaker key="f" kind="form" {...o} />;
  if (tool === 'age') return <AgeTool {...o} />;
  if (tool === 'qr') return <QrMaker {...o} onPrint={(f) => onPrint([f], { paperSize: 'A4', colorMode: 'color-photo' })} />;
  return <PaperMaker key={tool} kind={tool} {...o} onPrint={(f) => onPrint([f], tool === 'letter' ? null : { paperSize: 'A4', colorMode: 'color-text' })} />;
}
