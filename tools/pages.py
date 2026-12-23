# Writes the shop's plain pages into public/: python3 tools/pages.py
import re
S = open('src/data/shopData.js').read()
addr = re.search(r"addressFull:\s*'([^']+)'", S)[1]
phones = re.findall(r"display: '([^']+)'", S)[:2]
DATE = '23 December 2026'
CSS = '''*{box-sizing:border-box}body{margin:0;background:#F5F4FA;color:#15132B;font:17px/1.6 system-ui,-apple-system,"Segoe UI",Roboto,sans-serif}
header{background:#5B3DF5;color:#fff}header div,main,footer{max-width:680px;margin:0 auto;padding:20px}header a{color:#fff;font-weight:700;text-decoration:none}
h1{font-size:32px;line-height:1.2;margin:8px 0 0}h2{font-size:21px;line-height:1.3;margin:32px 0 6px}p,ul{margin:0 0 12px}ul{padding-left:22px}li{margin:4px 0}a{color:#4327D9}
nav{display:flex;flex-wrap:wrap;gap:4px 20px}nav a{padding:10px 0}footer{border-top:1px solid #DAD7E8;color:#57536E;padding-bottom:48px}.s{color:#57536E}'''
NAV = [('privacy', 'Privacy'), ('terms', 'Terms'), ('delete', 'Delete account'), ('contact', 'Contact')]
tel = ' or '.join(f'<a href="tel:{p.replace(" ", "")}">{p}</a>' for p in phones)
def page(name, title, body, dated=True):
    nav = ''.join(f'<a href="{n}.html">{t}</a>' for n, t in NAV)
    open(f'public/{name}.html', 'w').write(f'''<!DOCTYPE html>
<html lang="en"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>{title} | Najam Print</title><link rel="icon" href="icons/customer-192.png"><style>{CSS}</style></head>
<body><header><div><a href="./">Najam Print</a><h1>{title}</h1></div></header>
<main>{f'<p class="s">Last changed on {DATE}.</p>' if dated else ''}{body}</main>
<footer><nav>{nav}</nav><p>Najam Cyber Cafe &amp; Xerox, {addr}</p></footer></body></html>
''')

page('privacy', 'Privacy policy', f'''
<p>Najam Print is the app and website of Najam Cyber Cafe &amp; Xerox, a print shop in Amravati. You send a file, we print it. This page says what we collect for that, and what happens to it.</p>
<h2>What we collect</h2>
<ul><li><b>Your name and mobile number</b>, so we know whose print it is and can call you about it.</li>
<li><b>The files you send</b>, and any note or voice note you add, so we can print them the way you want.</li>
<li><b>Your orders</b>: what was printed, the amount, the time and the order code.</li>
<li><b>A UPI transaction number</b>, only if you choose to enter it. We never see your UPI PIN, card or bank login.</li>
<li><b>Your address and its place on the map</b>, only if you ask for home delivery. We save it only then.</li>
<li><b>Whether you are in Amravati</b>. The app works only there, so it reads your phone's location when you open it. The shop keeps only the answer, Amravati or another city, and not the place. The last place found stays on your own phone.</li>
<li><b>Your phone's model</b>, such as "Samsung SM-A156E", the app version, and when the app was first and last opened, so the shop knows how many phones use the app. This is kept even if you do not log in. It goes with a random number made by the app, not your phone's own ID.</li>
<li><b>Survey answers</b>, only if you are in another city and send them: your name, city, address and its place on the map. We use them to choose which city to open in next.</li></ul>
<p>There are no ads in the app, and we do not track you across other apps or websites.</p>
<h2>Who sees it</h2>
<p>Only the shop sees your files and details. We do not sell them or give them to advertisers. These services work for us in the background:</p>
<ul><li><b>Supabase</b> stores the orders and files.</li>
<li><b>GitHub Pages</b> serves the app and website.</li>
<li><b>OpenStreetMap</b> shows the map. When you search for a place, the words you type go to its search service.</li></ul>
<p>Your UPI app, WhatsApp, Google Maps and phone calls open only when you tap them, and follow their own privacy policies. We give details to the authorities only if the law requires it.</p>
<h2>How long we keep it</h2>
<ul><li><b>Files, notes and voice notes</b> are cleared from about one day after you collect the print, or after an order is cancelled.</li>
<li><b>Your delivery address</b> is cleared from the order at the same time. Addresses you save for next time stay on your own phone.</li>
<li><b>Your name, number and order list</b> stay until you delete your account. You can clear old orders from your own list at any time; the shop keeps its record of them.</li>
<li><b>Order codes, print details and amounts</b> are kept for the shop's accounts, without your name after you delete your account.</li>
<li><b>Your phone's model</b> is deleted with your account. If you never logged in, it is cleared after a year without opening the app.</li>
<li><b>Survey answers</b> stay until we open in new cities, or until you ask us to remove them.</li></ul>
<h2>How it is protected</h2>
<p>Everything travels over an encrypted connection. Files are kept in private storage. Other customers cannot open your files or orders, even if they know your number.</p>
<h2>Permissions the app asks for</h2>
<ul><li><b>Notifications</b>: to tell you when your print is ready, and about offers.</li>
<li><b>Microphone</b>: only while you record a voice note.</li>
<li><b>Location</b>: to see that you are in Amravati, and to find your place for home delivery or the survey. The app does not open without it. It is never read while the app is closed.</li></ul>
<p>The app works without notifications and the microphone.</p>
<h2>Your choices</h2>
<p>You can change your name and number in the app at any time. You can also <a href="delete.html">delete your account</a>. To see or correct what we hold about you, call us.</p>
<h2>Children</h2><p>The app is not made for children under 13. A parent should place the order for them.</p>
<h2>Questions</h2><p>Call {tel}, or visit the shop. If this policy changes, the new one will be on this page.</p>''')

