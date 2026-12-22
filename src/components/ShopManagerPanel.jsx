import React, { useEffect, useState } from 'react';
import {
  CheckCircle2,
  Eye,
  EyeOff,
  Loader2,
  Lock,
  Megaphone,
  Plus,
  Save,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { saveShopSettings } from '../lib/supabase';

export default function ShopManagerPanel({ settings, onSaved }) {
  const [draft, setDraft] = useState(settings);
  const [saving, setSaving] = useState(false);
  const [savedMsg, setSavedMsg] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  // Quick-add forms
  const [newSizeLabel, setNewSizeLabel] = useState('');
  const [newSizeBw, setNewSizeBw] = useState('5');
  const [newSizeColorText, setNewSizeColorText] = useState('10');
  const [newSizeColorPhoto, setNewSizeColorPhoto] = useState('15');
  const [newSizeBwOnly, setNewSizeBwOnly] = useState(false);

  const [newAddonLabel, setNewAddonLabel] = useState('');
  const [newAddonPrice, setNewAddonPrice] = useState('20');
  const [newAddonPer, setNewAddonPer] = useState('copy');

  useEffect(() => {
    setDraft(settings);
  }, [settings]);

  const updateSize = (id, patch) => {
    setDraft((prev) => ({
      ...prev,
      paperSizes: prev.paperSizes.map((s) => (s.id === id ? { ...s, ...patch } : s)),
    }));
  };

  const removeSize = (id) => {
    if (draft.paperSizes.length <= 1) return;
    setDraft((prev) => ({
      ...prev,
      paperSizes: prev.paperSizes.filter((s) => s.id !== id),
    }));
  };

  const handleAddSize = () => {
    const label = newSizeLabel.trim();
    if (!label) return;
    const id = label.replace(/[^a-zA-Z0-9]+/g, '-') + '-' + Date.now().toString(36).slice(-3);
    setDraft((prev) => ({
      ...prev,
      paperSizes: [
        ...prev.paperSizes,
        {
          id,
          label,
          dims: newSizeBwOnly ? 'B&W Only' : 'Custom service',
          bwRate: Number(newSizeBw) || 0,
          bwBulkRate50: Number(newSizeBw) || 0,
          colorTextRate: newSizeBwOnly ? Number(newSizeBw) || 0 : Number(newSizeColorText) || 0,
          colorPhotoRate: newSizeBwOnly ? Number(newSizeBw) || 0 : Number(newSizeColorPhoto) || 0,
          bwOnly: newSizeBwOnly,
          active: true,
        },
      ],
    }));
    setNewSizeLabel('');
  };

  const updateAddon = (id, patch) => {
    setDraft((prev) => ({
      ...prev,
      addOns: prev.addOns.map((a) => (a.id === id ? { ...a, ...patch } : a)),
    }));
  };

  const removeAddon = (id) => {
    if (id === 'none') return;
    setDraft((prev) => ({
      ...prev,
      addOns: prev.addOns.filter((a) => a.id !== id),
    }));
  };

  const handleAddAddon = () => {
    const label = newAddonLabel.trim();
    if (!label) return;
    const id = 'addon-' + Date.now().toString(36);
    setDraft((prev) => ({
      ...prev,
      addOns: [
        ...prev.addOns,
        {
          id,
          label,
          price: Number(newAddonPrice) || 0,
          per: newAddonPer,
          active: true,
        },
      ],
    }));
    setNewAddonLabel('');
  };

  const handleSave = async () => {
    setSaving(true);
    setSavedMsg('');
    setErrorMsg('');
    const { data, error } = await saveShopSettings(draft);
    setSaving(false);
    if (error) {
      setErrorMsg(`Save failed: ${error}`);
      return;
    }
    if (data) {
      onSaved(data);
      setSavedMsg('Live updated! Customer app changed instantly.');
      setTimeout(() => setSavedMsg(''), 3500);
    }
  };

  return (
    <div className="space-y-4">
      {/* Top Save Bar */}
      <div className="rounded-3xl border border-tealbrand-400/25 bg-[#082027] p-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="font-display text-base sm:text-lg font-bold text-ivory-50">
            Live Shop Control Center
          </h3>
          <p className="text-xs text-ivory-200/60">
            Any change you save here updates the Customer App in real time!
          </p>
        </div>

        <button
          type="button"
          onClick={handleSave}
          disabled={saving}
          className="inline-flex items-center gap-2 rounded-2xl bg-gradient-to-r from-gold-400 to-brandgreen-500 px-5 py-2.5 text-xs sm:text-sm font-extrabold text-navy-950 shadow-gold active:scale-95 transition disabled:opacity-50"
        >
          {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
          {saving ? 'Saving Live…' : 'Save & Push Live'}
        </button>
      </div>

      {savedMsg && (
        <div className="rounded-2xl border border-brandgreen-400/40 bg-brandgreen-500/15 px-4 py-2.5 text-xs font-bold text-brandgreen-300 flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          {savedMsg}
        </div>
      )}
      {errorMsg && (
        <div className="rounded-2xl border border-rose-400/40 bg-rose-500/15 px-4 py-2.5 text-xs font-bold text-rose-700">
          {errorMsg}
        </div>
      )}

      {/* 1. Shop Status, Announcement Banner, Promo Badge & PIN */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="rounded-3xl border border-white/10 bg-[#082027] p-4 sm:p-5 space-y-3.5">
          <p className="font-mono text-[10px] uppercase tracking-widest text-gold-400 flex items-center gap-1.5">
            <Megaphone className="w-3.5 h-3.5" /> Shop Status &amp; Notice
          </p>

          <div className="grid grid-cols-3 gap-1.5">
            {[
              { id: 'auto', label: 'Auto (10–11:30)' },
              { id: 'open', label: 'Force Open' },
              { id: 'closed', label: 'Force Closed' },
            ].map((st) => (
              <button
                key={st.id}
                type="button"
                onClick={() => setDraft((p) => ({ ...p, forceStatus: st.id }))}
                className={`rounded-xl border py-2 px-2 text-[11px] font-bold transition ${
                  draft.forceStatus === st.id
                    ? st.id === 'closed'
                      ? 'border-rose-400 bg-rose-500 text-white'
                      : 'border-brandgreen-400 bg-brandgreen-500 text-navy-950'
                    : 'border-white/10 bg-navy-950/60 text-ivory-200/70'
                }`}
              >
                {st.label}
              </button>
            ))}
          </div>

          <div>
            <label className="block text-[11px] font-semibold text-ivory-200/70 mb-1">
              Top Announcement Banner (Optional)
            </label>
            <input
              type="text"
              value={draft.announcement}
              onChange={(e) => setDraft((p) => ({ ...p, announcement: e.target.value }))}
              placeholder="e.g. Today lunch break 2–3 PM / Sunday special offer!"
              className="w-full rounded-xl border border-white/10 bg-navy-950/70 px-3 py-2.5 text-xs text-ivory-50"
            />
          </div>

          <div>
            <label className="block text-[11px] font-semibold text-ivory-200/70 mb-1">
              Hero Promo Badge Text
            </label>
            <input
              type="text"
              value={draft.promoBadge}
              onChange={(e) => setDraft((p) => ({ ...p, promoBadge: e.target.value }))}
              placeholder="50+ A4 B&W = ₹1.5 / PAGE"
              className="w-full rounded-xl border border-white/10 bg-navy-950/70 px-3 py-2.5 text-xs text-ivory-50"
            />
          </div>
        </div>

        <div className="rounded-3xl border border-white/10 bg-[#082027] p-4 sm:p-5 space-y-3.5">
          <p className="font-mono text-[10px] uppercase tracking-widest text-tealbrand-400 flex items-center gap-1.5">
            <Sparkles className="w-3.5 h-3.5" /> Bulk Offer &amp; Owner PIN
          </p>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] font-semibold text-ivory-200/70 mb-1">
                Min Pages for Offer
              </label>
              <input
                type="number"
                min="1"
                value={draft.bulkThreshold}
                onChange={(e) => setDraft((p) => ({ ...p, bulkThreshold: e.target.value }))}
                className="w-full rounded-xl border border-white/10 bg-navy-950/70 px-3 py-2.5 font-mono text-sm font-bold text-ivory-50"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-ivory-200/70 mb-1">
                Offer Rate (₹/page)
              </label>
              <input
                type="number"
                step="0.25"
                min="0"
                value={draft.bulkRate}
                onChange={(e) => setDraft((p) => ({ ...p, bulkRate: e.target.value }))}
                className="w-full rounded-xl border border-white/10 bg-navy-950/70 px-3 py-2.5 font-mono text-sm font-bold text-ivory-50"
              />
            </div>
          </div>

          <div>
            <label className="block text-[11px] font-semibold text-ivory-200/70 mb-1 flex items-center gap-1">
              <Lock className="w-3 h-3 text-gold-400" /> Owner App Login PIN (4 digits)
            </label>
            <input
              type="text"
              inputMode="numeric"
              maxLength={4}
              value={draft.ownerPin}
              onChange={(e) =>
                setDraft((p) => ({ ...p, ownerPin: e.target.value.replace(/\D/g, '').slice(0, 4) }))
              }
              className="w-full rounded-xl border border-white/10 bg-navy-950/70 px-3 py-2.5 font-mono text-sm font-bold tracking-[0.3em] text-ivory-50"
            />
          </div>
        </div>
      </div>

      {/* 2. Manage Print Services & Paper Sizes (Edit / Hide / Add / Remove) */}
      <div className="rounded-3xl border border-white/10 bg-[#082027] p-4 sm:p-5 space-y-3.5">
        <p className="font-mono text-[10px] uppercase tracking-widest text-gold-400">
          Print Services &amp; Rates (Changes Sync to Customer App!)
        </p>

        <div className="space-y-3">
          {draft.paperSizes.map((sz) => (
            <div
              key={sz.id}
              className={`rounded-2xl border p-3.5 space-y-2.5 ${
                sz.active === false
                  ? 'border-slate-300 opacity-60 bg-navy-950/40'
                  : 'border-white/10 bg-navy-950/60'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <input
                  type="text"
                  value={sz.label}
                  onChange={(e) => updateSize(sz.id, { label: e.target.value })}
                  className="font-display font-bold text-sm rounded-lg border border-white/10 px-2.5 py-1.5 w-40"
                />
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => updateSize(sz.id, { active: sz.active === false })}
                    title={sz.active === false ? 'Show in Customer App' : 'Hide from Customer App'}
                    className="h-8 w-8 rounded-lg border border-white/10 flex items-center justify-center text-tealbrand-400"
                  >
                    {sz.active === false ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                  {draft.paperSizes.length > 1 && (
                    <button
                      type="button"
                      onClick={() => removeSize(sz.id)}
                      title="Remove service"
                      className="h-8 w-8 rounded-lg border border-white/10 flex items-center justify-center text-rose-500"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-3 gap-2 text-[10px]">
                <label className="space-y-0.5">
                  <span className="font-mono text-ivory-200/60">
                    {sz.flatPerCopy ? 'Flat ₹' : 'B&W ₹'}
                  </span>
                  <input
                    type="number"
                    step="0.5"
                    value={sz.bwRate}
                    onChange={(e) => updateSize(sz.id, { bwRate: Number(e.target.value) })}
                    className="w-full rounded-lg border border-white/10 px-2 py-1.5 font-mono font-bold text-xs"
                  />
                </label>
                {!sz.bwOnly && !sz.flatPerCopy && (
                  <>
                    <label className="space-y-0.5">
                      <span className="font-mono text-ivory-200/60">Color Text ₹</span>
                      <input
                        type="number"
                        step="0.5"
                        value={sz.colorTextRate}
                        onChange={(e) => updateSize(sz.id, { colorTextRate: Number(e.target.value) })}
                        className="w-full rounded-lg border border-white/10 px-2 py-1.5 font-mono font-bold text-xs"
                      />
                    </label>
                    <label className="space-y-0.5">
                      <span className="font-mono text-ivory-200/60">Color Photo ₹</span>
                      <input
                        type="number"
                        step="0.5"
                        value={sz.colorPhotoRate}
                        onChange={(e) =>
                          updateSize(sz.id, { colorPhotoRate: Number(e.target.value) })
                        }
                        className="w-full rounded-lg border border-white/10 px-2 py-1.5 font-mono font-bold text-xs"
                      />
                    </label>
                  </>
                )}
              </div>

              <div className="flex items-center gap-3 text-[11px]">
                <label className="inline-flex items-center gap-1.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={Boolean(sz.bwOnly)}
                    onChange={(e) => updateSize(sz.id, { bwOnly: e.target.checked })}
                  />
                  <span>B&amp;W Only</span>
                </label>
                <label className="inline-flex items-center gap-1.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={Boolean(sz.flatPerCopy)}
                    onChange={(e) => updateSize(sz.id, { flatPerCopy: e.target.checked })}
                  />
                  <span>Flat rate per sheet</span>
                </label>
              </div>
            </div>
          ))}
        </div>

        {/* Add New Custom Service Form */}
        <div className="rounded-2xl border-2 border-dashed border-tealbrand-400/35 p-3.5 space-y-2.5">
          <p className="font-mono text-[10px] uppercase tracking-widest text-tealbrand-400 flex items-center gap-1">
            <Plus className="w-3.5 h-3.5" /> Add New Print Service / Size
          </p>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            <input
              type="text"
              value={newSizeLabel}
              onChange={(e) => setNewSizeLabel(e.target.value)}
              placeholder="e.g. Bond Paper / Legal"
              className="col-span-2 sm:col-span-1 rounded-xl border border-white/10 px-3 py-2 text-xs"
            />
            <input
              type="number"
              value={newSizeBw}
              onChange={(e) => setNewSizeBw(e.target.value)}
              placeholder="B&W ₹"
              className="rounded-xl border border-white/10 px-3 py-2 text-xs font-mono"
            />
            <input
              type="number"
              value={newSizeColorText}
              disabled={newSizeBwOnly}
              onChange={(e) => setNewSizeColorText(e.target.value)}
              placeholder="Color Text ₹"
              className="rounded-xl border border-white/10 px-3 py-2 text-xs font-mono disabled:opacity-40"
            />
            <input
              type="number"
              value={newSizeColorPhoto}
              disabled={newSizeBwOnly}
              onChange={(e) => setNewSizeColorPhoto(e.target.value)}
              placeholder="Color Photo ₹"
              className="rounded-xl border border-white/10 px-3 py-2 text-xs font-mono disabled:opacity-40"
            />
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <label className="inline-flex items-center gap-1.5 text-xs cursor-pointer">
              <input
                type="checkbox"
                checked={newSizeBwOnly}
                onChange={(e) => setNewSizeBwOnly(e.target.checked)}
              />
              <span>B&amp;W Only</span>
            </label>
            <button
              type="button"
              onClick={handleAddSize}
              className="rounded-xl bg-tealbrand-600 px-4 py-2 text-xs font-bold !text-white inline-flex items-center gap-1"
            >
              <Plus className="w-3.5 h-3.5" /> Add Service
            </button>
          </div>
        </div>
      </div>

      {/* 3. Manage Lamination & Add-Ons */}
      <div className="rounded-3xl border border-white/10 bg-[#082027] p-4 sm:p-5 space-y-3">
        <p className="font-mono text-[10px] uppercase tracking-widest text-tealbrand-400">
          Lamination &amp; Extra Add-ons
        </p>

        <div className="space-y-2">
          {draft.addOns
            .filter((a) => a.id !== 'none')
            .map((a) => (
              <div
                key={a.id}
                className="flex flex-wrap items-center gap-2 rounded-xl border border-white/10 bg-navy-950/60 p-2.5"
              >
                <input
                  type="text"
                  value={a.label}
                  onChange={(e) => updateAddon(a.id, { label: e.target.value })}
                  className="flex-1 min-w-[130px] rounded-lg border border-white/10 px-2.5 py-1.5 text-xs font-bold"
                />
                <input
                  type="number"
                  value={a.price}
                  onChange={(e) => updateAddon(a.id, { price: Number(e.target.value) })}
                  className="w-16 rounded-lg border border-white/10 px-2 py-1.5 font-mono text-xs font-bold"
                />
                <select
                  value={a.per}
                  onChange={(e) => updateAddon(a.id, { per: e.target.value })}
                  className="rounded-lg border border-white/10 px-2 py-1.5 text-xs"
                >
                  <option value="sheet">/ sheet</option>
                  <option value="copy">/ copy</option>
                </select>
                <button
                  type="button"
                  onClick={() => updateAddon(a.id, { active: a.active === false })}
                  className="h-8 w-8 rounded-lg border border-white/10 flex items-center justify-center text-tealbrand-400"
                >
                  {a.active === false ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                </button>
                <button
                  type="button"
                  onClick={() => removeAddon(a.id)}
                  className="h-8 w-8 rounded-lg border border-white/10 flex items-center justify-center text-rose-500"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
        </div>

        {/* Add New Add-On */}
        <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-white/10">
          <input
            type="text"
            value={newAddonLabel}
            onChange={(e) => setNewAddonLabel(e.target.value)}
            placeholder="e.g. Spiral Binding"
            className="flex-1 min-w-[130px] rounded-xl border border-white/10 px-3 py-2 text-xs"
          />
          <input
            type="number"
            value={newAddonPrice}
            onChange={(e) => setNewAddonPrice(e.target.value)}
            placeholder="₹"
            className="w-16 rounded-xl border border-white/10 px-2.5 py-2 text-xs font-mono"
          />
          <select
            value={newAddonPer}
            onChange={(e) => setNewAddonPer(e.target.value)}
            className="rounded-xl border border-white/10 px-2 py-2 text-xs"
          >
            <option value="copy">/ copy</option>
            <option value="sheet">/ sheet</option>
          </select>
          <button
            type="button"
            onClick={handleAddAddon}
            className="rounded-xl bg-tealbrand-600 px-3.5 py-2 text-xs font-bold !text-white"
          >
            + Add
          </button>
        </div>
      </div>
    </div>
  );
}
