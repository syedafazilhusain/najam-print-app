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
