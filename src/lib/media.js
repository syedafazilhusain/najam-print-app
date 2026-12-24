// Gets a video or picture ready for the app, on the shop's own phone.
const toBlob = (canvas) => new Promise((ok, no) => {
  canvas.toBlob((b) => (b && b.type === 'image/webp' ? ok(b) : canvas.toBlob((j) => (j ? ok(j) : no(new Error('this picture did not open.'))), 'image/jpeg', 0.85)), 'image/webp', 0.82);
});
const draw = (from, w, h, max) => {
  const k = Math.min(1, max / Math.max(w, h));
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(w * k));
  c.height = Math.max(1, Math.round(h * k));
  c.getContext('2d').drawImage(from, 0, 0, c.width, c.height);
  return toBlob(c);
};

export async function pictureFrom(file) {
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    await new Promise((ok, no) => { img.onload = ok; img.onerror = () => no(new Error('this picture did not open.')); img.src = url; });
    return await draw(img, img.naturalWidth, img.naturalHeight, 1200);
  } finally { URL.revokeObjectURL(url); }
}

// The cover comes from one second into the video.
export async function filmFrom(file) {
  if (!/\.mp4$/i.test(file.name) && file.type !== 'video/mp4') throw new Error('choose an MP4 video.');
  if (file.size > 40 * 1048576) throw new Error(`this video is ${Math.round(file.size / 1048576)} MB. The limit is 40 MB.`);
  const url = URL.createObjectURL(file);
  try {
    const v = document.createElement('video');
    v.muted = true;
    v.playsInline = true;
    v.preload = 'auto';
    const wait = (what) => new Promise((ok, no) => {
      const t = setTimeout(() => no(new Error('this video did not open on this phone.')), 20000);
      v.addEventListener(what, () => { clearTimeout(t); ok(); }, { once: true });
      v.addEventListener('error', () => { clearTimeout(t); no(new Error('this video did not open on this phone.')); }, { once: true });
    });
    const open = wait('loadeddata');
    v.src = url;
    await open;
    const secs = Number.isFinite(v.duration) ? Math.round(v.duration) : 0;
    const there = wait('seeked');
    v.currentTime = Math.min(1, v.duration / 2 || 0.1);
    await there;
    return { secs, poster: await draw(v, v.videoWidth, v.videoHeight, 640) };
  } finally { URL.revokeObjectURL(url); }
}
