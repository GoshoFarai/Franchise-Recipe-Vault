import { useEffect, useMemo, useState } from "react";
import { ChevronDown } from "lucide-react";

const STATUS_MESSAGES = [
  "Connecting to vault core (1/4)",
  "Syncing station recipes (2/4)",
  "Decrypting pantry notes (3/4)",
  "Verifying allergen tags (4/4)",
];

function buildGearPath(
  cx: number,
  cy: number,
  teeth: number,
  outerR: number,
  rootR: number,
  toothWidthRatio = 0.44
): string {
  const step = (Math.PI * 2) / teeth;
  const halfRoot = step * ((1 - toothWidthRatio) * 0.42);
  const halfTip = step * (toothWidthRatio * 0.34);
  const points: string[] = [];

  for (let i = 0; i < teeth; i++) {
    const a = i * step - Math.PI / 2;
    const p1x = cx + rootR * Math.cos(a - step * 0.5 + halfRoot);
    const p1y = cy + rootR * Math.sin(a - step * 0.5 + halfRoot);
    const p2x = cx + outerR * Math.cos(a - halfTip);
    const p2y = cy + outerR * Math.sin(a - halfTip);
    const p3x = cx + outerR * Math.cos(a + halfTip);
    const p3y = cy + outerR * Math.sin(a + halfTip);
    const p4x = cx + rootR * Math.cos(a + step * 0.5 - halfRoot);
    const p4y = cy + rootR * Math.sin(a + step * 0.5 - halfRoot);

    points.push(
      `${i === 0 ? "M" : "L"}${p1x.toFixed(2)},${p1y.toFixed(2)}`,
      `L${p2x.toFixed(2)},${p2y.toFixed(2)}`,
      `L${p3x.toFixed(2)},${p3y.toFixed(2)}`,
      `L${p4x.toFixed(2)},${p4y.toFixed(2)}`
    );
  }

  return `${points.join(" ")} Z`;
}

