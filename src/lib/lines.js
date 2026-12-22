// Printu's one-liners. A new one is picked each time a screen opens.
import { useMemo } from 'react';

const LINES = {
  night: [
    ['So ja bhai, print subah niklega!', 'सो जा भाई, प्रिंट सुबह निकलेगा!', 'سو جا بھائی، پرنٹ صبح نکلے گا!'],
    ['Printer so gaya. Ab tum bhi so jao!', 'प्रिंटर सो गया। अब तुम भी सो जाओ!', 'پرنٹر سو گیا۔ اب تم بھی سو جاؤ!'],
    ['Is waqt sirf sapne print hote hain.', 'इस वक़्त सिर्फ़ सपने प्रिंट होते हैं।', 'اس وقت صرف خواب پرنٹ ہوتے ہیں۔'],
    ['Itni raat ko? Kal submission hai kya?', 'इतनी रात को? कल सबमिशन है क्या?', 'اتنی رات کو؟ کل سبمیشن ہے کیا؟'],
    ['Aaah... neend aa rahi hai yaar!', 'आआह... नींद आ रही है यार!', 'آآہ... نیند آ رہی ہے یار!'],
  ],
  day: [
    ['Printu zara ghoomne nikla hai!', 'प्रिंटू ज़रा घूमने निकला है!', 'پرنٹو ذرا گھومنے نکلا ہے!'],
    ['Shutter down hai, style nahi!', 'शटर डाउन है, स्टाइल नहीं!', 'شٹر ڈاؤن ہے، اسٹائل نہیں!'],
    ['Thoda sabr, phir seedha print!', 'थोड़ा सब्र, फिर सीधा प्रिंट!', 'تھوڑا صبر، پھر سیدھا پرنٹ!'],
  ],
  break: [
    ['Ek cutting chai, phir full printing!', 'एक कटिंग चाय, फिर फुल प्रिंटिंग!', 'ایک کٹنگ چائے، پھر فل پرنٹنگ!'],
    ['Ruko zara, chai thandi ho jayegi!', 'रुको ज़रा, चाय ठंडी हो जाएगी!', 'رکو ذرا، چائے ٹھنڈی ہو جائے گی!'],
    ['Chai pe gaya hu, abhi aaya!', 'चाय पे गया हूँ, अभी आया!', 'چائے پہ گیا ہوں، ابھی آیا!'],
  ],
  holiday: [['Aaj aaram ka din hai.', 'आज आराम का दिन है।', 'آج آرام کا دن ہے۔']],
  pending: [
    ['File pahunch gayi. Ab chill karo!', 'फ़ाइल पहुँच गई। अब चिल करो!', 'فائل پہنچ گئی۔ اب چِل کرو!'],
    ['Line me hum lagenge, tum nahi!', 'लाइन में हम लगेंगे, तुम नहीं!', 'لائن میں ہم لگیں گے، تم نہیں!'],
  ],
  accepted: [['Printer garam ho raha hai!', 'प्रिंटर गरम हो रहा है!', 'پرنٹر گرم ہو رہا ہے!'], ['Kaagaz ready, ink ready!', 'काग़ज़ रेडी, इंक रेडी!', 'کاغذ ریڈی، اِنک ریڈی!']],
  printed: [['Garma garam print taiyaar. Aa jao!', 'गरमा गरम प्रिंट तैयार। आ जाओ!', 'گرما گرم پرنٹ تیار۔ آ جاؤ!'], ['Print bula raha hai, jaldi aao!', 'प्रिंट बुला रहा है, जल्दी आओ!', 'پرنٹ بلا رہا ہے، جلدی آؤ!']],
  out: [['Printu nikal pada hai!', 'प्रिंटू निकल पड़ा है!', 'پرنٹو نکل پڑا ہے!']],
  delivered: [['Phir milenge, agle print par!', 'फिर मिलेंगे, अगले प्रिंट पर!', 'پھر ملیں گے، اگلے پرنٹ پر!']],
  empty: [['Ek bhi print nahi? Printu bore ho raha hai!', 'एक भी प्रिंट नहीं? प्रिंटू बोर हो रहा है!', 'ایک بھی پرنٹ نہیں؟ پرنٹو بور ہو رہا ہے!']],
};

export function useLine(L, key) {
  const line = useMemo(() => { const l = LINES[key]; return l ? l[Math.floor(Math.random() * l.length)] : null; }, [key]);
  return line ? L(...line) : '';
}

