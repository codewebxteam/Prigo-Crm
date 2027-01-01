let audioCtx: AudioContext | null = null;

function getFaviconLink(): HTMLLinkElement | null {
  if (typeof document === 'undefined') return null;
  return document.querySelector<HTMLLinkElement>('link[rel="icon"]');
}

function buildBadgeFaviconSvg(count: number): string {
  const label = count > 99 ? '99+' : String(count);
  const fontSize = label.length >= 3 ? 22 : label.length === 2 ? 26 : 30;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">
    <rect width="64" height="64" rx="16" fill="#008069"/>
    <text x="27" y="44" font-family="-apple-system,Segoe UI,Roboto,sans-serif" font-size="36" font-weight="800" fill="#ffffff" text-anchor="middle">P</text>
    <circle cx="46" cy="18" r="16" fill="#e11d48" stroke="#ffffff" stroke-width="3"/>
    <text x="46" y="${fontSize === 22 ? 25 : 27}" font-family="-apple-system,Segoe UI,Roboto,sans-serif" font-size="${fontSize}" font-weight="800" fill="#ffffff" text-anchor="middle">${label}</text>
  </svg>`;
  return `data:image/svg+xml,${encodeURIComponent(svg)}`;
}

export function updateAppBadgeAndTab(unreadCount: number): void {
  if (typeof document === 'undefined') return;
  const safeCount = Math.max(0, Math.floor(unreadCount));

  document.title = safeCount > 0 ? `(${safeCount}) Prigo CRM` : 'Prigo CRM';

  const link = getFaviconLink();
  if (link) {
    link.href = safeCount > 0 ? buildBadgeFaviconSvg(safeCount) : '/icon.svg';
  }

  const nav = navigator as Navigator & {
    setAppBadge?: (contents?: number) => Promise<void>;
    clearAppBadge?: () => Promise<void>;
  };
  if (typeof nav.setAppBadge === 'function' && typeof nav.clearAppBadge === 'function') {
    if (safeCount > 0) {
      nav.setAppBadge(safeCount).catch(() => {});
    } else {
      nav.clearAppBadge().catch(() => {});
    }
  }
}

export function playMessageChime(): void {
  if (typeof window === 'undefined') return;
  try {
    const AudioContextCtor =
      window.AudioContext ||
      (window as Window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioContextCtor) return;
    if (!audioCtx) audioCtx = new AudioContextCtor();
    if (audioCtx.state === 'suspended') {
      audioCtx.resume().catch(() => {});
    }
    const now = audioCtx.currentTime;
    const tones = [
      { freq: 660, start: 0, dur: 0.1 },
      { freq: 880, start: 0.09, dur: 0.16 },
    ];
    for (const t of tones) {
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(t.freq, now + t.start);
      gain.gain.setValueAtTime(0.001, now + t.start);
      gain.gain.exponentialRampToValueAtTime(0.09, now + t.start + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, now + t.start + t.dur);
      osc.connect(gain);
      gain.connect(audioCtx.destination);
      osc.start(now + t.start);
      osc.stop(now + t.start + t.dur + 0.02);
    }
  } catch {
    // Browser autoplay policy may block audio before first user gesture
  }
}

export function showBrowserNotification(opts: {
  leadId: string;
  title: string;
  body: string;
  onClick?: () => void;
}): void {
  if (typeof window === 'undefined' || !('Notification' in window)) return;
  if (Notification.permission !== 'granted') return;

  const options: NotificationOptions & { renotify?: boolean } = {
    body: opts.body,
    icon: '/icon-192.png',
    badge: '/icon-192.png',
    tag: `prigo-lead-${opts.leadId}`,
    renotify: true,
    data: { leadId: opts.leadId },
  };

  // Android Chrome requires Service Worker registration.showNotification()
  // (which also drives the Android Home Screen notification dot / number badge)
  if ('serviceWorker' in navigator) {
    navigator.serviceWorker
      .getRegistration()
      .then((reg) => {
        if (reg) {
          return reg.showNotification(opts.title, options);
        }
        const notif = new Notification(opts.title, options);
        notif.onclick = () => {
          window.focus();
          opts.onClick?.();
          notif.close();
        };
      })
      .catch(() => {});
    return;
  }

  try {
    const notif = new Notification(opts.title, options);
    notif.onclick = () => {
      window.focus();
      opts.onClick?.();
      notif.close();
    };
  } catch {
    // Ignore unsupported webview notification errors
  }
}
