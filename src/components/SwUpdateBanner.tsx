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

    const checkForUpdate = () => {
      currentReg?.update().catch(() => {
        // Ignore offline update check failures
      });
    };

    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        checkForUpdate();
      }
    };

    navigator.serviceWorker
      .getRegistration()
      .then((reg) => {
        if (!mounted || !reg) return;
        currentReg = reg;
        if (reg.waiting && navigator.serviceWorker.controller) {
          setWaitingWorker(reg.waiting);
        }
        reg.addEventListener('updatefound', handleUpdateFound);
        checkForUpdate();
      })
      .catch(() => {
        // Ignore registration read errors
      });

    document.addEventListener('visibilitychange', handleVisibilityChange);

    return () => {
      mounted = false;
      document.removeEventListener('visibilitychange', handleVisibilityChange);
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
      className="sw-update-banner fixed left-4 right-4 z-[115] max-w-md mx-auto flex items-center justify-between gap-3 px-4 py-2.5 rounded-[16px] bg-[#242427] text-[#f7f5f0] border border-white/[0.10] shadow-2xl"
      style={{
        bottom: 'calc(84px + env(safe-area-inset-bottom))',
      }}
    >
      <span className="text-sm font-medium leading-tight">
        New version available
      </span>
      <button
        type="button"
        onClick={handleReload}
        className="min-h-[48px] px-4 rounded-[12px] bg-[#f2a65a] text-[#161618] font-body text-[14px] font-bold inline-flex items-center gap-1.5 shrink-0 cursor-pointer hover:opacity-92 transition-opacity"
      >
        <RefreshCw className="w-4 h-4 shrink-0" aria-hidden="true" />
        <span>Reload</span>
      </button>
    </div>
  );
}
