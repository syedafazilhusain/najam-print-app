// Kagzu's films. They live in public/videos; a changed film gets a new file name, so phones fetch it again.
// `until` hides a film once the price it talks about is over.
export const VIDEOS = [
  { id: 'kagzu-gym-1', name: ['Gym day 1', 'जिम का पहला दिन', 'جم کا پہلا دن'] },
  { id: 'kagzu-boss-1', name: ['The boss wants it now', 'बॉस को अभी चाहिए', 'باس کو ابھی چاہیے'] },
  { id: 'kagzu-lift-1', name: ['Who did it?', 'किसने किया?', 'کس نے کیا؟'] },
  { id: 'kagzu-exam-1', name: ['Zero out of 100', '100 में से 0', '100 میں سے 0'] },
  { id: 'comedy-1', name: ['Kagzu’s bad day', 'कागज़ू का बुरा दिन', 'کاغذو کا برا دن'] },
  { id: 'suno-1', name: ['What is in the app', 'ऐप में क्या है', 'ایپ میں کیا ہے'], until: '2027-02-28' },
  { id: 'chacha-1', name: ['Chacha and Kagzu', 'चाचा और कागज़ू', 'چاچا اور کاغذو'] },
  { id: 'guide-1', name: ['How to use the app', 'ऐप कैसे चलाएँ', 'ایپ کیسے چلائیں'] },
];
export const KAGZU = [['Instagram', 'https://www.instagram.com/kagzu.official'], ['YouTube', 'https://www.youtube.com/@kagzu.official']];
