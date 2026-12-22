export const SHOP = {
  name: 'Najam Cyber Cafe & Xerox',
  shortName: 'Najam Cyber Cafe',
  tagline: 'According to you',
  city: 'Amravati',
  state: 'Maharashtra',
  pincode: '444601',
  addressLine1: 'Syed Mansion, Gali No. 04, Left Side',
  addressLine2: 'Jameel Colony, Transport Nagar',
  addressFull:
    'Syed Mansion, Gali No. 04, Left Side, Jameel Colony, Transport Nagar, Amravati, Maharashtra 444601',
  mapsShareUrl: 'https://share.google/A0HAA2mefCCW3bXtd',
  mapsEmbedUrl:
    'https://www.openstreetmap.org/export/embed.html?bbox=77.734937%2C20.9382558%2C77.746937%2C20.9482558&layer=mapnik&marker=20.9432558%2C77.740937',
  phones: [
    {
      label: 'WhatsApp & Orders',
      display: '+91 93075 74957',
      raw: '919307574957',
      tel: '+919307574957',
      primary: true,
      note: 'Website primary & instant document printing',
    },
    {
      label: 'Shop Desk & Google',
      display: '+91 99708 16142',
      raw: '919970816142',
      tel: '+919970816142',
      primary: false,
      note: 'Listed on Google Maps, Justdial & Magicpin',
    },
  ],
  hours: {
    openHour: 10,
    openMinute: 0,
    closeHour: 23,
    closeMinute: 30,
    displayGoogle: 'Mon – Sun: 10:00 AM – 11:30 PM',
    displaySite: 'Open All Days: 10:30 AM – 11:30 PM',
    note: 'Open 7 days a week (Justdial extended timing up to 12:30 AM)',
  },
  ratings: {
    google: '5.0',
    googleLabel: 'Google Review',
    justdial: '5.0',
    justdialLabel: 'Justdial Rating',
    magicpin: '5.0',
    magicpinCount: '15 Online Ratings',
  },
  plusCode: 'WPVR+89 Amravati, Maharashtra',
  coordinates: '20.9432558, 77.740937',
  instagramHandle: '@najamcybercafe',
  instagramUrl: 'https://www.instagram.com/najamcybercafe/',
  magicpinUrl:
    'https://magicpin.in/Amravati/Fawwar-Colony-Amravati/Bookstore/Najam-Cyber-Cafe-and-Xerox/store/3b60448',
  ownerDescription:
    'Your one-stop destination in Amravati for digital printing, crisp Xerox, glossy lamination, studio passport photography, online forms, and verified CSC citizen services — backed by attentive service and dependable turnaround.',
  featuredReview: {
    author: 'Muzammil Ahmed Khan',
    source: 'Google Review',
    rating: 5,
    quote: 'Great experience',
    ownerReply:
      'Thank you for choosing Najam Cyber Cafe! We strive to deliver exceptional service and quality prints every single time.',
  },
  disclaimers: {
    rates: '* Bulk work rates negotiable. Rates subject to change.',
    csc: 'All services available as per government rules.',
    footer: 'Documents & government charges extra.',
  },
  legacySiteUrl: 'https://najamonlineworkshop-ops.github.io/my-shop/',
};

export const PRINT_RATES = [
  {
    id: 'xerox-bw',
    category: 'xerox',
    title: 'Xerox (B&W Walk-in)',
    subtitle: 'Crisp high-speed monochrome photocopy',
    price: 1,
    unit: '/ page',
    badge: 'Lowest Rate',
  },
  {
    id: 'pdf-bw',
    category: 'xerox',
    title: 'B&W Print (A4 · PDF/WhatsApp)',
    subtitle: 'Auto ₹1.5/page offer on 50+ copies!',
    price: 2,
    unit: '/ page',
    badge: '50+ = ₹1.5',
  },
  {
    id: 'pdf-color-text',
    category: 'xerox',
    title: 'Color Print (Text Document)',
    subtitle: 'Sharp colored text, forms & headings',
    price: 5,
    unit: '/ page',
    badge: 'Popular',
  },
  {
    id: 'pdf-color-photo',
    category: 'xerox',
    title: 'Color Print (Photo / Heavy Ink)',
    subtitle: 'Rich high-density photo & poster pages',
    price: 10,
    unit: '/ page',
    badge: 'HD Color',
  },
  {
    id: 'a3-bw',
    category: 'xerox',
    title: 'A3 Print (Black & White Only)',
    subtitle: 'Large-format crisp monochrome sheets',
    price: 5,
    unit: '/ page',
    badge: 'B&W Only',
  },
  {
    id: 'scan',
    category: 'xerox',
    title: 'Scanning',
    subtitle: 'Clean high-DPI PDF / JPEG document scan',
    price: 10,
    unit: '/ page',
  },
];