/* ---------- notifications: %s is the order code ---------- */
const NEWS = {
  accepted: [
    ['✅ %s approve ho gaya! Printer garam ho raha hai 🔥', '✅ %s मंज़ूर हो गया! प्रिंटर गरम हो रहा है 🔥', '✅ %s منظور ہو گیا! پرنٹر گرم ہو رہا ہے 🔥'],
    ['🎉 Shop ne %s le liya. Tum chill karo, hum print karte hain!', '🎉 दुकान ने %s ले लिया। तुम चिल करो, हम प्रिंट करते हैं!', '🎉 دکان نے %s لے لیا۔ تم چِل کرو، ہم پرنٹ کرتے ہیں!'],
    ['🖨️ %s approved! Kaagaz ready, ink ready, Printu bhi ready!', '🖨️ %s मंज़ूर! काग़ज़ रेडी, इंक रेडी, प्रिंटू भी रेडी!', '🖨️ %s منظور! کاغذ ریڈی، اِنک ریڈی، پرنٹو بھی ریڈی!'],
  ],
  // Never a joke here: the customer did not get the print.
  cancelled: [
    ['😔 Maaf karna, shop %s nahi le paayi. Ek call karke pooch lo.', '😔 माफ़ करना, दुकान %s नहीं ले पाई। एक कॉल करके पूछ लो।', '😔 معاف کرنا، دکان %s نہیں لے پائی۔ ایک کال کر کے پوچھ لو۔'],
    ['🙏 Sorry, %s nahi ho paya. Shop ko call karo, milkar dekh lete hain.', '🙏 सॉरी, %s नहीं हो पाया। दुकान को कॉल करो, मिलकर देख लेते हैं।', '🙏 سوری، %s نہیں ہو پایا۔ دکان کو کال کرو، مل کر دیکھ لیتے ہیں۔'],
  ],
  printed: [
    ['🥳 %s ready hai! Garma garam print le jao.', '🥳 %s तैयार है! गरमा गरम प्रिंट ले जाओ।', '🥳 %s تیار ہے! گرما گرم پرنٹ لے جاؤ۔'],
    ['📄 Print bula raha hai! %s taiyaar hai, aa jao.', '📄 प्रिंट बुला रहा है! %s तैयार है, आ जाओ।', '📄 پرنٹ بلا رہا ہے! %s تیار ہے، آ جاؤ۔'],
    ['😎 %s print ho gaya. Code dikhao, print uthao!', '😎 %s प्रिंट हो गया। कोड दिखाओ, प्रिंट उठाओ!', '😎 %s پرنٹ ہو گیا۔ کوڈ دکھاؤ، پرنٹ اٹھاؤ!'],
  ],
  printed_home: [
    ['📦 %s print ho gaya! Ab ghar aane ki taiyaari hai.', '📦 %s प्रिंट हो गया! अब घर आने की तैयारी है।', '📦 %s پرنٹ ہو گیا! اب گھر آنے کی تیاری ہے۔'],
    ['🎁 %s pack ho raha hai. Thodi der me nikalta hai!', '🎁 %s पैक हो रहा है। थोड़ी देर में निकलता है!', '🎁 %s پیک ہو رہا ہے۔ تھوڑی دیر میں نکلتا ہے!'],
  ],
  out_home: [
    ['🛵 %s nikal pada hai! Paise taiyaar rakhna.', '🛵 %s निकल पड़ा है! पैसे तैयार रखना।', '🛵 %s نکل پڑا ہے! پیسے تیار رکھنا۔'],
    ['🏠 Print ghar aa raha hai! %s raste me hai, paise taiyaar rakhna.', '🏠 प्रिंट घर आ रहा है! %s रास्ते में है, पैसे तैयार रखना।', '🏠 پرنٹ گھر آ رہا ہے! %s راستے میں ہے، پیسے تیار رکھنا۔'],
  ],
  out_paid: [['🛵 %s nikal pada hai! Payment ho chuka, bas darwaza kholna.', '🛵 %s निकल पड़ा है! पेमेंट हो चुका, बस दरवाज़ा खोलना।', '🛵 %s نکل پڑا ہے! پیمنٹ ہو چکی، بس دروازہ کھولنا۔']],
};
export const NEWS_PIC = { accepted: 'cool', cancelled: 'sorry', printed: 'ok', out: 'hi' };
const any = (l) => l[Math.floor(Math.random() * l.length)];
export const newsLine = (L, key, code) => (NEWS[key] ? L(...any(NEWS[key])).replace('%s', code) : '');

