// Reads the writing in a picture, on the phone. The first time it fetches the reader for that language (3 to 8 MB).
export const READS = [['eng', 'English'], ['hin', 'हिंदी'], ['mar', 'मराठी'], ['urd', 'اردو']];
let kept = null; // { key, worker }
export async function readWords(blob, langs, step) {
  const key = langs.join('+');
  if (kept && kept.key !== key) { kept.worker.terminate(); kept = null; }
  if (!kept) {
    const { createWorker } = await import('tesseract.js');
    const at = new URL('./ocr/', document.baseURI).href;
    const worker = await createWorker(langs, 1, { workerPath: `${at}worker.min.js`, corePath: at.replace(/\/$/, ''), langPath: at.replace(/\/$/, ''), gzip: true, logger: (m) => kept?.step?.(m) ?? step?.(m) });
    kept = { key, worker };
  }
  kept.step = step;
  const { data } = await kept.worker.recognize(blob);
  return data.text.replace(/[ \t]+\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim();
}
export const stopWords = () => { kept?.worker.terminate(); kept = null; };
