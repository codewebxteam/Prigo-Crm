/**
 * Keeps mobile web/PWA layout height tightly synced with `window.visualViewport`
 * so the virtual keyboard pushes chat composers and form inputs cleanly into view
 * on both Android Chrome and iOS Safari, and restores cleanly when closed.
 */
export function initMobileViewport(): () => void {
  if (typeof window === 'undefined') return () => {};

  const root = document.documentElement;
  const vv = window.visualViewport;
  let baselineHeight = Math.max(window.innerHeight, vv?.height ?? 0);
  let rafId = 0;

  const isMobile = () => window.matchMedia('(max-width: 1023px)').matches;

  const isEditable = (el: EventTarget | null): el is HTMLElement => {
    if (!(el instanceof HTMLElement)) return false;
    const tag = el.tagName;
    return tag === 'INPUT' || tag === 'TEXTAREA' || el.isContentEditable;
  };

  const scrollFocusedIntoView = () => {
    const active = document.activeElement;
    if (!isEditable(active)) return;
    if (active.dataset.noAutoscroll === 'true') return;
    // Let viewport height update settle first
    window.setTimeout(() => {
      active.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }, 60);
  };

  const syncViewport = () => {
    if (rafId) cancelAnimationFrame(rafId);
    rafId = requestAnimationFrame(() => {
      if (!isMobile() || !vv) {
        root.style.removeProperty('--app-height');
        root.style.removeProperty('--app-offset-top');
        root.classList.remove('keyboard-open');
        return;
      }

      const currentHeight = Math.round(vv.height);
      const offsetTop = Math.max(0, Math.round(vv.offsetTop));

      // Track baseline height when no input is focused (handles orientation change & address bar)
      if (!isEditable(document.activeElement) || currentHeight > baselineHeight) {
        baselineHeight = Math.max(window.innerHeight, currentHeight);
      }

      const keyboardHeight = baselineHeight - currentHeight;
      const keyboardOpen = isEditable(document.activeElement) && keyboardHeight > 120;

      root.style.setProperty('--app-height', `${currentHeight}px`);
      root.style.setProperty('--app-offset-top', `${offsetTop}px`);

      if (keyboardOpen) {
        root.classList.add('keyboard-open');
        scrollFocusedIntoView();
      } else {
        root.classList.remove('keyboard-open');
      }
    });
  };

  const handleFocusIn = (e: FocusEvent) => {
    if (!isMobile() || !isEditable(e.target)) return;
    syncViewport();
    if (!(e.target instanceof HTMLElement) || e.target.dataset.noAutoscroll !== 'true') {
      window.setTimeout(() => {
        (e.target as HTMLElement).scrollIntoView({ behavior: 'smooth', block: 'center' });
      }, 280);
    }
  };

  const handleFocusOut = () => {
    if (!isMobile()) return;
    window.setTimeout(() => {
      if (!isEditable(document.activeElement)) {
        root.classList.remove('keyboard-open');
        window.scrollTo(0, 0);
        syncViewport();
      }
    }, 100);
  };

  const handleOrientationChange = () => {
    baselineHeight = window.innerHeight;
    syncViewport();
  };

  syncViewport();
  vv?.addEventListener('resize', syncViewport);
  vv?.addEventListener('scroll', syncViewport);
  window.addEventListener('resize', syncViewport);
  window.addEventListener('orientationchange', handleOrientationChange);
  document.addEventListener('focusin', handleFocusIn);
  document.addEventListener('focusout', handleFocusOut);

  return () => {
    if (rafId) cancelAnimationFrame(rafId);
    vv?.removeEventListener('resize', syncViewport);
    vv?.removeEventListener('scroll', syncViewport);
    window.removeEventListener('resize', syncViewport);
    window.removeEventListener('orientationchange', handleOrientationChange);
    document.removeEventListener('focusin', handleFocusIn);
    document.removeEventListener('focusout', handleFocusOut);
  };
}
