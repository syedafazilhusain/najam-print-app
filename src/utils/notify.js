import { askNotify, nativeNotify } from '../lib/native';

// Shared in-app chime, vibration & Web Notification helper.
// Note: Fires instantly while the app/browser tab is open (for closed-screen FCM push, add Firebase later).

export function playChime(type = 'new') {
  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const notes = type === 'ready' ? [587.33, 783.99, 1046.5] : [523.25, 659.25, 783.99];
    notes.forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.frequency.value = freq;
      osc.type = 'sine';
      gain.gain.setValueAtTime(0.09, ctx.currentTime + i * 0.11);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + i * 0.11 + 0.32);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(ctx.currentTime + i * 0.11);
      osc.stop(ctx.currentTime + i * 0.11 + 0.34);
    });
  } catch {
    // ignore autoplay restriction
  }
}

export function triggerVibration() {
  try {
    if (typeof navigator !== 'undefined' && navigator.vibrate) {
      navigator.vibrate([180, 90, 180]);
    }
  } catch {
    // ignore
  }
}

export async function requestNotificationPermission() {
  if (askNotify()) return 'granted';
  try {
    if (typeof window === 'undefined' || !('Notification' in window)) return 'unsupported';
    if (Notification.permission === 'granted') return 'granted';
    if (Notification.permission === 'denied') return 'denied';
    return await Notification.requestPermission();
  } catch {
    return 'unsupported';
  }
}

export function sendDeviceNotification(title, body, tag = 'najam-order') {
  if (nativeNotify(title, body)) return true;
  try {
    if (typeof window === 'undefined' || !('Notification' in window)) return false;
    if (Notification.permission !== 'granted') return false;
    new Notification(title, {
      body,
      icon: './icons/customer-192.png',
      badge: './icons/customer-192.png',
      tag,
    });
    return true;
  } catch {
    return false;
  }
}

/**
 * Generates the strictly capped 3 day options: Today, Tomorrow, Day After (max 2 days ahead)
 */
export function getPickupDateOptions() {
  const base = new Date();
  const labels = ['Today', 'Tomorrow', 'Day After'];
  return labels.map((label, offset) => {
    const d = new Date(base);
    d.setDate(base.getDate() + offset);
    const shortDate = d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short' });
    return {
      offset,
      label,
      shortDate,
      fullLabel: `${label} (${shortDate})`,
    };
  });
}

export function formatTime12h(hhmm) {
  if (!hhmm || !hhmm.includes(':')) return hhmm || '';
  const [hStr, mStr] = hhmm.split(':');
  let h = parseInt(hStr, 10);
  const ampm = h >= 12 ? 'PM' : 'AM';
  h = h % 12 || 12;
  return `${h}:${mStr} ${ampm}`;
}