export const FINISHING_RATES = [
  {
    id: 'lam-a4',
    category: 'finishing',
    title: 'Document Lamination',
    subtitle: 'Crystal-clear rigid protective A4 seal',
    price: 15,
    unit: '',
    badge: 'Updated Rate',
  },
  {
    id: 'lam-id',
    category: 'finishing',
    title: 'ID Card Lamination',
    subtitle: 'Pocket-sized durable card lamination',
    price: 50,
    unit: '',
  },
  {
    id: 'passport-photo',
    category: 'finishing',
    title: 'Passport Photo (4×6 · 8 copies)',
    subtitle: 'Studio-cut glossy prints ready in minutes',
    price: 50,
    unit: '',
    badge: 'Best Offer',
  },
  {
    id: 'resume',
    category: 'finishing',
    title: 'Resume / Biodata Making',
    subtitle: 'Professional job CV & marriage biodata design',
    price: null,
    priceLabel: 'Available',
    unit: '',
  },
];

export const CALCULATOR_ITEMS = [
  { id: 'xerox-bw', name: 'Xerox (B&W Walk-in)', price: 1, unit: 'page', group: 'Print & Copy' },
  { id: 'pdf-bw', name: 'B&W Print (A4 · 50+ = ₹1.5)', price: 2, bulkPrice50: 1.5, unit: 'page', group: 'Print & Copy' },
  { id: 'pdf-color-text', name: 'Color Print (Text)', price: 5, unit: 'page', group: 'Print & Copy' },
  { id: 'pdf-color-photo', name: 'Color Print (Photo)', price: 10, unit: 'page', group: 'Print & Copy' },
  { id: 'a3-bw', name: 'A3 Print (B&W Only)', price: 5, unit: 'page', group: 'Print & Copy' },
  { id: 'scan', name: 'Document Scanning', price: 10, unit: 'page', group: 'Print & Copy' },
  { id: 'lam-a4', name: 'Lamination (A4)', price: 15, unit: 'sheet', group: 'Lamination & Photos' },
  { id: 'lam-id', name: 'ID Card Lamination', price: 50, unit: 'card', group: 'Lamination & Photos' },
  { id: 'passport-photo', name: 'Passport Photo (4×6 · 8 copies)', price: 50, unit: 'set', group: 'Lamination & Photos' },
];

export const CSC_CATEGORIES = [
  { id: 'all', label: 'All Services' },
  { id: 'identity', label: 'ID & Cards' },
  { id: 'certificates', label: 'Certificates' },
  { id: 'welfare', label: 'Welfare & Health' },
  { id: 'exams', label: 'Jobs & Exams' },
  { id: 'banking', label: 'Banking & Bills' },
];

