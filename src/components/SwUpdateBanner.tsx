import { useEffect, useState, useRef } from 'react';
import { RefreshCw } from 'lucide-react';

export function SwUpdateBanner() {
  const [waitingWorker, setWaitingWorker] = useState<ServiceWorker | null>(null);
  const reloadingRef = useRef(false);

  useEffect(() => {
    if (!('serviceWorker' in navigator)) return;

    let mounted = true;
    let currentReg: ServiceWorkerRegistration | null = null;
    let installingWorker: ServiceWorker | null = null;

    const handleStateChange = () => {
      if (
        installingWorker &&
        installingWorker.state === 'installed' &&
        navigator.serviceWorker.controller &&
        mounted
      ) {
        setWaitingWorker(currentReg?.waiting || installingWorker);
      }
    };

    const handleUpdateFound = () => {
      if (!currentReg) return;
      if (installingWorker) {
        installingWorker.removeEventListener('statechange', handleStateChange);
      }
      installingWorker = currentReg.installing;
      if (installingWorker) {
        installingWorker.addEventListener('statechange', handleStateChange);
      }
    };

    const handleControllerChange = () => {
      if (reloadingRef.current) return;
      reloadingRef.current = true;
      window.location.reload();
    };

    navigator.serviceWorker.addEventListener('controllerchange', handleControllerChange);

    navigator.serviceWorker
      .getRegistration()
      .then((reg) => {
        if (!mounted || !reg) return;
        currentReg = reg;
        if (reg.waiting && navigator.serviceWorker.controller) {
          setWaitingWorker(reg.waiting);
        }
        reg.addEventListener('updatefound', handleUpdateFound);
      })
      .catch(() => {
        // Ignore registration read errors
      });

    return () => {
      mounted = false;
      navigator.serviceWorker.removeEventListener('controllerchange', handleControllerChange);
      currentReg?.removeEventListener('updatefound', handleUpdateFound);
      installingWorker?.removeEventListener('statechange', handleStateChange);
    };
  }, []);

  if (!waitingWorker) return null;

  const handleReload = () => {
    waitingWorker.postMessage({ type: 'SKIP_WAITING' });
  };

  return (
    <div
      role="status"
      aria-live="polite"
      className="sw-update-banner fixed left-4 right-4 z-[115] max-w-md mx-auto flex items-center justify-between gap-3 px-4 py-2 rounded-[8px] bg-[#2A2F34] text-[#FFFFFF] border border-[#3E454C] shadow-lg"
      style={{
        bottom: 'calc(76px + env(safe-area-inset-bottom))',
      }}
    >
      <span className="text-sm font-medium leading-tight">
        New version available
      </span>
      <button
        type="button"
        onClick={handleReload}
        className="min-h-[44px] px-4 rounded-[6px] bg-[#E0703A] text-[#1F2428] font-display text-sm font-extrabold uppercase tracking-[0.06em] inline-flex items-center gap-1.5 shrink-0 cursor-pointer hover:opacity-92 transition-opacity"
      >
        <RefreshCw className="w-4 h-4 shrink-0" aria-hidden="true" />
        <span>Reload</span>
      </button>
    </div>
  );
}
