// Printu's films. They live in public/videos; a changed film gets a new file name, so phones fetch it again.
// `until` hides a film once the price it talks about is over.
export const VIDEOS = [
  { id: 'comedy-1', name: ['Printu’s bad day', 'प्रिंटू का बुरा दिन', 'پرنٹو کا برا دن'] },
  { id: 'chacha-1', name: ['Chacha and Printu', 'चाचा और प्रिंटू', 'چاچا اور پرنٹو'] },
  { id: 'line-1', name: ['Line? What line?', 'लाइन? कैसी लाइन?', 'لائن؟ کیسی لائن؟'], until: '2027-02-28' },
  { id: 'delivery-1', name: ['Prints to your door', 'घर बैठे प्रिंट', 'گھر بیٹھے پرنٹ'] },
  { id: 'raat-1', name: ['11 at night', 'रात के 11 बजे', 'رات کے 11 بجے'] },
  { id: 'knock-1', name: ['Knock knock!', 'नॉक नॉक!', 'ناک ناک!'] },
  { id: 'suno-1', name: ['What is in the app', 'ऐप में क्या है', 'ایپ میں کیا ہے'], until: '2027-02-28' },
  { id: 'guide-1', name: ['How to use the app', 'ऐप कैसे चलाएँ', 'ایپ کیسے چلائیں'] },
];
