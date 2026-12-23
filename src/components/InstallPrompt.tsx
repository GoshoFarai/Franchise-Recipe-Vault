import { useEffect, useState, useCallback, useRef } from 'react';
import { Share, PlusSquare, X } from 'lucide-react';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
}

function isStandaloneMode(): boolean {
  if (typeof window === 'undefined') return false;
  const displayModeStandalone =
    window.matchMedia?.('(display-mode: standalone)').matches ?? false;
  const iosStandalone =
    (window.navigator as Navigator & { standalone?: boolean }).standalone === true;
  return displayModeStandalone || iosStandalone;
}

function isIosSafariBrowser(): boolean {
  if (typeof window === 'undefined') return false;
  const ua = window.navigator.userAgent || '';
  const isIosDevice =
    /iPad|iPhone|iPod/.test(ua) ||
    (window.navigator.platform === 'MacIntel' && window.navigator.maxTouchPoints > 1);
  if (!isIosDevice) return false;
  const isOtherIosBrowser = /CriOS|FxiOS|EdgiOS|OPiOS|DuckDuckGo/.test(ua);
  const isSafari = /Safari/.test(ua);
  return isSafari && !isOtherIosBrowser;
}

export function usePwaInstall() {
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [installed, setInstalled] = useState<boolean>(() => isStandaloneMode());
  const [isIosSafari, setIsIosSafari] = useState<boolean>(() => isIosSafariBrowser());

  useEffect(() => {
    setInstalled(isStandaloneMode());
    setIsIosSafari(isIosSafariBrowser());

    const mq = window.matchMedia?.('(display-mode: standalone)');
    const handleDisplayModeChange = () => {
      setInstalled(isStandaloneMode());
    };
    mq?.addEventListener?.('change', handleDisplayModeChange);

    const handleBeforeInstallPrompt = (e: Event) => {
      e.preventDefault();
      if (!isStandaloneMode()) {
        setDeferredPrompt(e as BeforeInstallPromptEvent);
      }
    };

    const handleAppInstalled = () => {
      setInstalled(true);
      setDeferredPrompt(null);
    };

    window.addEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
    window.addEventListener('appinstalled', handleAppInstalled);

    return () => {
      mq?.removeEventListener?.('change', handleDisplayModeChange);
      window.removeEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
      window.removeEventListener('appinstalled', handleAppInstalled);
    };
  }, []);

  const promptAndroidInstall = useCallback(async () => {
    if (!deferredPrompt) return;
    await deferredPrompt.prompt();
    const { outcome } = await deferredPrompt.userChoice;
    if (outcome === 'accepted') {
      setInstalled(true);
      setDeferredPrompt(null);
    }
  }, [deferredPrompt]);

  const canInstallAndroid = !installed && Boolean(deferredPrompt);
  const canShowIosGuide = !installed && !canInstallAndroid && isIosSafari;
  const canShowInstallMenuItem = canInstallAndroid || canShowIosGuide;

  return {
    installed,
    canInstallAndroid,
    canShowIosGuide,
    canShowInstallMenuItem,
    promptAndroidInstall,
  };
}

interface IosInstallSheetProps {
  open: boolean;
  onClose: () => void;
}

export function IosInstallSheet({ open, onClose }: IosInstallSheetProps) {
  const closeButtonRef = useRef<HTMLButtonElement | null>(null);
  const dialogRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!open) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const rafId = window.requestAnimationFrame(() => {
      closeButtonRef.current?.focus();
    });

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
        return;
      }
      if (e.key === 'Tab' && dialogRef.current) {
        const focusable = Array.from(
          dialogRef.current.querySelectorAll<HTMLElement>(
            'a[href], button:not([disabled]), textarea:not([disabled]), input:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])'
          )
        ).filter((el) => el.offsetParent !== null);
        if (focusable.length === 0) return;
        const first = focusable[0];
        const last = focusable[focusable.length - 1];
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.cancelAnimationFrame(rafId);
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-[130] flex flex-col justify-end sm:items-center sm:justify-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="ios-install-sheet-title"
    >
      <div
        className="absolute inset-0 bg-black/55"
        onClick={onClose}
        aria-hidden="true"
      />
      <div
        ref={dialogRef}
        className="home-filter-sheet relative z-10 w-full max-w-lg sm:max-w-[520px] mx-auto rounded-t-[16px] sm:rounded-[12px] sm:border sm:border-[var(--sheet-divider)] overflow-hidden"
        style={{ paddingBottom: 'max(16px, env(safe-area-inset-bottom))' }}
      >
        <div className="px-4 pt-2.5 pb-3 border-b border-[var(--sheet-divider)]">
          <div
            className="w-10 h-1 rounded-full bg-[var(--sheet-divider)] mx-auto mb-2.5 sm:hidden"
            aria-hidden="true"
          />
          <div className="flex items-center justify-between gap-3">
            <h2
              id="ios-install-sheet-title"
              className="font-display text-2xl font-extrabold uppercase tracking-[0.04em] text-[var(--sheet-ink)] leading-none"
            >
              Install Recipe Vault
            </h2>
            <button
              ref={closeButtonRef}
              type="button"
              onClick={onClose}
              aria-label="Close install instructions"
              className="min-w-[44px] min-h-[44px] w-[44px] h-[44px] rounded-[6px] border border-[var(--sheet-chip-border)] bg-transparent text-[var(--sheet-ink)] inline-flex items-center justify-center shrink-0 cursor-pointer hover:bg-black/5 dark:hover:bg-white/10 transition-colors"
            >
              <X className="w-5 h-5" aria-hidden="true" />
            </button>
          </div>
        </div>

        <ol className="px-4 py-5 space-y-4">
          <li className="flex items-center gap-3.5">
            <span className="w-11 h-11 rounded-[6px] border border-[var(--sheet-divider)] bg-[var(--sheet-note-bg)] text-[var(--sheet-ink)] inline-flex items-center justify-center shrink-0">
              <Share className="w-5 h-5" aria-hidden="true" />
            </span>
            <p className="text-[15px] leading-snug text-[var(--sheet-ink)]">
              <strong className="font-semibold">1.</strong> Tap the{' '}
              <strong className="font-semibold">Share</strong> button in Safari.
            </p>
          </li>
          <li className="flex items-center gap-3.5">
            <span className="w-11 h-11 rounded-[6px] border border-[var(--sheet-divider)] bg-[var(--sheet-note-bg)] text-[var(--sheet-ink)] inline-flex items-center justify-center shrink-0">
              <PlusSquare className="w-5 h-5" aria-hidden="true" />
            </span>
            <p className="text-[15px] leading-snug text-[var(--sheet-ink)]">
              <strong className="font-semibold">2.</strong> Tap{' '}
              <strong className="font-semibold">Add to Home Screen</strong>.
            </p>
          </li>
        </ol>
      </div>
    </div>
  );
}
