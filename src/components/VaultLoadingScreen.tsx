import { useEffect, useState } from "react";
import { ChevronDown } from "lucide-react";

const STATUS_MESSAGES = [
  "SIMMERING DATA...",
  "UNSEALING PANTRY...",
  "PREPARING RECIPES...",
  "VERIFYING ALLERGENS...",
];

interface VaultLoadingScreenProps {
  userName?: string | null;
  userRole?: string | null;
  statusMessages?: string[];
  className?: string;
}

export function VaultLoadingScreen({
  userName = null,
  userRole = null,
  statusMessages = STATUS_MESSAGES,
  className = "",
}: VaultLoadingScreenProps) {
  const [statusIndex, setStatusIndex] = useState(0);

  useEffect(() => {
    if (statusMessages.length <= 1) return;
    const interval = window.setInterval(() => {
      setStatusIndex((prev) => (prev + 1) % statusMessages.length);
    }, 2800);
    return () => window.clearInterval(interval);
  }, [statusMessages.length]);

  const activeMessage = statusMessages[statusIndex] || statusMessages[0];

  return (
    <div
      className={`rv-loader fixed inset-0 z-50 flex flex-col select-none ${className}`}
      role="status"
      aria-live="polite"
      aria-label="Preparing your Recipe Vault"
    >
      <style>{`
        .rv-loader {
          --rv-bg: #f4f1ea;
          --rv-header: #f4f1ea;
          --rv-header-border: rgba(27, 26, 24, 0.08);
          --rv-ink: #1b1a18;
          --rv-muted: #59544b;
          --rv-accent-light: #f2a65a;
          --rv-accent: #d97c2b;
          --rv-accent-mid: #c2661a;
          --rv-accent-deep: #8f4310;
          --rv-glow: rgba(217, 124, 43, 0.20);
          --rv-glow-soft: rgba(242, 166, 90, 0.09);
          --rv-steam: rgba(194, 102, 26, 0.30);
          --rv-sub: #c2661a;
          background-color: var(--rv-bg);
          color: var(--rv-ink);
        }
        .dark .rv-loader {
          --rv-bg: #161618;
          --rv-header: #161618;
          --rv-header-border: rgba(255, 255, 255, 0.06);
          --rv-ink: #f7f5f0;
          --rv-muted: #a9a59d;
          --rv-accent-light: #fde2bd;
          --rv-accent: #f2a65a;
          --rv-accent-mid: #e08d3c;
          --rv-accent-deep: #b85d19;
          --rv-glow: rgba(242, 166, 90, 0.26);
          --rv-glow-soft: rgba(242, 166, 90, 0.10);
          --rv-steam: rgba(242, 166, 90, 0.34);
          --rv-sub: rgba(242, 166, 90, 0.85);
        }
        @keyframes rv-cloche-breath {
          0%, 100% { transform: scale(1); }
          50% { transform: scale(1.018); }
        }
        @keyframes rv-wheel-spin {
          from { transform: rotate(0deg); }
          to { transform: rotate(360deg); }
        }
        @keyframes rv-steam-drift {
          0% {
            transform: translateY(10px) scaleY(0.82);
            opacity: 0;
          }
          28% {
            opacity: 0.48;
          }
          65% {
            transform: translateY(-10px) scaleY(1.04);
            opacity: 0.30;
          }
          100% {
            transform: translateY(-24px) scaleY(0.92);
            opacity: 0;
          }
        }
        @keyframes rv-halo-pulse {
          0%, 100% {
            opacity: 0.72;
            transform: scale(0.96);
          }
          50% {
            opacity: 1;
            transform: scale(1.04);
          }
        }
        @keyframes rv-orbit-float-a {
          0%, 100% {
            transform: translate(0, 0);
            opacity: 0.55;
          }
          50% {
            transform: translate(3px, -5px);
            opacity: 1;
          }
        }
        @keyframes rv-orbit-float-b {
          0%, 100% {
            transform: translate(0, 0);
            opacity: 0.45;
          }
          50% {
            transform: translate(-4px, -4px);
            opacity: 0.95;
          }
        }
        @keyframes rv-dot-pulse {
          0%, 100% {
            opacity: 0.45;
            transform: scale(0.85);
          }
          50% {
            opacity: 1;
            transform: scale(1.3);
          }
        }
        @keyframes rv-swoosh-pulse {
          0%, 100% { opacity: 0.45; }
          50% { opacity: 0.9; }
        }
        @keyframes rv-status-in {
          from {
            opacity: 0;
            transform: translateY(3px);
          }
          to {
            opacity: 0.9;
            transform: translateY(0);
          }
        }
        .rv-cloche-body {
          transform-origin: 150px 158px;
          animation: rv-cloche-breath 4.4s ease-in-out infinite;
        }
        .rv-vault-wheel {
          transform-origin: 150px 146px;
          animation: rv-wheel-spin 16s linear infinite;
        }
        .rv-steam-1 {
          transform-origin: 186px 104px;
          animation: rv-steam-drift 3.4s ease-in-out infinite;
        }
        .rv-steam-2 {
          transform-origin: 204px 106px;
          animation: rv-steam-drift 3.9s ease-in-out infinite 1.1s;
        }
        .rv-halo {
          animation: rv-halo-pulse 4.2s ease-in-out infinite;
        }
        .rv-particle-a {
          animation: rv-orbit-float-a 3.2s ease-in-out infinite;
        }
        .rv-particle-b {
          animation: rv-orbit-float-b 3.8s ease-in-out infinite 0.9s;
        }
        .rv-particle-c {
          animation: rv-orbit-float-a 4.1s ease-in-out infinite 1.6s;
        }
        .rv-swoosh {
          animation: rv-swoosh-pulse 3.6s ease-in-out infinite;
        }
        .rv-status-sub {
          animation: rv-status-in 340ms ease-out;
        }
        .rv-dot {
          animation: rv-dot-pulse 1.6s ease-in-out infinite;
        }
        @media (prefers-reduced-motion: reduce) {
          .rv-cloche-body,
          .rv-vault-wheel,
          .rv-steam-1,
          .rv-steam-2,
          .rv-halo,
          .rv-particle-a,
          .rv-particle-b,
          .rv-particle-c,
          .rv-swoosh,
          .rv-status-sub,
          .rv-dot {
            animation: none !important;
          }
        }
      `}</style>

      {/* Top App Bar */}
      <header
        className="w-full shrink-0 border-b pt-[env(safe-area-inset-top)]"
        style={{
          backgroundColor: "var(--rv-header)",
          borderBottomColor: "var(--rv-header-border)",
        }}
      >
        <div className="header-bar-inner">
          <div className="header-row-1">
            <span className="header-title" style={{ color: "var(--rv-ink)" }}>
              RECIPE VAULT
            </span>
            {userName && (
              <div className="flex items-center gap-1.5 min-w-0 max-w-[55%]">
                <div className="flex flex-col items-end min-w-0">
                  <span
                    className="font-body text-[15px] font-semibold leading-[1.2] truncate max-w-full"
                    style={{ color: "var(--rv-ink)" }}
                  >
                    {userName}
                  </span>
                  {userRole && (
                    <span
                      className="font-body text-[12px] font-medium leading-[1.2] truncate max-w-full"
                      style={{ color: "var(--rv-muted)" }}
                    >
                      {userRole}
                    </span>
                  )}
                </div>
                <ChevronDown
                  className="w-[18px] h-[18px] shrink-0"
                  style={{ color: "var(--rv-ink)" }}
                  aria-hidden="true"
                />
              </div>
            )}
          </div>
        </div>
      </header>

      {/* Centered Cloche-Vault Graphic & Status */}
      <div className="flex-1 flex flex-col items-center justify-center px-6 pb-[calc(env(safe-area-inset-bottom)+32px)]">
        <div className="relative flex items-center justify-center w-[168px] h-[148px] sm:w-[192px] sm:h-[170px]">
          {/* Soft ambient theme-matched amber glow behind dome */}
          <div
            className="rv-halo pointer-events-none absolute inset-[-18px] rounded-full"
            style={{
              background:
                "radial-gradient(ellipse 68% 58% at 50% 54%, var(--rv-glow) 0%, var(--rv-glow-soft) 44%, transparent 76%)",
            }}
            aria-hidden="true"
          />

          <svg
            viewBox="0 0 300 260"
            className="relative z-10 w-full h-full overflow-visible"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
            aria-hidden="true"
          >
            <defs>
              <filter id="rv-cloche-glow" x="-35%" y="-35%" width="170%" height="170%">
                <feGaussianBlur stdDeviation="2.6" result="blur" />
                <feMerge>
                  <feMergeNode in="blur" />
                  <feMergeNode in="SourceGraphic" />
                </feMerge>
              </filter>

              <filter id="rv-dot-glow" x="-150%" y="-150%" width="400%" height="400%">
                <feGaussianBlur stdDeviation="3" result="blur" />
                <feMerge>
                  <feMergeNode in="blur" />
                  <feMergeNode in="SourceGraphic" />
                </feMerge>
              </filter>

              {/* Warm amber-to-copper gradients matching app theme */}
              <linearGradient id="rv-dome-stroke" x1="18%" y1="15%" x2="88%" y2="85%">
                <stop offset="0%" style={{ stopColor: "var(--rv-accent-light)" }} />
                <stop offset="38%" style={{ stopColor: "var(--rv-accent)" }} />
                <stop offset="76%" style={{ stopColor: "var(--rv-accent-mid)" }} />
                <stop offset="100%" style={{ stopColor: "var(--rv-accent-deep)" }} />
              </linearGradient>

              <linearGradient id="rv-tray-stroke" x1="8%" y1="50%" x2="92%" y2="50%">
                <stop offset="0%" style={{ stopColor: "var(--rv-accent-light)" }} />
                <stop offset="40%" style={{ stopColor: "var(--rv-accent)" }} />
                <stop offset="78%" style={{ stopColor: "var(--rv-accent-mid)" }} />
                <stop offset="100%" style={{ stopColor: "var(--rv-accent-deep)" }} />
              </linearGradient>

              <linearGradient id="rv-wheel-stroke" x1="20%" y1="10%" x2="85%" y2="90%">
                <stop offset="0%" style={{ stopColor: "var(--rv-accent-light)" }} />
                <stop offset="52%" style={{ stopColor: "var(--rv-accent)" }} />
                <stop offset="100%" style={{ stopColor: "var(--rv-accent-deep)" }} />
              </linearGradient>

              <linearGradient id="rv-dome-fill" x1="50%" y1="10%" x2="50%" y2="100%">
                <stop offset="0%" style={{ stopColor: "var(--rv-accent)", stopOpacity: 0.14 }} />
                <stop offset="55%" style={{ stopColor: "var(--rv-accent)", stopOpacity: 0.06 }} />
                <stop offset="100%" style={{ stopColor: "var(--rv-accent-deep)", stopOpacity: 0.16 }} />
              </linearGradient>

              <linearGradient id="rv-steam-fill" x1="50%" y1="100%" x2="50%" y2="0%">
                <stop offset="0%" style={{ stopColor: "var(--rv-accent)", stopOpacity: 0.36 }} />
                <stop offset="65%" style={{ stopColor: "var(--rv-accent-light)", stopOpacity: 0.16 }} />
                <stop offset="100%" style={{ stopColor: "var(--rv-accent-light)", stopOpacity: 0 }} />
              </linearGradient>

              <linearGradient id="rv-swoosh-left" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" style={{ stopColor: "var(--rv-accent-light)", stopOpacity: 0 }} />
                <stop offset="50%" style={{ stopColor: "var(--rv-accent)", stopOpacity: 0.58 }} />
                <stop offset="100%" style={{ stopColor: "var(--rv-accent-mid)", stopOpacity: 0.1 }} />
              </linearGradient>

              <linearGradient id="rv-swoosh-right" x1="0%" y1="100%" x2="100%" y2="0%">
                <stop offset="0%" style={{ stopColor: "var(--rv-accent-mid)", stopOpacity: 0.08 }} />
                <stop offset="55%" style={{ stopColor: "var(--rv-accent)", stopOpacity: 0.58 }} />
                <stop offset="100%" style={{ stopColor: "var(--rv-accent-light)", stopOpacity: 0 }} />
              </linearGradient>
            </defs>

            {/* Delicate wispy steam tendrils rising from right shoulder */}
            <g>
              <path
                className="rv-steam-1"
                d="M188 106 C181 88, 195 72, 187 52 C185 45, 190 36, 193 29 C194 37, 191 45, 194 54 C202 72, 190 89, 193 106 Z"
                fill="url(#rv-steam-fill)"
              />
              <path
                className="rv-steam-2"
                d="M206 112 C202 96, 214 82, 207 65 C205 59, 210 52, 212 46 C213 53, 210 60, 213 67 C220 84, 209 98, 210 112 Z"
                fill="url(#rv-steam-fill)"
              />
            </g>

            {/* Faint tilted particle orbital swoosh arcs encircling the tray */}
            <g className="rv-swoosh">
              <path
                d="M 52 154 C 34 166, 38 180, 62 190"
                stroke="url(#rv-swoosh-left)"
                strokeWidth="2.6"
                strokeLinecap="round"
              />
              <path
                d="M 48 164 C 39 171, 44 181, 66 188"
                stroke="url(#rv-swoosh-left)"
                strokeWidth="1.4"
                strokeLinecap="round"
                opacity="0.7"
              />
              <path
                d="M 248 156 C 266 168, 261 182, 236 192"
                stroke="url(#rv-swoosh-right)"
                strokeWidth="2.6"
                strokeLinecap="round"
              />
              <path
                d="M 252 166 C 260 173, 255 182, 232 189"
                stroke="url(#rv-swoosh-right)"
                strokeWidth="1.4"
                strokeLinecap="round"
                opacity="0.7"
              />
            </g>

            {/* Floating glowing accent dots */}
            <g filter="url(#rv-dot-glow)">
              <circle className="rv-particle-a" cx="50" cy="148" r="2.8" style={{ fill: "var(--rv-accent-light)" }} />
              <circle className="rv-particle-b" cx="43" cy="160" r="1.8" style={{ fill: "var(--rv-accent)" }} />
              <circle className="rv-particle-c" cx="250" cy="154" r="2.4" style={{ fill: "var(--rv-accent)" }} />
              <circle className="rv-particle-a" cx="256" cy="168" r="3.2" style={{ fill: "var(--rv-accent-light)" }} />
              <circle className="rv-particle-b" cx="244" cy="182" r="1.7" style={{ fill: "var(--rv-accent-mid)" }} />
              <circle className="rv-particle-c" cx="188" cy="176" r="1.9" style={{ fill: "var(--rv-accent-light)" }} />
            </g>

            {/* Cloche + Vault Combination Wheel Assembly */}
            <g className="rv-cloche-body" filter="url(#rv-cloche-glow)">
              {/* Top Handle Knob + Collar Stem */}
              <path
                d="M144 92 L145 81 H155 L156 92"
                stroke="url(#rv-dome-stroke)"
                strokeWidth="2.6"
                strokeLinejoin="round"
                style={{ fill: "var(--rv-bg)" }}
              />
              <rect
                x="136"
                y="69"
                width="28"
                height="11.5"
                rx="5.75"
                stroke="url(#rv-dome-stroke)"
                strokeWidth="2.8"
                style={{ fill: "var(--rv-bg)" }}
              />
              <path
                d="M140.5 72.5 H152"
                style={{ stroke: "var(--rv-accent-light)" }}
                strokeWidth="1.4"
                strokeLinecap="round"
                opacity="0.65"
              />

              {/* Rear rim curve of serving tray (sits behind dome) */}
              <path
                d="M 54 186 C 54 179, 96 175, 150 175 C 204 175, 246 179, 246 186"
                stroke="url(#rv-tray-stroke)"
                strokeWidth="2.8"
                strokeLinecap="round"
                fill="none"
              />

              {/* Main Cloche Dome */}
              <path
                d="M 66 184 C 66 126, 102 91, 150 91 C 198 91, 234 126, 234 184"
                fill="url(#rv-dome-fill)"
                stroke="url(#rv-dome-stroke)"
                strokeWidth="3.2"
                strokeLinecap="round"
              />

              {/* Specular reflection highlight strokes on dome surface */}
              <path
                d="M 90 144 C 95 123, 110 107, 130 101"
                style={{ stroke: "var(--rv-accent-light)" }}
                strokeWidth="1.7"
                strokeLinecap="round"
                opacity="0.58"
              />
              <path
                d="M 190 174 C 204 170, 214 162, 221 151"
                style={{ stroke: "var(--rv-accent)" }}
                strokeWidth="1.4"
                strokeLinecap="round"
                opacity="0.38"
              />

              {/* Rotating Vault Combination Dial Wheel */}
              <g className="rv-vault-wheel" stroke="url(#rv-wheel-stroke)" strokeWidth="2.7">
                {[0, 45, 90, 135, 180, 225, 270, 315].map((angle) => (
                  <g key={angle} transform={`rotate(${angle} 150 146)`}>
                    <rect
                      x="147.2"
                      y="108.5"
                      width="5.6"
                      height="14.5"
                      rx="2.8"
                      style={{ fill: "var(--rv-bg)" }}
                    />
                    <line
                      x1="150"
                      y1="130"
                      x2="150"
                      y2="136.5"
                      strokeWidth="2.6"
                      strokeLinecap="round"
                    />
                  </g>
                ))}
                <circle
                  cx="150"
                  cy="146"
                  r="22"
                  fill="none"
                  strokeWidth="6"
                  style={{ stroke: "var(--rv-accent)", strokeOpacity: 0.14 }}
                />
                <circle cx="150" cy="146" r="23" fill="none" strokeWidth="2.6" />
                <circle cx="150" cy="146" r="16.5" fill="none" strokeWidth="2.2" />
                <circle cx="150" cy="146" r="9" style={{ fill: "var(--rv-bg)" }} strokeWidth="2.6" />
              </g>

              {/* Base Serving Tray Plate */}
              <path
                d="M 52 186 C 52 200, 96 208, 150 208 C 204 208, 248 200, 248 186"
                stroke="url(#rv-tray-stroke)"
                strokeWidth="3.1"
                strokeLinecap="round"
                style={{ fill: "var(--rv-bg)", fillOpacity: 0.72 }}
              />
              <path
                d="M 62 184 C 76 196, 224 196, 238 184"
                stroke="url(#rv-tray-stroke)"
                strokeWidth="2.2"
                strokeLinecap="round"
                opacity="0.9"
              />
              <path
                d="M 76 203 C 96 218, 204 218, 224 203"
                stroke="url(#rv-tray-stroke)"
                strokeWidth="2.5"
                strokeLinecap="round"
                opacity="0.85"
              />
            </g>
          </svg>
        </div>

        {/* Status Copy */}
        <div className="mt-4 flex flex-col items-center text-center gap-2.5">
          <p
            className="font-mono text-[13.5px] sm:text-[14px] font-medium uppercase tracking-[0.22em]"
            style={{ color: "var(--rv-ink)" }}
          >
            PREPARING YOUR VAULT...
          </p>

          <div className="min-h-[20px] flex items-center justify-center gap-2">
            <span
              key={activeMessage}
              className="rv-status-sub font-mono text-[11.5px] sm:text-[12px] uppercase tracking-[0.18em]"
              style={{ color: "var(--rv-sub)" }}
            >
              {activeMessage}
            </span>
            <span
              className="rv-dot inline-block w-[4px] h-[4px] rounded-full shrink-0"
              style={{ backgroundColor: "var(--rv-accent)" }}
              aria-hidden="true"
            />
          </div>
        </div>
      </div>
    </div>
  );
}
