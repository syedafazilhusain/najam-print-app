// The Android apps are a thin shell around this website. The shell adds what a
// WebView cannot do itself: real printing, saving files and phone notifications.
const N = () => window.NajamNative;
export const isApp = () => Boolean(N());
export const appVersion = () => (N() ? Number(N().version()) : 0);

// The app from the Play Store: Google updates it, so it must never offer its own APK.
export const isStore = () => Boolean(N()?.store?.());

export const canShare = () => Boolean(navigator.share || N()?.share);
export function shareText(text, url) {
  if (N()?.share) N().share(`${text}\n${url}`); else navigator.share({ title: 'Najam Print', text, url }).catch(() => {});
}

// "Samsung SM-A156E" in the app; "Chrome, Windows" on a website.
export function deviceName() {
  if (N()?.device) return N().device();
  const ua = navigator.userAgent;
  const model = /Android [\d.]+; ([^;)]+?)(?: Build|[;)])/.exec(ua)?.[1];
  const system = model && model !== 'K' ? model : /iPhone/.test(ua) ? 'iPhone' : /Android/.test(ua) ? 'Android phone' : /Windows/.test(ua) ? 'Windows computer' : /Mac/.test(ua) ? 'Mac' : 'Computer';
  return N() ? system : `${/Edg/.test(ua) ? 'Edge' : /Firefox/.test(ua) ? 'Firefox' : /Chrome/.test(ua) ? 'Chrome' : 'Browser'} on ${system}`;
}

export const phoneKey = () => { try { return N()?.phoneKey?.() || ''; } catch { return ''; } };
export const bioReady = () => Boolean(N()?.bioReady?.());
export const askBio = (title) => new Promise((done) => { window.__najamBio = done; N().askBio(title); });

export function printPage(name = 'Najam Print') {
  if (N()) N().print(name); else window.print();
}

export function printImage(src, name, width) {
  document.querySelector('.print-image')?.remove();
  const box = document.createElement('div');
  box.className = 'print-area print-image';
  const img = new Image();
  img.onload = () => setTimeout(() => printPage(name), 60);
  if (width) img.style.width = width;
  img.src = src;
  box.append(img);
  document.body.append(box);
  // Kept until the next print: Android reads the page after print() returns.
  window.addEventListener('afterprint', () => box.remove(), { once: true });
}

export async function saveBlob(blob, name) {
  if (N()) {
    const b64 = await new Promise((ok) => { const r = new FileReader(); r.onload = () => ok(r.result.split(',')[1]); r.readAsDataURL(blob); });
    N().save(b64, name, blob.type.split(';')[0]);
    return;
  }
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}

const base64 = (blob) => new Promise((ok) => { const r = new FileReader(); r.onload = () => ok(r.result.split(',')[1]); r.readAsDataURL(blob); });
const testFile = () => new File(['x'], 'a.pdf', { type: 'application/pdf' });
export const canSendFile = () => { if (N()) return Boolean(N().shareFile); try { return Boolean(navigator.canShare?.({ files: [testFile()] })); } catch { return false; } };
/** Opens the phone's share list with a file in it. */
export async function sendFile(file) {
  if (N()?.shareFile) { N().shareFile(await base64(file), file.name, file.type); return; }
  await navigator.share({ files: [file], title: file.name }).catch(() => {});
}

export const nativeNotify = (title, body, pic) => {
  if (!N()) return false;
  if (pic && N().notifyPic) N().notifyPic(title, body, pic); else N().notify(title, body);
  return true;
};
export const canNudge = () => Boolean(N()?.nudges);
export const setNudges = (list) => { try { N()?.nudges?.(JSON.stringify(list)); } catch { /* older app */ } };
export const askNotify = () => { if (!N()) return false; N().askNotify(); return true; };
let bar = false; // the last style: true is white icons
export const barNow = () => bar;
export const barStyle = (dark) => { bar = dark; try { window.Capacitor?.Plugins?.SystemBars?.setStyle({ style: dark ? 'DARK' : 'LIGHT' }); } catch { /* web */ } };
