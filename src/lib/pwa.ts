import { create } from 'zustand';
import { registerSW } from 'virtual:pwa-register';

/**
 * Installable app (PWA): the install prompt, "installed" detection and app updates.
 *
 * Updates never reload on their own: a new version waits until the player taps "Update",
 * so nobody loses a game in progress.
 */

/** Chrome / Edge / Android: the browser's own install dialog, kept for our button. */
interface InstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

interface PwaState {
  /** Running as the installed app (home screen / desktop window). */
  standalone: boolean;
  /** The browser offers an install dialog (not on iPhone/iPad, see `ios`). */
  canInstall: boolean;
  /** iPhone / iPad: installing is manual, through the Share menu. */
  ios: boolean;
  /** A new version is downloaded and waits for a reload. */
  needRefresh: boolean;
}

export const usePwa = create<PwaState>(() => ({
  standalone: false,
  canInstall: false,
  ios: false,
  needRefresh: false,
}));

let promptEvent: InstallPromptEvent | null = null;
let updateSW: ((reload?: boolean) => Promise<void>) | null = null;

const UPDATE_CHECK_MS = 60 * 60 * 1000;

function isStandalone(): boolean {
  return (
    window.matchMedia('(display-mode: standalone)').matches ||
    window.matchMedia('(display-mode: window-controls-overlay)').matches ||
    (navigator as { standalone?: boolean }).standalone === true
  );
}

function isIos(): boolean {
  const ua = navigator.userAgent;
  return /iphone|ipad|ipod/i.test(ua) || (/macintosh/i.test(ua) && navigator.maxTouchPoints > 1);
}

/** Call once at startup, before React renders (the install event can fire early). */
export function initPwa(): void {
  usePwa.setState({ standalone: isStandalone(), ios: isIos() });

  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    promptEvent = e as InstallPromptEvent;
    usePwa.setState({ canInstall: true });
  });
  window.addEventListener('appinstalled', () => {
    promptEvent = null;
    usePwa.setState({ canInstall: false, standalone: true });
  });
  window
    .matchMedia('(display-mode: standalone)')
    .addEventListener('change', (e) => usePwa.setState({ standalone: e.matches }));

  if (!('serviceWorker' in navigator)) return;
  updateSW = registerSW({
    onNeedRefresh: () => usePwa.setState({ needRefresh: true }),
    onRegisteredSW: (_url, reg) => {
      if (!reg) return;
      // An installed app can stay open for days: look for a new version every hour.
      setInterval(() => {
        if (navigator.onLine) void reg.update().catch(() => undefined);
      }, UPDATE_CHECK_MS);
    },
  });
}

/** Opens the browser's install dialog. Resolves to true when the player accepted. */
export async function promptInstall(): Promise<boolean> {
  const e = promptEvent;
  if (!e) return false;
  promptEvent = null;
  usePwa.setState({ canInstall: false });
  await e.prompt();
  const { outcome } = await e.userChoice;
  return outcome === 'accepted';
}

/** Loads the new version (reloads the page). */
export function applyUpdate(): void {
  if (updateSW) void updateSW(true);
  else window.location.reload();
}

export function dismissUpdate(): void {
  usePwa.setState({ needRefresh: false });
}
