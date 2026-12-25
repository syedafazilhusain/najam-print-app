import React, { lazy } from 'react';
import AgeTool from './AgeTool';
import PhotoMaker from './PhotoMaker';
import QrMaker from './QrMaker';
import { ALL_TOOLS } from './list';

// Only the shop needs these, each when it is opened.
const IdSheet = lazy(() => import('./IdSheet'));
const PaperMaker = lazy(() => import('./PaperMaker'));
const PhotoLab = lazy(() => import('./PhotoLab'));
const PosterMaker = lazy(() => import('./PosterMaker'));
const QuickBill = lazy(() => import('./QuickBill'));
const SheetMaker = lazy(() => import('./SheetMaker'));
const Sites = lazy(() => import('./Sites'));
const StickerMaker = lazy(() => import('./StickerMaker'));

export default function Tools({ tool, onPrint, settings, ...o }) {
  const title = o.L(...(ALL_TOOLS.find((t) => t.id === tool)?.name || ['']));
  if (tool === 'passport') return <PhotoMaker key="p" kind="passport" {...o} onPrint={(f, how) => onPrint([f], { paperSize: 'Passport-4x6', colorMode: 'color-photo' }, how)} />;
  if (tool === 'form') return <PhotoMaker key="f" kind="form" {...o} />;
  if (tool === 'age') return <AgeTool {...o} />;
  if (tool === 'qr') return <QrMaker {...o} onPrint={(f) => onPrint([f], { paperSize: 'A4', colorMode: 'color-photo' })} />;
  if (tool === 'bill') return <QuickBill {...o} title={title} settings={settings} />;
  if (tool === 'idsheet') return <IdSheet {...o} title={title} onPrint={(f, how) => onPrint([f], null, how)} />;
  if (tool === 'photos') return <PhotoLab {...o} title={title} onPrint={(f, how) => onPrint([f], null, how)} />;
  if (tool === 'sale' || tool === 'cert') return <PosterMaker key={tool} set={tool === 'cert' ? 'cert' : 'board'} {...o} title={title} onPrint={(f, how) => onPrint([f], null, how)} />;
  if (tool === 'stickers') return <StickerMaker {...o} title={title} onPrint={(f, how) => onPrint([f], null, how)} />;
  if (tool === 'sites') return <Sites {...o} title={title} look={settings?.look} />;
  if (['notice', 'cards', 'labels', 'rent', 'invoice'].includes(tool)) return <SheetMaker key={tool} kind={tool} {...o} title={title} onPrint={(f, how) => onPrint([f], null, how)} />;
  return <PaperMaker key={tool} kind={tool} {...o} onPrint={(f) => onPrint([f], tool === 'letter' ? null : { paperSize: 'A4', colorMode: 'color-text' }, { exact: true })} />;
}
