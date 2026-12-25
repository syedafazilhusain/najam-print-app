import React, { useEffect, useRef, useState } from 'react';
import { useBack } from '../lib/back';
import {
  Crop,
  Download,
  ExternalLink,
  Eye,
  Loader2,
  Printer,
  RotateCcw,
  RotateCw,
  SlidersHorizontal,
  X,
} from 'lucide-react';
import { getSignedDownloadUrl } from '../lib/supabase';
import { isApp, printImage, saveBlob } from '../lib/native';

const CROP_PRESETS = [
  { id: 'full', label: 'Full' },
  { id: 'a4', label: 'A4', ratio: 210 / 297 },
  { id: 'id', label: 'ID Card', ratio: 1.586 },
  { id: 'passport', label: 'Passport', ratio: 3.5 / 4.5 },
  { id: 'square', label: '1:1', ratio: 1 },
];

export default function FilePreviewEditorModal({
  file,
  ownerMode = false,
  onClose,
}) {
  const [url, setUrl] = useState(file?.previewUrl || null);
  const [loading, setLoading] = useState(!file?.previewUrl && Boolean(file?.storagePath));
  const [error, setError] = useState('');

  // Editor state (Owner mode for images)
  const [editing, setEditing] = useState(false);
  const [rotation, setRotation] = useState(0); // 0, 90, 180, 270
  const [brightness, setBrightness] = useState(100);
  const [contrast, setContrast] = useState(100);
  const [bwMode, setBwMode] = useState(false);
  const [cropPreset, setCropPreset] = useState(ownerMode && file?.paperSize === 'Passport-4x6' ? 'passport' : 'full');
  const [trimTop, setTrimTop] = useState(0);
  const [trimBottom, setTrimBottom] = useState(0);
  const [trimLeft, setTrimLeft] = useState(0);
  const [trimRight, setTrimRight] = useState(0);

  useBack(() => (editing ? setEditing(false) : onClose()));
  const isPassport = file?.paperSize === 'Passport-4x6';
  const isDoc = /\.(docx?|xlsx?|pptx?)$/i.test(file?.fileName || '');
  const imgRef = useRef(null);
  const canvasRef = useRef(null);
  const [imgLoaded, setImgLoaded] = useState(false);

  const isPdf =
    file?.fileType === 'pdf' ||
    (file?.fileName || '').toLowerCase().endsWith('.pdf');

  useEffect(() => {
    let active = true;
    if (file?.previewUrl) {
      setUrl(file.previewUrl);
      setLoading(false);
      return undefined;
    }
    if (!file?.storagePath) {
      setLoading(false);
      setError('File preview is not available locally.');
      return undefined;
    }

    setLoading(true);
    setError('');
    getSignedDownloadUrl('owner', file.storagePath)
      .then((signed) => {
        if (!active) return;
        if (signed) setUrl(signed);
        else setError('Could not load file preview. Try downloading.');
      })
      .catch(() => {
        if (active) setError('Failed to fetch preview URL.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [file]);

  // Render live edited preview to canvas when editing an image
  useEffect(() => {
    if (isPdf || !imgLoaded || !imgRef.current || !canvasRef.current) return;
    const img = imgRef.current;
    const canvas = canvasRef.current;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const naturalW = img.naturalWidth || 1;
    const naturalH = img.naturalHeight || 1;

    // Trim edges by percentage
    const sxBase = (naturalW * trimLeft) / 100;
    const syBase = (naturalH * trimTop) / 100;
    let sw = Math.max(10, naturalW * (1 - (trimLeft + trimRight) / 100));
    let sh = Math.max(10, naturalH * (1 - (trimTop + trimBottom) / 100));
    let sx = sxBase;
    let sy = syBase;

    const rotated = rotation === 90 || rotation === 270;
    const presetObj = CROP_PRESETS.find((p) => p.id === cropPreset);

    if (presetObj?.ratio) {
      // Target aspect ratio applied in post-rotation space
      const desiredSourceRatio = rotated ? 1 / presetObj.ratio : presetObj.ratio;
      const currentRatio = sw / sh;
      if (currentRatio > desiredSourceRatio) {
        const newSw = sh * desiredSourceRatio;
        sx += (sw - newSw) / 2;
        sw = newSw;
      } else {
        const newSh = sw / desiredSourceRatio;
        sy += (sh - newSh) / 2;
        sh = newSh;
      }
    }

    const outW = rotated ? sh : sw;
    const outH = rotated ? sw : sh;

    // Cap preview canvas size for fast mobile rendering while keeping print crisp
    const maxDim = 1400;
    const scale = Math.min(1, maxDim / Math.max(outW, outH));
    canvas.width = Math.max(1, Math.round(outW * scale));
    canvas.height = Math.max(1, Math.round(outH * scale));

    ctx.save();
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.filter = `brightness(${brightness}%) contrast(${contrast}%)${bwMode ? ' grayscale(100%)' : ''}`;
    ctx.translate(canvas.width / 2, canvas.height / 2);
    ctx.rotate((rotation * Math.PI) / 180);
    ctx.drawImage(
      img,
      sx,
      sy,
      sw,
      sh,
      -(sw * scale) / 2,
      -(sh * scale) / 2,
      sw * scale,
      sh * scale
    );
    ctx.restore();
  }, [isPdf, imgLoaded, rotation, brightness, contrast, bwMode, cropPreset, trimTop, trimBottom, trimLeft, trimRight]);

  const handleReset = () => {
    setRotation(0);
    setBrightness(100);
    setContrast(100);
    setBwMode(false);
    setCropPreset('full');
    setTrimTop(0);
    setTrimBottom(0);
    setTrimLeft(0);
    setTrimRight(0);
  };

  const handleDownloadEdited = () => {
    if (isPdf || isDoc) {
      if (url) window.open(url, '_blank', 'noopener,noreferrer');
      return;
    }
    const canvas = canvasRef.current;
    if (!canvas) {
      if (url) window.open(url, '_blank', 'noopener,noreferrer');
      return;
    }
    try {
      if (sheetReady) { passportSheet().toBlob((blob) => saveBlob(blob, `8-photos-${(file.fileName || 'photo').replace(/\.[^.]+$/, '')}.jpg`), 'image/jpeg', 0.95); return; }
      canvas.toBlob((blob) => saveBlob(blob, `edited-${(file.fileName || 'image').replace(/\.[^.]+$/, '')}.jpg`), 'image/jpeg', 0.94);
    } catch {
      if (url) window.open(url, '_blank', 'noopener,noreferrer');
    }
  };

  // Eight photos of 35 x 45 mm on a 6 x 4 inch sheet, with thin lines to cut along.
  const passportSheet = () => {
    const s = document.createElement('canvas');
    s.width = 1800;
    s.height = 1200;
    const g = s.getContext('2d');
    g.fillStyle = '#fff';
    g.fillRect(0, 0, 1800, 1200);
    const w = 413;
    const h = 531;
    for (let i = 0; i < 8; i += 1) {
      const x = 38 + (i % 4) * (w + 24);
      const y = 56 + Math.floor(i / 4) * (h + 26);
      g.drawImage(canvasRef.current, x, y, w, h);
      g.strokeStyle = '#c9c9c9';
      g.strokeRect(x - 0.5, y - 0.5, w + 1, h + 1);
    }
    return s;
  };
  const sheetReady = ownerMode && isPassport && !isPdf && imgLoaded && cropPreset === 'passport';

  const handlePrintNow = () => {
    if (isPdf) {
      if (url) window.open(url, '_blank', 'noopener,noreferrer');
      return;
    }

    let imgDataUrl = url;
    try {
      if (sheetReady) { printImage(passportSheet().toDataURL('image/jpeg', 0.95), '8 passport photos', '152.4mm'); return; }
      if (canvasRef.current && imgLoaded) {
        imgDataUrl = canvasRef.current.toDataURL('image/jpeg', 0.95);
      }
    } catch {
      // Fallback to raw URL
    }

    printImage(imgDataUrl, file.fileName || 'Photo');
  };

  return (
    <div className="fixed inset-0 z-[98] flex flex-col bg-letter text-white">
      {/* Top Safe-Area Toolbar */}
      <header className="px-4 pb-3 pt-[max(12px,env(safe-area-inset-top))] border-b border-white/10 bg-letter flex items-center justify-between gap-2 shrink-0">
        <div className="min-w-0 flex items-center gap-2">
          <Eye className="w-4 h-4 text-mango shrink-0" />
          <div className="min-w-0">
            <p className="text-[15px] font-bold text-white truncate">
              {file?.fileName || 'Preview'}
            </p>
            <p className="num text-sm text-board">
              {isDoc ? 'Office file' : isPdf ? 'PDF' : ownerMode ? 'Photo' : 'Photo'}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {ownerMode && !isPdf && !isDoc && url && (
            <button
              type="button"
              onClick={() => setEditing((v) => !v)}
              className={`h-9 px-3 rounded-lg border text-[15px] font-bold inline-flex items-center gap-1.5 transition ${
                editing
                  ? 'border-mango bg-mango text-letter'
                  : 'border-mango/35 bg-mango/15 text-mango'
              }`}
            >
              <Crop className="w-3.5 h-3.5" />
              {editing ? 'Done' : 'Crop, light'}
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            aria-label="Close preview"
            className="h-9 w-9 rounded-lg border border-white/15 bg-white/10 flex items-center justify-center text-white"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </header>

      {/* Main Preview Canvas */}
      <div className="flex-1 overflow-auto flex items-center justify-center p-4 bg-letter">
        {loading ? (
          <div className="text-center space-y-2">
            <Loader2 className="w-8 h-8 animate-spin text-mango mx-auto" />
            <p className="text-[15px] num text-white/70">Loading preview…</p>
          </div>
        ) : error || !url ? (
          <p className="text-sm text-rose-300 text-center max-w-xs">{error || 'Preview unavailable'}</p>
        ) : isDoc ? (
          <p className="max-w-xs text-center text-white/85">Press Download and open this file on the computer to print it. Count the pages: if they are different, use Change price on the order.</p>
        ) : isPdf ? (
          <div className="w-full h-full flex flex-col items-center gap-3">
            {file?.range && <p className="num rounded-full bg-mango px-5 py-2 font-semibold text-letter">Print only pages {file.range}</p>}
            {isApp() ? <p className="flex flex-1 items-center text-center text-white/80">PDF opens in your phone's PDF viewer.<br />Print it from there.</p> : <iframe
              src={url}
              title={file?.fileName || 'PDF Preview'}
              className="w-full flex-1 min-h-[60vh] rounded-2xl border border-white/10 bg-white"
            />}
            <a
              href={url}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 rounded-lg border border-board/35 bg-board/15 px-4 py-2 text-[15px] font-bold text-board"
            >
              <ExternalLink className="w-3.5 h-3.5" />
              Open Full PDF in Viewer
            </a>
          </div>
        ) : (
          <div className="relative flex items-center justify-center max-w-full max-h-full">
            {/* Hidden CORS-safe image element feeding the canvas */}
            <img
              ref={imgRef}
              src={url}
              crossOrigin="anonymous"
              alt={file?.fileName || 'Preview'}
              onLoad={() => setImgLoaded(true)}
              onError={() => {
                // Fallback direct display if CORS blocks canvas read
                setImgLoaded(false);
              }}
              className={imgLoaded ? 'hidden' : 'max-w-full max-h-[65vh] rounded-lg object-contain'}
            />
            {imgLoaded && (
              <canvas
                ref={canvasRef}
                className="max-w-full max-h-[60vh] sm:max-h-[66vh] rounded-lg border border-white/15  object-contain bg-white"
              />
            )}
          </div>
        )}
      </div>

      {/* Owner Basic Image Edit Controls (Rotate, Crop, Trim, B&W Scan, Brightness/Contrast) */}
      {ownerMode && !isPdf && editing && imgLoaded && (
        <div className="border-t border-white/10 bg-letter px-4 py-3 space-y-3 max-h-[38vh] overflow-y-auto">
          {/* Rotate & B&W Filter Row */}
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setRotation((r) => (r + 270) % 360)}
              className="rounded-lg border border-white/10 bg-white/10 px-3 py-2 text-[15px] font-bold inline-flex items-center gap-1"
            >
              <RotateCcw className="w-3.5 h-3.5" /> -90°
            </button>
            <button
              type="button"
              onClick={() => setRotation((r) => (r + 90) % 360)}
              className="rounded-lg border border-white/10 bg-white/10 px-3 py-2 text-[15px] font-bold inline-flex items-center gap-1"
            >
              <RotateCw className="w-3.5 h-3.5" /> +90°
            </button>
            <button
              type="button"
              onClick={() => setBwMode((v) => !v)}
              className={`rounded-lg border px-3 py-2 text-[15px] font-bold transition ${
                bwMode
                  ? 'border-white bg-white text-letter'
                  : 'border-white/10 bg-white/10 text-white'
              }`}
            >
              Black &amp; white
            </button>
            <button
              type="button"
              onClick={() => {
                setBwMode(true);
                setContrast(145);
                setBrightness(108);
              }}
              className="rounded-lg border border-board/35 bg-board/15 px-3 py-2 text-[15px] font-bold text-board"
            >
              Clean up scan
            </button>
            <button
              type="button"
              onClick={handleReset}
              className="ml-auto rounded-lg border border-white/10 bg-white/10 px-3 py-2 text-[15px] font-semibold text-mango"
            >
              Reset
            </button>
          </div>

          {/* Crop Ratio Presets */}
          <div>
            <p className="text-sm text-white/55 mb-1.5">
              Crop Ratio
            </p>
            <div className="flex flex-wrap gap-1.5">
              {CROP_PRESETS.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => setCropPreset(p.id)}
                  className={`rounded-lg border px-2.5 py-1.5 num text-sm font-bold ${
                    cropPreset === p.id
                      ? 'border-mango bg-mango/20 text-mango'
                      : 'border-white/10 bg-white/10 text-white/70'
                  }`}
                >
                  {p.label}
                </button>
              ))}
            </div>
          </div>

          {/* Sliders */}
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 text-sm num text-white/75">
            <label className="space-y-1">
              <span className="flex items-center gap-1">
                <SlidersHorizontal className="w-3 h-3 text-mango" /> Brightness {brightness}%
              </span>
              <input
                type="range"
                min="60"
                max="160"
                value={brightness}
                onChange={(e) => setBrightness(Number(e.target.value))}
                className="w-full accent-mango"
              />
            </label>
            <label className="space-y-1">
              <span>Contrast {contrast}%</span>
              <input
                type="range"
                min="60"
                max="200"
                value={contrast}
                onChange={(e) => setContrast(Number(e.target.value))}
                className="w-full accent-mango"
              />
            </label>
            <label className="space-y-1">
              <span>Trim Top {trimTop}%</span>
              <input
                type="range"
                min="0"
                max="35"
                value={trimTop}
                onChange={(e) => setTrimTop(Number(e.target.value))}
                className="w-full accent-mango"
              />
            </label>
            <label className="space-y-1">
              <span>Trim Bottom {trimBottom}%</span>
              <input
                type="range"
                min="0"
                max="35"
                value={trimBottom}
                onChange={(e) => setTrimBottom(Number(e.target.value))}
                className="w-full accent-mango"
              />
            </label>
            <label className="space-y-1">
              <span>Trim Left {trimLeft}%</span>
              <input
                type="range"
                min="0"
                max="35"
                value={trimLeft}
                onChange={(e) => setTrimLeft(Number(e.target.value))}
                className="w-full accent-mango"
              />
            </label>
            <label className="space-y-1">
              <span>Trim Right {trimRight}%</span>
              <input
                type="range"
                min="0"
                max="35"
                value={trimRight}
                onChange={(e) => setTrimRight(Number(e.target.value))}
                className="w-full accent-mango"
              />
            </label>
          </div>
        </div>
      )}

      {/* Bottom Action Bar */}
      <footer className="safe-b px-4 pt-3 border-t border-white/10 bg-letter flex items-center gap-2.5 shrink-0">
        {url && (
          <button
            type="button"
            onClick={handleDownloadEdited}
            className="flex-1 h-11 rounded-lg border border-board/35 bg-board/15 text-board text-[15px] font-bold inline-flex items-center justify-center gap-1.5"
          >
            <Download className="w-4 h-4" />
            {ownerMode && !isPdf && (rotation || bwMode || cropPreset !== 'full' || brightness !== 100 || contrast !== 100 || trimTop || trimBottom || trimLeft || trimRight)
              ? (sheetReady ? 'Save 8-photo sheet' : 'Save Edited')
              : 'Download'}
          </button>
        )}
        {ownerMode && url && !isDoc && (
          <button
            type="button"
            onClick={handlePrintNow}
            className="flex-1 h-11 rounded-lg bg-mango text-letter text-[15px] font-bold inline-flex items-center justify-center gap-1.5"
          >
            <Printer className="w-4 h-4" />
            {isPdf ? 'Open & Print PDF' : sheetReady ? 'Print 8 photos' : 'Print'}
          </button>
        )}
        {!ownerMode && (
          <button
            type="button"
            onClick={onClose}
            className="flex-1 h-11 rounded-lg bg-mango text-letter text-[15px] font-bold"
          >
            Close Preview
          </button>
        )}
      </footer>
    </div>
  );
}
