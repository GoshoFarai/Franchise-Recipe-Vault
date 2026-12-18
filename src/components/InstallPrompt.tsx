import { useEffect, useState } from 'react';

export function InstallPrompt() {
  const [prompt, setPrompt] = useState<any>(null);

  useEffect(() => {
    const handler = (e: any) => {
      e.preventDefault();
      setPrompt(e);
    };
    window.addEventListener('beforeinstallprompt', handler);
    return () => window.removeEventListener('beforeinstallprompt', handler);
  }, []);

  if (!prompt) return null;

  const install = async () => {
    prompt.prompt();
    const { outcome } = await prompt.userChoice;
    if (outcome === 'accepted') setPrompt(null);
  };

  return (
    <button
      type="button"
      onClick={install}
      aria-label="Install Recipe Vault app"
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        justifyContent: 'center',
        gap: '4px',
        minHeight: '44px',
        padding: '0 12px',
        background: 'var(--kitchen-accent)',
        border: 'none',
        borderRadius: 'var(--kitchen-radius)',
        fontFamily: 'var(--font-display)',
        fontSize: '15px',
        fontWeight: '800',
        letterSpacing: '0.06em',
        textTransform: 'uppercase',
        color: 'var(--kitchen-ink)',
        cursor: 'pointer',
        whiteSpace: 'nowrap',
        flexShrink: 0,
      }}
    >
      Install
    </button>
  );
}