export const CSC_SERVICES = [
  {
    id: 'aadhaar-pan',
    category: 'identity',
    code: 'CSC · 01',
    title: 'Aadhaar & PAN Services',
    shortDesc:
      'New PAN applications, corrections, Aadhaar-PAN linking, e-Aadhaar download & PVC print assistance.',
    icon: 'CreditCard',
    turnaround: 'Same-day filing',
    docs: [
      'Aadhaar Card (linked mobile number for OTP)',
      '2 Passport-size photographs',
      'Date of Birth proof (if correction required)',
      'Existing PAN card copy (for updates/reprint)',
    ],
  },
  {
    id: 'voter-passport',
    category: 'identity',
    code: 'CSC · 02',
    title: 'Voter ID & Passport Online',
    shortDesc:
      'Fresh Voter ID registration, address/name updates, EPIC download, and Passport Seva appointment filing.',
    icon: 'BookOpen',
    turnaround: 'Online slot booking',
    docs: [
      'Aadhaar Card & Address proof',
      'Age proof / 10th marksheet / Birth certificate',
      'Active mobile number & email ID',
      'Passport-size white background photo',
    ],
  },
  {
    id: 'income-caste-domicile',
    category: 'certificates',
    code: 'CSC · 03',
    title: 'Income / Caste / Domicile',
    shortDesc:
      'Aaple Sarkar / MahaDBT compatible applications for Income, Caste, Nationality, and Domicile certificates.',
    icon: 'FileCheck2',
    turnaround: 'As per govt. SLA',
    docs: [
      'Aadhaar Card & Ration Card copy',
      'School Leaving Certificate / TC (for Caste & Domicile)',
      'Salary slip / Talathi income proof / Self-declaration',
      'Recent electricity bill & 1 passport photo',
    ],
  },
  {
    id: 'ayushman-abha',
    category: 'welfare',
    code: 'CSC · 04',
    title: 'Ayushman Bharat (ABHA)',
    shortDesc:
      'ABHA Health ID creation, Ayushman PM-JAY eligibility check, e-KYC, and crisp laminated health card printing.',
    icon: 'HeartPulse',
    turnaround: 'Instant card print',
    docs: [
      'Aadhaar Card (mobile OTP mandatory)',
      'Ration Card / Family ID details',
      'Active mobile number',
    ],
  },
  {
    id: 'pm-kisan',
    category: 'welfare',
    code: 'CSC · 05',
    title: 'PM Kisan & Pension Schemes',
    shortDesc:
      'PM-KISAN registration, e-KYC, beneficiary status check, land seeding help, and senior citizen pension forms.',
    icon: 'Sprout',
    turnaround: 'Guided filing',
    docs: [
      'Aadhaar Card (with linked phone number)',
      '7/12 & 8A land record extract (for PM Kisan)',
      'Bank passbook linked with DBT/NPCI',
      'Passport-size photograph',
    ],
  },
  {
    id: 'govt-job-scholarship',
    category: 'exams',
    code: 'CSC · 06',
    title: 'Govt Job & Scholarship Forms',
    shortDesc:
      'MahaDBT, NSP, SSC, Railway, Police, Banking, MPSC & University exam forms with exact photo/sign resizing.',
    icon: 'GraduationCap',
    turnaround: 'Priority desk',
    docs: [
      '10th, 12th & latest marksheets',
      'Aadhaar Card & Income / Caste certificates',
      'Scanned photo & signature (we resize on the spot)',
      'Active email ID & mobile number',
    ],
  },
  {
    id: 'cash-money-transfer',
    category: 'banking',
    code: 'CSC · 07',
    title: 'Cash Withdrawal & Money Transfer',
    shortDesc:
      'Secure AEPS biometric cash withdrawal, instant domestic money transfer (DMT), and mini bank statements.',
    icon: 'Landmark',
    turnaround: 'Instant receipt',
    docs: [
      'Aadhaar number (for biometric withdrawal)',
      'Recipient bank account number & IFSC code (for transfer)',
      'Valid mobile number for transaction alert',
    ],
  },
  {
    id: 'bills-recharges',
    category: 'banking',
    code: 'CSC · 08',
    title: 'Bill Payments & Recharges',
    shortDesc:
      'Electricity (MSEDCL), water, gas, broadband, FASTag, DTH, and all-operator mobile recharges with printed slip.',
    icon: 'Zap',
    turnaround: 'Instant confirmation',
    docs: [
      'Consumer / Customer ID or previous bill copy',
      'Registered mobile number / DTH subscriber ID',
      'Vehicle number (for FASTag recharge)',
    ],
  },
];

export const HIGHLIGHTS = [
  {
    title: '₹1 B&W Xerox',
    subtitle: 'Transparent Amravati pricing',
    detail: 'No hidden charges. Bulk student notes, office packs & event handouts negotiated fairly.',
  },
  {
    title: 'WhatsApp-to-Print',
    subtitle: 'Zero USB or email hassle',
    detail: 'Send your PDF, photo, or Word doc right from your phone and walk in to collect it warm off the press.',
  },
  {
    title: 'Verified CSC Support',
    subtitle: 'All 8 essential govt. desks',
    detail: 'Careful form checking, proper photo/signature compression, and official acknowledgement receipts.',
  },
  {
    title: 'Open 7 Days · Late',
    subtitle: 'Till 11:30 PM every night',
    detail: 'Conveniently situated at Syed Mansion, Gali No. 04, Jameel Colony for urgent exam & office work.',
  },
];

export function buildWhatsAppUrl(phoneRaw, message) {
  return `https://wa.me/${phoneRaw}?text=${encodeURIComponent(message)}`;
}