page('terms', 'Terms', f'''
<p>These are the terms for ordering prints from Najam Cyber Cafe &amp; Xerox through the Najam Print app or website.</p>
<h2>Your order</h2>
<ul><li>You see the price before you send an order. It is confirmed when the shop approves it.</li>
<li>If a file has a different number of pages or needs different paper, the shop can change the price. You will see the new price and the reason. If it does not suit you, call us and we will cancel the order.</li>
<li>Show your order code to collect the print. Please check the print at the counter.</li></ul>
<h2>Your files</h2>
<ul><li>Send only files that you have the right to print.</li><li>We do not print fake documents, currency, or anything illegal, and can refuse such an order.</li><li>Keep your own copy. We clear the files soon after the order is done.</li></ul>
<h2>Paying</h2>
<p>Pay in cash or by UPI. A UPI payment counts once the shop sees it in its own account.</p>
<h2>Forms and certificates</h2>
<p>We are a private shop and not a government office. We help you fill in forms and applications. The government department decides on them, and its own fees and rules apply.</p>
<h2>If something goes wrong</h2>
<p>If a print is not what you ordered, tell us at the counter or call {tel}. These terms follow the laws of India.</p>''')

page('delete', 'Delete your account', f'''
<p>This is for customers of the <b>Najam Print</b> app by Najam Cyber Cafe &amp; Xerox.</p>
<h2>In the app or on the website</h2>
<ol><li>Open <a href="./?mode=customer#app">Najam Print</a> and tap <b>Shop</b> at the bottom.</li><li>Go down to <b>Settings</b> and tap <b>Delete my account</b>.</li><li>Tap <b>Delete</b>.</li></ol>
<p>It is deleted at once. If an approved order is still going on, collect it first or ask us to cancel it.</p>
<h2>No longer have the app?</h2>
<p>Call {tel} from the number you used in the app and ask us to delete your account. We will do it within 7 days.</p>
<h2>What is deleted</h2>
<ul><li>Your name and mobile number</li><li>Your notes, delivery addresses and UPI transaction numbers</li><li>Your order list in the app</li><li>Your phone's model and any survey answer from that phone</li></ul>
<p>Files you sent are cleared from about one day after the order is collected or cancelled.</p>
<h2>What stays</h2>
<p>The order code, what was printed, the date and the amount stay for the shop's accounts, without your name or number.</p>''')

page('contact', 'Contact', f'''
<h2>Najam Cyber Cafe &amp; Xerox</h2><p>{addr}</p>
<p>See today's timing in the app or on the <a href="./">home page</a>.</p>
<h2>Call</h2><p>{tel}</p>
<h2>WhatsApp</h2><p><a href="https://wa.me/{phones[0].replace('+','').replace(' ','')}">{phones[0]}</a></p>''', False)
