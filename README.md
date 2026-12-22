# Najam Print

Customer app, shop counter and website for Najam Cyber Cafe & Xerox, Amravati.

| Address | What it is |
|---|---|
| `/` | Website |
| `/?mode=customer#app` | Customer app |
| `/?mode=counter#counter-app` | Shop counter (owner login) |

## Pehli baar setup (ek hi baar)

Supabase dashboard me:

1. **Authentication > Sign In / Providers**: "Allow anonymous sign-ins" ON karo aur Save karo.
2. **Authentication > Users > Add user**: dukaan ka email aur strong password daalo, "Auto Confirm User" tick karo.
3. **SQL Editor > New query**: `supabase/setup.sql` poora paste karo, `OWNER-EMAIL-HERE` ki jagah wahi email likho, Run karo. Phir isi tarah `supabase/2-login-devices-offers.sql` aur `supabase/3-delivery.sql`, `supabase/4-upi-price-files.sql`, `supabase/5-scheduled-offers.sql`, `supabase/6-stop-offer.sql` bhi Run karo.
4. Ab code push karo. GitHub Actions website live kar dega. Dono APK `public/app/` me pehle se hain.

Step 1 se 3 pehle, push baad me. Ulta kiya to customer order nahi bhej payenge.

## Update kaise pahunchta hai

- **Rate, offer, dukaan open/closed:** counter app ki Settings se. Turant sabko dikhta hai.
- **Code ya design:** `main` par push karo. 2-3 minute me website live, aur website, APK sab usi se chalte hain. Khuli app me "App update available" aata hai, band app agli baar khulte hi nayi hoti hai.
- **Icon ya Android shell badla ho tabhi nayi APK:** `tools/apk-version.json` me us app ka number badhao, `tools/build-apk.sh customer` (ya `counter`) chalao, push karo. App me "New app version is out" aur Download button aa jayega.

APK hamesha usi `najam-release.jks` se sign honi chahiye. Ye file repo me kabhi mat daalna.

## Run locally

`npm ci` then `npm run dev`

## Rang, icon aur 3D art

Rang `src/index.css` ke upar aur card ke rang `tailwind.config.js` me hain. 3D pictures `public/art/`, app icons `public/icons/` me hain.

## Addresses

- Customers get https://najamprint.github.io/ (repo `najamprint/najamprint.github.io`). Its workflow copies this repo's `gh-pages` branch every 15 minutes, so publishing here is enough.
- The installed APKs open https://syedafazilhusain.github.io/najam-print-app/ . Keep it working.
