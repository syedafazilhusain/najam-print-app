import React from 'react';
import { MessageCircle, Printer } from 'lucide-react';
import { SHOP, buildWhatsAppUrl } from '../data/shopData';
import { buildOrderWhatsAppMessage, formatDateTime, formatINR } from '../utils/pdfUtils';
import { printPage } from '../lib/native';
import { Modal } from '../ui';

export default function BillModal({ order, onClose, toCustomer = false }) {
  const digits = order.customerPhone.replace(/\D/g, '').slice(-10);
  const to = toCustomer && digits.length === 10 ? `91${digits}` : toCustomer ? '' : SHOP.phones[0].raw;
  const early = order.payState === 'paid';
  const paid = order.status === 'delivered' || early;
  const cancelled = order.status === 'cancelled';
  return (
    <Modal dir="ltr" lang="en" title="Bill" onClose={onClose} footer={
      <div className="flex gap-3">
        <button type="button" className="btn-main flex-1" onClick={() => printPage(`Bill ${order.code}`)}><Printer size={18} /> Print</button>
        <a className="btn-line flex-1" target="_blank" rel="noopener noreferrer" href={buildWhatsAppUrl(to, buildOrderWhatsAppMessage(order))}><MessageCircle size={18} /> WhatsApp</a>
      </div>}>
      <div className="print-area bg-white p-4 text-[15px] text-letter">
        <p className="text-xl font-bold">{SHOP.name}</p>
        <p>{SHOP.addressFull}</p>
        <p className="num">{SHOP.phones.map((p) => p.display).join(', ')}</p>
        {cancelled && <p className="mt-4 rounded-xl border-[3px] border-[#BE1E34] py-2 text-center text-[24px] font-bold tracking-wide text-[#BE1E34]">CANCELLED</p>}
        <div className="my-4 flex items-end justify-between border-y border-dashed border-letter/40 py-3">
          <div><p>Pickup code</p><p className="num text-2xl font-bold">{order.code}</p></div>
          <div className="text-right"><p>{formatDateTime(order.createdAt)}</p><p className="font-bold">{cancelled ? 'Cancelled' : early ? 'Paid by UPI' : paid ? 'Paid' : order.delivery ? 'Pay on delivery' : 'Pay at counter'}</p></div>
        </div>
        <p className="mb-3 font-semibold">{order.customerName}{order.customerPhone && <span className="num font-normal">, {order.customerPhone}</span>}</p>
        <table className="w-full">
          <tbody>
            {order.items.map((it) => (
              <tr key={it.id} className="border-b border-letter/15 align-top">
                <td className="py-2 pr-3"><span className="break-all font-semibold">{it.fileName}</span><br />{describeItem(it)}</td>
                <td className="num py-2 text-right font-semibold">₹{formatINR(it.calc?.lineTotal)}</td>
              </tr>
            ))}
          </tbody>
        </table>
        {order.totalSavings > 0 && <p className="num mt-2 flex justify-between"><span>Bulk rate saved</span><span>₹{formatINR(order.totalSavings)}</span></p>}
        {order.delivery && <>
          <p className="num mt-2 flex justify-between"><span>Home delivery, {order.delivery.km} km</span><span>{order.delivery.charge ? `₹${formatINR(order.delivery.charge)}` : 'Free'}</span></p>
          {order.delivery.handling > 0 && <p className="num mt-1 flex justify-between"><span>Handling fee</span><span>₹{formatINR(order.delivery.handling)}</span></p>}
        </>}
        {order.priceWas != null && <p className="num mt-2">Price changed by the shop from ₹{formatINR(order.priceWas)}{order.priceNote && `: ${order.priceNote}`}</p>}
        <p className="num mt-2 flex justify-between text-xl font-bold"><span>Total</span>{cancelled ? <s className="font-normal">₹{formatINR(order.totalAmount)}</s> : <span>₹{formatINR(order.totalAmount)}</span>}</p>
        {(cancelled || early) && <p className={`num mt-1 flex justify-between text-xl font-bold ${cancelled ? 'text-[#BE1E34]' : ''}`}><span>To pay</span><span>₹0</span></p>}
        {cancelled && order.cancelNote && <p className="mt-2">Reason: {order.cancelNote}</p>}
        {cancelled && early && <p className="num mt-1 font-semibold">₹{formatINR(order.totalAmount)} paid by UPI is to be returned.</p>}
      </div>
    </Modal>
  );
}

const MODE = { bw: 'Black & white', 'color-text': 'Colour text', 'color-photo': 'Colour photo' };
export function describeItem(it) {
  const c = it.calc || {};
  const parts = [it.sizeLabel || it.paperSize];
  if (it.paperSize === 'ID-card') parts.push(it.idSide === 'back' ? 'back side' : `${it.idSide === 'front' ? 'front side, ' : ''}${it.copies} ${it.copies > 1 ? 'cards' : 'card'}`);
  else if (c.flatPerCopy) parts.push(`${it.copies} ${it.copies > 1 ? 'sheets' : 'sheet'}`);
  else {
    parts.push(MODE[it.colorMode] && !c.modeLabel ? MODE[it.colorMode] : (c.modeLabel || 'Black & white').replace('B&W', 'Black & white').replace('Color Text', 'Colour text').replace('Color Photo', 'Colour photo'), it.range ? `ONLY page ${it.range.trim().replace(/\s*,\s*/g, ' and ')} (total ${it.pages})` : `${it.pages} ${it.pages > 1 ? 'pages' : 'page'}`, `${it.copies} ${it.copies > 1 ? 'copies' : 'copy'}`);
    parts.push(it.sides === 'double' ? 'both sides' : 'one side');
  }
  if (it.lamination !== 'none' && c.lamLabel) parts.push(c.lamLabel);
  return parts.join(', ');
}
