import React, { useEffect, useRef, useState } from 'react';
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
  const [cropPreset, setCropPreset] = useState('full');
  const [trimTop, setTrimTop] = useState(0);
  const [trimBottom, setTrimBottom] = useState(0);
  const [trimLeft, setTrimLeft] = useState(0);
  const [trimRight, setTrimRight] = useState(0);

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
    getSignedDownloadUrl(file.storagePath)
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
    if (isPdf) {
      if (url) window.open(url, '_blank', 'noopener,noreferrer');
      return;
    }
    const canvas = canvasRef.current;
    if (!canvas) {
      if (url) window.open(url, '_blank', 'noopener,noreferrer');
      return;
    }
    try {
      const dataUrl = canvas.toDataURL('image/jpeg', 0.94);
      const a = document.createElement('a');
      a.href = dataUrl;
      a.download = `edited-${(file.fileName || 'image').replace(/\.[^.]+$/, '')}.jpg`;
      a.click();
    } catch {
      if (url) window.open(url, '_blank', 'noopener,noreferrer');
    }
  };

  const handlePrintNow = () => {
    if (isPdf) {
      if (url) window.open(url, '_blank', 'noopener,noreferrer');
      return;
    }

    let imgDataUrl = url;
    try {
      if (canvasRef.current && imgLoaded) {
        imgDataUrl = canvasRef.current.toDataURL('image/jpeg', 0.95);
      }
    } catch {
      // Fallback to raw URL
    }

    const win = window.open('', '_blank');
    if (!win) {
      window.print();
      return;
    }
    win.document.write(`
      <!doctype html>
      <html>
        <head>
          <title>Print - ${file.fileName || 'Document'}</title>
          <style>
            @page { margin: 8mm; }
            body { margin: 0; display: flex; justify-content: center; align-items: center; min-height: 100vh; background: #fff; }
            img { max-width: 100%; max-height: 100vh; object-fit: contain; }
          </style>
        </head>
        <body>
          <img src="${imgDataUrl}" onload="setTimeout(function(){ window.print(); }, 250);" />
        </body>
      </html>
    `);
    win.document.close();
  };

  return (
    <div className="fixed inset-0 z-[98] flex flex-col bg-[#040D13]/98 text-ivory-50">
      {/* Top Safe-Area Toolbar */}
      <header className="safe-pt px-4 pb-3 border-b border-white/10 bg-[#061A20] flex items-center justify-between gap-2 shrink-0">
        <div className="min-w-0 flex items-center gap-2">
          <Eye className="w-4 h-4 text-gold-400 shrink-0" />
          <div className="min-w-0">
            <p className="text-xs sm:text-sm font-bold text-ivory-50 truncate">
              {file?.fileName || 'Preview'}
            </p>
            <p className="font-mono text-[10px] text-tealbrand-400">
              {isPdf ? 'PDF Document' : ownerMode ? 'Image Preview & Editor' : 'Image Preview'}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {ownerMode && !isPdf && url && (
            <button
              type="button"
              onClick={() => setEditing((v) => !v)}
              className={`h-9 px-3 rounded-xl border text-xs font-bold inline-flex items-center gap-1.5 transition ${
                editing
                  ? 'border-gold-400 bg-gold-400 text-navy-950'
                  : 'border-gold-400/35 bg-gold-500/15 text-gold-200'
              }`}
            >
              <Crop className="w-3.5 h-3.5" />
              {editing ? 'Done' : 'Edit / Crop'}
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            aria-label="Close preview"
            className="h-9 w-9 rounded-xl border border-white/15 bg-navy-950/70 flex items-center justify-center text-ivory-100"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </header>

      {/* Main Preview Canvas */}
      <div className="flex-1 overflow-auto flex items-center justify-center p-4 bg-[#030A0F]">
        {loading ? (
          <div className="text-center space-y-2">
            <Loader2 className="w-8 h-8 animate-spin text-gold-400 mx-auto" />
            <p className="text-xs font-mono text-ivory-200/70">Loading preview…</p>
          </div>
        ) : error || !url ? (
          <p className="text-sm text-rose-300 text-center max-w-xs">{error || 'Preview unavailable'}</p>
        ) : isPdf ? (
          <div className="w-full h-full flex flex-col items-center gap-3">
            <iframe
              src={url}
              title={file?.fileName || 'PDF Preview'}
              className="w-full flex-1 min-h-[60vh] rounded-2xl border border-white/10 bg-white"
            />
            <a
              href={url}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 rounded-xl border border-tealbrand-400/35 bg-tealbrand-500/15 px-4 py-2 text-xs font-bold text-tealbrand-400"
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
              className={imgLoaded ? 'hidden' : 'max-w-full max-h-[65vh] rounded-xl object-contain'}
            />
            {imgLoaded && (
              <canvas
                ref={canvasRef}
                className="max-w-full max-h-[60vh] sm:max-h-[66vh] rounded-xl border border-white/15 shadow-2xl object-contain bg-white"
              />
            )}
          </div>
        )}
      </div>

      {/* Owner Basic Image Edit Controls (Rotate, Crop, Trim, B&W Scan, Brightness/Contrast) */}
      {ownerMode && !isPdf && editing && imgLoaded && (
        <div className="border-t border-white/10 bg-[#071D23] px-4 py-3 space-y-3 max-h-[38vh] overflow-y-auto">
          {/* Rotate & B&W Filter Row */}
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setRotation((r) => (r + 270) % 360)}
              className="rounded-xl border border-white/10 bg-navy-950/80 px-3 py-2 text-xs font-bold inline-flex items-center gap-1"
            >
              <RotateCcw className="w-3.5 h-3.5" /> -90°
            </button>
            <button
              type="button"
              onClick={() => setRotation((r) => (r + 90) % 360)}
              className="rounded-xl border border-white/10 bg-navy-950/80 px-3 py-2 text-xs font-bold inline-flex items-center gap-1"
            >
              <RotateCw className="w-3.5 h-3.5" /> +90°
            </button>
            <button
              type="button"
              onClick={() => setBwMode((v) => !v)}
              className={`rounded-xl border px-3 py-2 text-xs font-bold transition ${
                bwMode
                  ? 'border-ivory-50 bg-ivory-50 text-navy-950'
                  : 'border-white/10 bg-navy-950/80 text-ivory-200'
              }`}
            >
              B&amp;W Scan
            </button>
            <button
              type="button"
              onClick={() => {
                setBwMode(true);
                setContrast(145);
                setBrightness(108);
              }}
              className="rounded-xl border border-tealbrand-400/35 bg-tealbrand-500/15 px-3 py-2 text-xs font-bold text-tealbrand-400"
            >
              Auto Clear Doc
            </button>
            <button
              type="button"
              onClick={handleReset}
              className="ml-auto rounded-xl border border-white/10 bg-navy-950/80 px-3 py-2 text-xs font-semibold text-gold-300"
            >
              Reset
            </button>
          </div>

          {/* Crop Ratio Presets */}
          <div>
            <p className="font-mono text-[9px] uppercase tracking-widest text-ivory-200/55 mb-1.5">
              Crop Ratio
            </p>
            <div className="flex flex-wrap gap-1.5">
              {CROP_PRESETS.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => setCropPreset(p.id)}
                  className={`rounded-lg border px-2.5 py-1.5 font-mono text-[10px] font-bold ${
                    cropPreset === p.id
                      ? 'border-gold-400 bg-gold-500/20 text-gold-200'
                      : 'border-white/10 bg-navy-950/70 text-ivory-200/70'
                  }`}
                >
                  {p.label}
                </button>
              ))}
            </div>
          </div>

          {/* Sliders */}
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 text-[10px] font-mono text-ivory-200/75">
            <label className="space-y-1">
              <span className="flex items-center gap-1">
                <SlidersHorizontal className="w-3 h-3 text-gold-400" /> Brightness {brightness}%
              </span>
              <input
                type="range"
                min="60"
                max="160"
                value={brightness}
                onChange={(e) => setBrightness(Number(e.target.value))}
                className="w-full accent-[#F5B335]"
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
                className="w-full accent-[#22C55E]"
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
                className="w-full accent-[#14B8A6]"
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
                className="w-full accent-[#14B8A6]"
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
                className="w-full accent-[#14B8A6]"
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
                className="w-full accent-[#14B8A6]"
              />
            </label>
          </div>
        </div>
      )}

      {/* Bottom Action Bar */}
      <footer className="safe-pb px-4 pt-3 border-t border-white/10 bg-[#061A20] flex items-center gap-2.5 shrink-0">
        {url && (
          <button
            type="button"
            onClick={handleDownloadEdited}
            className="flex-1 h-11 rounded-xl border border-tealbrand-400/35 bg-tealbrand-500/15 text-tealbrand-400 text-xs sm:text-sm font-bold inline-flex items-center justify-center gap-1.5"
          >
            <Download className="w-4 h-4" />
            {ownerMode && !isPdf && (rotation || bwMode || cropPreset !== 'full' || brightness !== 100 || contrast !== 100 || trimTop || trimBottom || trimLeft || trimRight)
              ? 'Save Edited'
              : 'Download'}
          </button>
        )}
        {ownerMode && url && (
          <button
            type="button"
            onClick={handlePrintNow}
            className="flex-1 h-11 rounded-xl bg-gradient-to-r from-gold-400 to-brandgreen-500 text-navy-950 text-xs sm:text-sm font-extrabold inline-flex items-center justify-center gap-1.5"
          >
            <Printer className="w-4 h-4" />
            {isPdf ? 'Open & Print PDF' : 'Print Now'}
          </button>
        )}
        {!ownerMode && (
          <button
            type="button"
            onClick={onClose}
            className="flex-1 h-11 rounded-xl bg-gold-400 text-navy-950 text-xs sm:text-sm font-extrabold"
          >
            Close Preview
          </button>
        )}
      </footer>
    </div>
  );
}
