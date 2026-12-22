import React, { useEffect, useState } from 'react';
import { Loader2 } from 'lucide-react';
import { upiLink } from '../lib/upi';
import { formatINR } from '../utils/pdfUtils';

export default function UpiQr({ upi, order }) {
  const [src, setSrc] = useState('');
  useEffect(() => { import('qrcode').then((q) => q.toDataURL(upiLink(upi, order), { width: 640, margin: 2, color: { dark: '#15132B', light: '#FFFFFF' } })).then(setSrc); }, [order.id, order.totalAmount, upi]);
  return <div className="mx-auto flex h-[270px] w-[270px] items-center justify-center rounded-[24px] border border-line bg-white p-2">{src ? <img src={src} alt={`UPI QR code for ₹${formatINR(order.totalAmount)}`} /> : <Loader2 className="animate-spin text-letter" />}</div>;
}