/* ---------- reminders. No price and no file name: rates change, and a lock screen is not private. ---------- */
export const NUDGES = {
  cart: [
    ['wait', '🥺 Bas ek button baaki tha!', 'File chuni thi, print rah gaya. Wapas aao, 1 minute ka kaam hai.', '🥺 बस एक बटन बाकी था!', 'फ़ाइल चुनी थी, प्रिंट रह गया। वापस आओ, 1 मिनट का काम है।', '🥺 بس ایک بٹن باقی تھا!', 'فائل چنی تھی، پرنٹ رہ گیا۔ واپس آؤ، 1 منٹ کا کام ہے۔'],
    ['wait', '👀 Printu wait kar raha hai...', 'Tumhara print abhi bhi baaki hai. File bhejo, line me hum lagenge!', '👀 प्रिंटू इंतज़ार कर रहा है...', 'तुम्हारा प्रिंट अभी भी बाकी है। फ़ाइल भेजो, लाइन में हम लगेंगे!', '👀 پرنٹو انتظار کر رہا ہے...', 'تمہارا پرنٹ ابھی باقی ہے۔ فائل بھیجو، لائن میں ہم لگیں گے!'],
  ],
  passport: [['hi', '📸 Smile please!', 'Passport photo chahiye? Phone se photo bhejo, 8 print taiyaar milenge.', '📸 स्माइल प्लीज़!', 'पासपोर्ट फ़ोटो चाहिए? फ़ोन से फ़ोटो भेजो, 8 प्रिंट तैयार मिलेंगे।', '📸 اسمائل پلیز!', 'پاسپورٹ فوٹو چاہیے؟ فون سے فوٹو بھیجو، 8 پرنٹ تیار ملیں گے۔']],
  idcard: [['cool', '🪪 Card ko do ek jacket!', 'ID card lamination ke saath print karwa lo. Paani se bhi bachega.', '🪪 कार्ड को दो एक जैकेट!', 'आईडी कार्ड लैमिनेशन के साथ प्रिंट करवा लो। पानी से भी बचेगा।', '🪪 کارڈ کو دو ایک جیکٹ!', 'آئی ڈی کارڈ لیمینیشن کے ساتھ پرنٹ کروا لو۔ پانی سے بھی بچے گا۔']],
  photo: [['hi', '🖼️ Gallery me hi rahegi kya?', 'Apni favourite photo ko glossy print banao, deewar pe lagao!', '🖼️ गैलरी में ही रहेगी क्या?', 'अपनी फ़ेवरेट फ़ोटो को ग्लॉसी प्रिंट बनाओ, दीवार पे लगाओ!', '🖼️ گیلری میں ہی رہے گی کیا؟', 'اپنی فیورٹ فوٹو کا گلوسی پرنٹ بناؤ، دیوار پہ لگاؤ!']],
  colour: [['cool', '🌈 Zindagi me thoda colour!', 'Project ya poster ka colour print phone se hi bhej do.', '🌈 ज़िंदगी में थोड़ा कलर!', 'प्रोजेक्ट या पोस्टर का कलर प्रिंट फ़ोन से ही भेज दो।', '🌈 زندگی میں تھوڑا کلر!', 'پروجیکٹ یا پوسٹر کا کلر پرنٹ فون سے ہی بھیج دو۔']],
  bw: [['wait', '📚 Notes PDF me hi pade hain?', 'Print nikal lo, aankhon ko aaram do. File bhejo, code dikhao, le jao!', '📚 नोट्स PDF में ही पड़े हैं?', 'प्रिंट निकाल लो, आँखों को आराम दो। फ़ाइल भेजो, कोड दिखाओ, ले जाओ!', '📚 نوٹس PDF میں ہی پڑے ہیں؟', 'پرنٹ نکال لو، آنکھوں کو آرام دو۔ فائل بھیجو، کوڈ دکھاؤ، لے جاؤ!']],
  forms: [['hi', '📝 Form ka jhanjhat?', 'Kaagaz lekar shop aa jao, form bharne me hum madad kar denge.', '📝 फ़ॉर्म का झंझट?', 'काग़ज़ लेकर दुकान आ जाओ, फ़ॉर्म भरने में हम मदद कर देंगे।', '📝 فارم کا جھنجھٹ؟', 'کاغذ لے کر دکان آ جاؤ، فارم بھرنے میں ہم مدد کر دیں گے۔']],
  home: [['hi', '🛵 Bahar jaane ka mood nahi?', 'File bhejo, print ghar aa jayega. Sirf Amravati me!', '🛵 बाहर जाने का मूड नहीं?', 'फ़ाइल भेजो, प्रिंट घर आ जाएगा। सिर्फ़ अमरावती में!', '🛵 باہر جانے کا موڈ نہیں؟', 'فائل بھیجو، پرنٹ گھر آ جائے گا۔ صرف امراوتی میں!']],
};
