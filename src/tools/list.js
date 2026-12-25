import { BadgeCheck, Cake, FileUser, HeartHandshake, IdCard, PenLine, QrCode, ScanFace, FileText, Calculator, CreditCard, Globe, ScanLine, Megaphone, BadgePercent, Sticker, Award, ReceiptIndianRupee, ImageUp, BookUser, Tag, ReceiptText } from 'lucide-react';

// All tools. words: what people may type to find one. Customers get only the ones in FREE; the rest are made at the shop.
export const ALL_TOOLS = [
  { id: 'passport', icon: ScanFace, bg: 'bg-c5', name: ['Passport photo', 'पासपोर्ट फ़ोटो', 'پاسپورٹ فوٹو'], words: 'passport size photo selfie background white blue beauty filter पासपोर्ट फोटो' },
  { id: 'form', icon: IdCard, bg: 'bg-c2', name: ['Photo and sign for forms', 'फ़ॉर्म की फ़ोटो और साइन', 'فارم کی فوٹو اور سائن'], words: 'photo sign signature resize kb form exam compress jpg फोटो साइन केबी' },
  { id: 'resume', icon: FileUser, bg: 'bg-c4', name: ['Resume maker', 'रिज़्यूमे बनाएँ', 'ریزیومے بنائیں'], words: 'resume cv biodata job naukri रिज्यूमे बायोडाटा नौकरी' },
  { id: 'letter', icon: PenLine, bg: 'bg-c3', name: ['Write an application', 'आवेदन लिखें', 'درخواست لکھیں'], words: 'application letter leave tc bonafide bank atm arj avedan आवेदन अर्ज छुट्टी पत्र' },
  { id: 'biodata', icon: HeartHandshake, bg: 'bg-c1', name: ['Marriage biodata', 'शादी का बायोडाटा', 'شادی کا بایوڈاٹا'], words: 'marriage biodata shaadi lagna rishta शादी बायोडाटा लग्न' },
  { id: 'qr', icon: QrCode, bg: 'bg-c6', name: ['QR maker', 'QR बनाएँ', 'QR بنائیں'], words: 'qr code maker upi wifi whatsapp link poster' },
  { id: 'pdf', icon: FileText, bg: 'bg-c2', name: ['PDF tools', 'PDF टूल्स', 'PDF ٹولز'], words: 'pdf reader edit merge join split sign lock password compress watermark page पीडीएफ' },
  { id: 'aadhaar', icon: BadgeCheck, bg: 'bg-c5', name: ['Aadhaar right tick', 'आधार पर राइट टिक', 'آدھار پر رائٹ ٹک'], words: 'aadhaar aadhar eaadhaar signature valid verify digital sign tick question mark pan digilocker आधार साइन' },
  { id: 'age', icon: Cake, bg: 'bg-c4', name: ['Age for forms', 'फ़ॉर्म के लिए उम्र', 'فارم کے لیے عمر'], words: 'age calculator umar date of birth उम्र आयु' },
  { id: 'photos', icon: ImageUp, bg: 'bg-c3', name: ['Photo tools', 'फ़ोटो टूल्स', 'فوٹو ٹولز', 'फोटो टूल्स'], words: '' },
  { id: 'bill', icon: Calculator, bg: 'bg-c1', name: ['Quick bill and UPI', 'झटपट बिल और UPI', 'فوری بل اور UPI', 'झटपट बिल आणि UPI'], words: '' },
  { id: 'idsheet', icon: CreditCard, bg: 'bg-c5', name: ['Aadhaar, PAN card print', 'आधार, पैन कार्ड प्रिंट', 'آدھار، پین کارڈ پرنٹ', 'आधार, पॅन कार्ड प्रिंट'], words: '' },
  { id: 'scan', icon: ScanLine, bg: 'bg-c6', name: ['Scan to PDF', 'स्कैन करके PDF', 'اسکین کر کے PDF', 'स्कॅन करून PDF'], words: '' },
  { id: 'notice', icon: Megaphone, bg: 'bg-c1', name: ['Notice and poster', 'नोटिस और पोस्टर', 'نوٹس اور پوسٹر', 'नोटीस आणि पोस्टर'], words: '' },
  { id: 'sale', icon: BadgePercent, bg: 'bg-c4', name: ['Sale boards', 'सेल के बोर्ड', 'سیل کے بورڈ', 'सेलचे बोर्ड'], words: '' },
  { id: 'stickers', icon: Sticker, bg: 'bg-c5', name: ['With Family stickers', 'With Family स्टिकर', 'مع اہل و عیال اسٹیکر', 'सहकुटुंब स्टिकर'], words: '' },
  { id: 'cert', icon: Award, bg: 'bg-c1', name: ['Certificate', 'सर्टिफ़िकेट', 'سرٹیفکیٹ', 'प्रमाणपत्र'], words: '' },
  { id: 'invoice', icon: ReceiptIndianRupee, bg: 'bg-c6', name: ['Bill for any shop', 'किसी भी दुकान का बिल', 'کسی بھی دکان کا بل', 'कोणत्याही दुकानाचे बिल'], words: '' },
  { id: 'cards', icon: BookUser, bg: 'bg-c2', name: ['Visiting cards', 'विज़िटिंग कार्ड', 'وزیٹنگ کارڈ', 'व्हिजिटिंग कार्ड'], words: '' },
  { id: 'labels', icon: Tag, bg: 'bg-c4', name: ['Name labels for books', 'कॉपी के नाम के लेबल', 'کاپی کے نام کے لیبل', 'वहीवरचे नावाचे लेबल'], words: '' },
  { id: 'rent', icon: ReceiptText, bg: 'bg-c3', name: ['Rent receipt', 'किराए की रसीद', 'کرائے کی رسید', 'भाडे पावती'], words: '' },
  { id: 'sites', icon: Globe, bg: 'bg-c5', name: ['Government websites', 'सरकारी वेबसाइट', 'سرکاری ویب سائٹ', 'सरकारी वेबसाइट'], words: '' },
];
const FREE = ['pdf', 'qr', 'age'];
export const TOOLS = ALL_TOOLS.filter((t) => FREE.includes(t.id));
// The tools of the shop's own app, in groups.
export const SHOP_GROUPS = [
  [['Every day', 'रोज़ का काम', 'روز کا کام', 'रोजचे काम'], ['bill', 'passport', 'idsheet', 'aadhaar', 'scan', 'form', 'photos']],
  [['Write and make', 'लिखें और बनाएँ', 'لکھیں اور بنائیں', 'लिहा आणि बनवा'], ['resume', 'biodata', 'letter', 'sale', 'stickers', 'cards', 'labels', 'notice', 'invoice', 'rent', 'cert', 'qr']],
  [['Help', 'मदद', 'مدد', 'मदत'], ['sites', 'pdf', 'age']],
];
