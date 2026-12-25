import { BadgeCheck, Cake, FileUser, HeartHandshake, IdCard, PenLine, QrCode, ScanFace, FileText } from 'lucide-react';

// The free tools. words: what people may type to find one.
export const TOOLS = [
  { id: 'passport', icon: ScanFace, bg: 'bg-c5', name: ['Passport photo', 'पासपोर्ट फ़ोटो', 'پاسپورٹ فوٹو'], words: 'passport size photo selfie background white blue beauty filter पासपोर्ट फोटो' },
  { id: 'form', icon: IdCard, bg: 'bg-c2', name: ['Photo and sign for forms', 'फ़ॉर्म की फ़ोटो और साइन', 'فارم کی فوٹو اور سائن'], words: 'photo sign signature resize kb form exam compress jpg फोटो साइन केबी' },
  { id: 'resume', icon: FileUser, bg: 'bg-c4', name: ['Resume maker', 'रिज़्यूमे बनाएँ', 'ریزیومے بنائیں'], words: 'resume cv biodata job naukri रिज्यूमे बायोडाटा नौकरी' },
  { id: 'letter', icon: PenLine, bg: 'bg-c3', name: ['Write an application', 'आवेदन लिखें', 'درخواست لکھیں'], words: 'application letter leave tc bonafide bank atm arj avedan आवेदन अर्ज छुट्टी पत्र' },
  { id: 'biodata', icon: HeartHandshake, bg: 'bg-c1', name: ['Marriage biodata', 'शादी का बायोडाटा', 'شادی کا بایوڈاٹا'], words: 'marriage biodata shaadi lagna rishta शादी बायोडाटा लग्न' },
  { id: 'qr', icon: QrCode, bg: 'bg-c6', name: ['QR maker', 'QR बनाएँ', 'QR بنائیں'], words: 'qr code maker upi wifi whatsapp link poster' },
  { id: 'pdf', icon: FileText, bg: 'bg-c2', name: ['PDF tools', 'PDF टूल्स', 'PDF ٹولز'], words: 'pdf reader edit merge join split sign lock password compress watermark page पीडीएफ' },
  { id: 'aadhaar', icon: BadgeCheck, bg: 'bg-c5', name: ['Aadhaar right tick', 'आधार पर राइट टिक', 'آدھار پر رائٹ ٹک'], words: 'aadhaar aadhar eaadhaar signature valid verify digital sign tick question mark pan digilocker आधार साइन' },
  { id: 'age', icon: Cake, bg: 'bg-c4', name: ['Age for forms', 'फ़ॉर्म के लिए उम्र', 'فارم کے لیے عمر'], words: 'age calculator umar date of birth उम्र आयु' },
];