function buildDialTicks(cx: number, cy: number, radius: number, count: number) {
  return Array.from({ length: count }, (_, i) => {
    const angle = (i / count) * Math.PI * 2 - Math.PI / 2;
    const isMajor = i % 3 === 0;
    const innerR = isMajor ? radius - 9 : radius - 5;
    return {
      key: i,
      x1: cx + radius * Math.cos(angle),
      y1: cy + radius * Math.sin(angle),
      x2: cx + innerR * Math.cos(angle),
      y2: cy + innerR * Math.sin(angle),
      isMajor,
    };
  });
}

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
    }, 2200);
    return () => window.clearInterval(interval);
  }, [statusMessages.length]);

  const geometry = useMemo(
    () => ({
      topLeftGear: buildGearPath(109, 108, 10, 23, 17, 0.5),
      bottomRightGear: buildGearPath(209, 209, 11, 28, 21.5, 0.5),
      centerGear: buildGearPath(160, 160, 10, 21.5, 17.5, 0.48),
      dialTicks: buildDialTicks(160, 160, 62, 36),
    }),
    []
  );

  const activeMessage = statusMessages[statusIndex] || statusMessages[0];

  return (
    <div
      className={`fixed inset-0 z-50 flex flex-col bg-[#121314] text-[#EAECEF] select-none ${className}`}
      role="status"
      aria-live="polite"
      aria-label="Syncing Recipe Vault"
    >
      <style>{`
        @keyframes rv-orbit-cw {
          from { transform: rotate(0deg); }
          to { transform: rotate(360deg); }
        }
        @keyframes rv-orbit-ccw {
          from { transform: rotate(360deg); }
          to { transform: rotate(0deg); }
        }
        @keyframes rv-whisk-rock {
          0%, 100% { transform: rotate(-6deg); }
          50% { transform: rotate(7deg); }
        }
        @keyframes rv-dot-pulse {
          0%, 100% {
            opacity: 1;
            transform: scale(1);
            box-shadow: 0 0 8px rgba(16, 185, 129, 0.95), 0 0 16px rgba(16, 185, 129, 0.45);
          }
          50% {
            opacity: 0.42;
            transform: scale(0.84);
            box-shadow: 0 0 4px rgba(16, 185, 129, 0.45);
          }
        }
        @keyframes rv-status-fade {
          from {
            opacity: 0;
            transform: translateY(3px);
          }
          to {
            opacity: 1;
            transform: translateY(0);
          }
        }
        @keyframes rv-halo-breathe {
          0%, 100% { opacity: 0.78; transform: scale(0.98); }
          50% { opacity: 1; transform: scale(1.03); }
        }
        .rv-anim-orbit-outer {
          transform-origin: 160px 160px;
          animation: rv-orbit-cw 14s linear infinite;
        }
        .rv-anim-orbit-mid {
          transform-origin: 160px 160px;
          animation: rv-orbit-cw 22s linear infinite;
        }
        .rv-anim-orbit-inner {
          transform-origin: 160px 160px;
          animation: rv-orbit-ccw 26s linear infinite;
        }
        .rv-anim-gear-tl {
          transform-origin: 109px 108px;
          animation: rv-orbit-ccw 12s linear infinite;
        }
        .rv-anim-gear-br {
          transform-origin: 209px 209px;
          animation: rv-orbit-cw 16s linear infinite;
        }
        .rv-anim-gear-center {
          transform-origin: 160px 160px;
          animation: rv-orbit-cw 18s linear infinite;
        }
        .rv-anim-whisk {
          transform-origin: 160px 160px;
          animation: rv-whisk-rock 3.2s ease-in-out infinite;
        }
        .rv-anim-dot {
          animation: rv-dot-pulse 1.6s ease-in-out infinite;
        }
        .rv-anim-status {
          animation: rv-status-fade 320ms ease-out;
        }
        .rv-anim-halo {
          animation: rv-halo-breathe 4s ease-in-out infinite;
        }
        @media (prefers-reduced-motion: reduce) {
          .rv-anim-orbit-outer,
          .rv-anim-orbit-mid,
          .rv-anim-orbit-inner,
          .rv-anim-gear-tl,
          .rv-anim-gear-br,
          .rv-anim-gear-center,
          .rv-anim-whisk,
          .rv-anim-dot,
          .rv-anim-status,
          .rv-anim-halo {
            animation: none;
          }
        }
      `}</style>

      {/* Anchored Top App Bar */}
      <header
        className="w-full shrink-0 border-b pt-[env(safe-area-inset-top)]"
        style={{ backgroundColor: "#161618", borderBottomColor: "rgba(255, 255, 255, 0.06)" }}
      >
        <div className="header-bar-inner">
          <div className="header-row-1">
            <span className="header-title" style={{ color: "#ffffff" }}>RECIPE VAULT</span>
            {userName && (
              <div className="flex items-center gap-1.5 min-w-0 max-w-[55%]">
                <div className="flex flex-col items-end min-w-0">
                  <span className="font-body text-[15px] font-semibold leading-[1.2] text-white truncate max-w-full">
                    {userName}
                  </span>
                  {userRole && (
                    <span className="font-body text-[12px] font-medium leading-[1.2] text-[#AEB6BE] truncate max-w-full">
                      {userRole}
                    </span>
                  )}
                </div>
                <ChevronDown className="w-[18px] h-[18px] shrink-0" style={{ color: "rgba(255, 255, 255, 0.9)" }} aria-hidden="true" />
              </div>
            )}
          </div>
        </div>
      </header>

      {/* Centered Emblem & Status */}
      <div className="flex-1 flex flex-col items-center justify-center px-6 pb-[calc(env(safe-area-inset-bottom)+24px)]">
        <div className="relative flex items-center justify-center w-[280px] h-[280px] sm:w-[310px] sm:h-[310px]">
          {/* Soft ambient emerald radial glow */}
          <div
            className="rv-anim-halo pointer-events-none absolute inset-[-18px] rounded-full"
            style={{
              background:
                "radial-gradient(circle, rgba(16, 185, 129, 0.24) 0%, rgba(16, 185, 129, 0.10) 36%, rgba(20, 184, 166, 0.04) 58%, transparent 74%)",
            }}
            aria-hidden="true"
          />

          <svg
            viewBox="0 0 320 320"
            className="relative z-10 w-full h-full overflow-visible"
            aria-hidden="true"
          >
            <defs>
              <filter id="rv-emerald-glow" x="-40%" y="-40%" width="180%" height="180%">
                <feGaussianBlur stdDeviation="2.6" result="blur" />
                <feMerge>
                  <feMergeNode in="blur" />
                  <feMergeNode in="SourceGraphic" />
                </feMerge>
              </filter>
              <filter id="rv-node-glow" x="-120%" y="-120%" width="340%" height="340%">
                <feGaussianBlur stdDeviation="4.5" result="blur" />
                <feMerge>
                  <feMergeNode in="blur" />
                  <feMergeNode in="blur" />
                  <feMergeNode in="SourceGraphic" />
                </feMerge>
              </filter>
              <linearGradient id="rv-whisk-grad" x1="0%" y1="100%" x2="100%" y2="0%">
                <stop offset="0%" stopColor="#10b981" />
                <stop offset="60%" stopColor="#34d399" />
                <stop offset="100%" stopColor="#5eead4" />
              </linearGradient>
              <linearGradient id="rv-arc-grad" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#34d399" stopOpacity="0.95" />
                <stop offset="100%" stopColor="#10b981" stopOpacity="0.2" />
              </linearGradient>
            </defs>

            {/* Static faint orbital tracks */}
            <circle cx="160" cy="160" r="126" fill="none" stroke="#10b981" strokeOpacity="0.28" strokeWidth="1.25" />
            <circle cx="160" cy="160" r="102" fill="none" stroke="#10b981" strokeOpacity="0.22" strokeWidth="1.2" />

            {/* Outer clockwise orbit with bright teal/emerald nodes & glowing arc */}
            <g className="rv-anim-orbit-outer" filter="url(#rv-emerald-glow)">
              <path
                d="M 249.1 70.9 A 126 126 0 0 1 286 160"
                fill="none"
                stroke="#2dd4bf"
                strokeWidth="1.75"
                strokeLinecap="round"
                strokeOpacity="0.82"
              />
              <path
                d="M 70.9 249.1 A 126 126 0 0 1 34 160"
                fill="none"
                stroke="#10b981"
                strokeWidth="1.6"
                strokeLinecap="round"
                strokeOpacity="0.7"
              />
              {/* Top-right bright node */}
              <circle cx="249.1" cy="70.9" r="7.5" fill="#2dd4bf" filter="url(#rv-node-glow)" />
              <circle cx="249.1" cy="70.9" r="3.4" fill="#ccfbf1" />
              {/* Bottom-left bright node */}
              <circle cx="70.9" cy="249.1" r="7.2" fill="#10b981" filter="url(#rv-node-glow)" />
              <circle cx="70.9" cy="249.1" r="3.1" fill="#d1fae5" />
              {/* Subtle dim counter-node */}
              <circle cx="56" cy="196" r="3.5" fill="#10b981" fillOpacity="0.5" />
            </g>

            {/* Middle clockwise orbit with smaller teal data nodes */}
            <g className="rv-anim-orbit-mid" filter="url(#rv-emerald-glow)">
              <path
                d="M 160 58 A 102 102 0 0 1 262 160"
                fill="none"
                stroke="url(#rv-arc-grad)"
                strokeWidth="1.8"
                strokeLinecap="round"
              />
              <path
                d="M 160 262 A 102 102 0 0 1 58 160"
                fill="none"
                stroke="#10b981"
                strokeWidth="1.4"
                strokeOpacity="0.6"
                strokeLinecap="round"
              />
              <circle cx="262" cy="160" r="5" fill="#34d399" filter="url(#rv-node-glow)" />
              <circle cx="160" cy="262" r="5" fill="#2dd4bf" filter="url(#rv-node-glow)" />
              <circle cx="196" cy="64.5" r="3.2" fill="#10b981" fillOpacity="0.72" />
            </g>

            {/* Inner counter-clockwise partial data arcs */}
            <g className="rv-anim-orbit-inner" filter="url(#rv-emerald-glow)">
              <path
                d="M 118 85 A 86 86 0 0 1 206 87"
                fill="none"
                stroke="#34d399"
                strokeWidth="1.8"
                strokeLinecap="round"
                strokeOpacity="0.88"
              />
              <circle cx="206" cy="87" r="4.2" fill="#34d399" filter="url(#rv-node-glow)" />
              <path
                d="M 79 189 A 86 86 0 0 1 83 122"
                fill="none"
                stroke="#10b981"
                strokeWidth="1.5"
                strokeLinecap="round"
                strokeOpacity="0.7"
              />
              <circle cx="83" cy="122" r="3.2" fill="#2dd4bf" />
            </g>

            {/* Flanking small rotating cogs (tucked behind central dial) */}
            <g className="rv-anim-gear-tl" opacity="0.78" filter="url(#rv-emerald-glow)">
              <path
                d={geometry.topLeftGear}
                fill="#121314"
                stroke="#10b981"
                strokeWidth="1.7"
                strokeLinejoin="round"
              />
              <circle cx="109" cy="108" r="10.5" fill="none" stroke="#10b981" strokeWidth="1.4" />
            </g>

            <g className="rv-anim-gear-br" opacity="0.78" filter="url(#rv-emerald-glow)">
              <path
                d={geometry.bottomRightGear}
                fill="#121314"
                stroke="#10b981"
                strokeWidth="1.8"
                strokeLinejoin="round"
              />
              <circle cx="209" cy="209" r="13.5" fill="none" stroke="#10b981" strokeWidth="1.4" />
              <circle cx="209" cy="209" r="6" fill="none" stroke="#10b981" strokeOpacity="0.65" strokeWidth="1.2" />
            </g>

            {/* Central dial / vault ring */}
            <g filter="url(#rv-emerald-glow)">
              <circle cx="160" cy="160" r="68" fill="#121314" stroke="#10b981" strokeWidth="2.4" />
              <circle cx="160" cy="160" r="62.5" fill="none" stroke="#10b981" strokeOpacity="0.55" strokeWidth="1" />
              {geometry.dialTicks.map((tick) => (
                <line
                  key={tick.key}
                  x1={tick.x1}
                  y1={tick.y1}
                  x2={tick.x2}
                  y2={tick.y2}
                  stroke={tick.isMajor ? "#34d399" : "#10b981"}
                  strokeOpacity={tick.isMajor ? 0.9 : 0.45}
                  strokeWidth={tick.isMajor ? 1.5 : 1}
                  strokeLinecap="round"
                />
              ))}

              {/* Subtle kitchen beater / utensil line-art inside left side of dial */}
              <g stroke="#10b981" strokeOpacity="0.82" fill="none" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
                <path d="M 122 146 L 128 135 Q 130 132 134 134 L 138 136 Q 141 138 139 142 L 133 152 Q 131 155 127 153 L 123 151 Q 120 149 122 146 Z" fill="#121314" />
                <circle cx="131" cy="143.5" r="1.4" fill="#34d399" stroke="none" />
                <path d="M 124 154 C 118 164 119 175 125 182" />
                <rect x="115" y="177" width="8.5" height="9" rx="2" transform="rotate(-24 119 181.5)" fill="#121314" />
                <line x1="121.5" y1="184" x2="125" y2="188" />
              </g>
            </g>

            {/* Tilted kitchen whisk — rocks smoothly around the center hub */}
            <g className="rv-anim-whisk" filter="url(#rv-emerald-glow)">
              <g transform="rotate(44 160 160)">
                {/* Handle */}
                <rect
                  x="153.5"
                  y="175"
                  width="13"
                  height="52"
                  rx="6.5"
                  fill="#121314"
                  stroke="url(#rv-whisk-grad)"
                  strokeWidth="2.1"
                />
                {/* Subtle grip groove */}
                <line x1="160" y1="214" x2="160" y2="220" stroke="#10b981" strokeOpacity="0.6" strokeWidth="1.4" strokeLinecap="round" />

                {/* Whisk balloon wires (fanning upward from ferrule at y=144 to tip at y=74) */}
                <path
                  d="M 155.5 144 C 139 122 137 88 160 72 C 183 88 181 122 164.5 144"
                  fill="#121314"
                  fillOpacity="0.88"
                  stroke="url(#rv-whisk-grad)"
                  strokeWidth="2"
                  strokeLinecap="round"
                />
                <path
                  d="M 156.5 144 C 145 120 144 90 160 72 C 176 90 175 120 163.5 144"
                  fill="none"
                  stroke="#34d399"
                  strokeWidth="1.5"
                  strokeOpacity="0.92"
                />
                <path
                  d="M 158 144 C 151.5 120 151.5 92 160 72 C 168.5 92 168.5 120 162 144"
                  fill="none"
                  stroke="#5eead4"
                  strokeWidth="1.25"
                  strokeOpacity="0.82"
                />
                <line x1="160" y1="144" x2="160" y2="73" stroke="#34d399" strokeWidth="1.25" strokeOpacity="0.85" />
                {/* Ferrule collar */}
                <rect
                  x="154"
                  y="140"
                  width="12"
                  height="9"
                  rx="2.5"
                  fill="#121314"
                  stroke="#34d399"
                  strokeWidth="1.6"
                />
              </g>
            </g>

            {/* Center hub gear */}
            <g className="rv-anim-gear-center" filter="url(#rv-emerald-glow)">
              <path
                d={geometry.centerGear}
                fill="#121314"
                stroke="#34d399"
                strokeWidth="1.9"
                strokeLinejoin="round"
              />
              <circle cx="160" cy="160" r="10.5" fill="#121314" stroke="#10b981" strokeWidth="1.8" />
            </g>
          </svg>
        </div>

        {/* Status Copy */}
        <div className="mt-6 flex flex-col items-center text-center">
          <p className="font-mono text-[13.5px] sm:text-[14px] font-semibold uppercase tracking-[0.2em] text-[#F1F3F5]">
            SYNCING RECIPE VAULT...
          </p>

          <div className="mt-3 min-h-[22px] flex items-center justify-center gap-2.5">
            <span
              className="rv-anim-dot inline-block w-2 h-2 rounded-full bg-[#10b981] shrink-0"
              aria-hidden="true"
            />
            <span
              key={activeMessage}
              className="rv-anim-status font-body text-[13.5px] font-normal text-[#9BA3AC] tracking-[0.01em]"
            >
              {activeMessage}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
