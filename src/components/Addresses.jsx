import React, { Suspense, lazy, useState } from 'react';
import { Building2, House, Trash2 } from 'lucide-react';
import { Labelled, Modal } from '../ui';
import { kmFromShop } from '../lib/delivery';
import { KINDS } from '../lib/places';

const MapPicker = lazy(() => import('./MapPicker'));
export const kindName = (L, k) => (k === 'office' ? L('Office', 'ऑफ़िस') : L('Home', 'घर'));
export const KindIcon = ({ kind, size = 20 }) => (kind === 'office' ? <Building2 size={size} /> : <House size={size} />);

/* Shop tab: Home and Office, one of them used first at checkout. */
export default function Addresses({ L, places, onSave, maxKm, bare }) {
  const [edit, setEdit] = useState(null);
  const both = KINDS.every((k) => places[k]);
  return (
    <section className={bare ? "" : "panel p-4"}>
      {!bare && <h2 className="text-xl">{L('My addresses', 'मेरे पते')}</h2>}
      <p className="mt-0.5 text-[15px] text-soft">{L('For home delivery, so you never type it again.', 'होम डिलीवरी के लिए, ताकि बार-बार न लिखना पड़े।')}</p>
      {KINDS.map((k) => (
        <div key={k} className="mt-3 rounded-[22px] bg-tint p-3">
          <div className="flex items-center gap-3">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-paper"><KindIcon kind={k} /></span>
            <div className="min-w-0 flex-1"><p className="font-semibold">{kindName(L, k)}</p>
              {places[k] && <p className="line-clamp-2 break-words text-[15px] text-soft" dir="auto">{places[k].address}</p>}</div>
            <button type="button" onClick={() => setEdit(k)} aria-label={`${kindName(L, k)}: ${places[k] ? L('Change', 'बदलें') : L('Add', 'जोड़ें')}`} className="min-h-[44px] shrink-0 px-2 font-semibold underline underline-offset-4">{places[k] ? L('Change', 'बदलें') : L('Add', 'जोड़ें')}</button>
          </div>
          {both && (
            <button type="button" role="radio" aria-checked={places.main === k} onClick={() => onSave({ ...places, main: k })} className="mt-1 flex min-h-[44px] w-full items-center gap-2.5 ps-3 text-start text-[15px] font-medium">
              <span className={`flex h-5 w-5 items-center justify-center rounded-full border-2 ${places.main === k ? 'border-act' : 'border-soft'}`}>{places.main === k && <span className="h-2.5 w-2.5 rounded-full bg-act" />}</span>
              {places.main === k ? L('Used first when you order', 'ऑर्डर में पहले यही आएगा') : L('Use this first', 'पहले यह रखें')}
            </button>
          )}
        </div>
      ))}
      {edit && <Editor L={L} kind={edit} value={places[edit]} maxKm={maxKm} onClose={() => setEdit(null)}
        onSave={(p) => { const next = { ...places, [edit]: p }; if (!next[next.main]) next.main = edit; onSave(next); setEdit(null); }}
        onDelete={() => { const { [edit]: gone, ...next } = places; if (next.main === edit) next.main = KINDS.find((k) => next[k]) || 'home'; onSave(next); setEdit(null); }} />}
    </section>
  );
}

function Editor({ L, kind, value, maxKm, onClose, onSave, onDelete }) {
  const [spot, setSpot] = useState(value ? { lat: value.lat, lng: value.lng } : null);
  const [address, setAddress] = useState(value?.address || '');
  const [errs, setErrs] = useState({});
  const km = spot ? kmFromShop(spot.lat, spot.lng) : 0;
  const save = () => {
    const e = {};
    if (!spot) e.spot = L('Search a place or move the map first.', 'पहले जगह खोजें या मैप खिसकाएँ।');
    if (address.trim().length < 8) e.address = L('Write your house number, street and a landmark.', 'घर नंबर, गली और पास की कोई पहचान लिखें।');
    setErrs(e);
    if (!Object.keys(e).length) onSave({ ...spot, address: address.trim() });
  };
  return (
    <Modal title={kindName(L, kind)} onClose={onClose} footer={
      <div className="flex gap-3">
        {value && <button type="button" onClick={onDelete} className="btn-line" aria-label={L('Delete this address', 'यह पता हटाएँ')}><Trash2 size={18} /></button>}
        <button type="button" onClick={save} className="btn-main flex-1">{L('Save address', 'पता सेव करें')}</button>
      </div>}>
      <div className="space-y-3">
        <Suspense fallback={<div className="h-[400px] rounded-[24px] bg-tint" />}><MapPicker L={L} value={spot} onChange={(s) => { setSpot(s); setErrs((x) => ({ ...x, spot: '' })); }} /></Suspense>
        {errs.spot && <p role="alert" className="text-[15px] text-bad">{errs.spot}</p>}
        {km > maxKm && <TooFar L={L} km={km} />}
        <AddressField L={L} value={address} error={errs.address} onChange={(v) => { setAddress(v); setErrs((x) => ({ ...x, address: '' })); }} />
      </div>
    </Modal>
  );
}

export const TooFar = ({ L, km }) => <p role="alert" className="num rounded-[20px] bg-c1 px-4 py-3 text-[15px] font-semibold text-letter">{L(`This is ${km.toFixed(1)} km from the shop, so we cannot deliver here.`, `यह दुकान से ${km.toFixed(1)} km दूर है, यहाँ डिलीवरी नहीं हो पाएगी।`, `یہ دکان سے ${km.toFixed(1)} km دور ہے، یہاں ڈیلیوری نہیں ہو سکے گی۔`)}</p>;

export const AddressField = ({ L, value, error, onChange }) => (
  <Labelled label={L('Full address', 'पूरा पता')} error={error}>
    <textarea className="field" rows={2} maxLength={250} autoComplete="street-address" value={value} onChange={(e) => onChange(e.target.value)} placeholder={L('House number, street, landmark', 'घर नंबर, गली, पास की पहचान')} />
  </Labelled>
);
