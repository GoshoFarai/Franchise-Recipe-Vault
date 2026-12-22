interface ThemeToggleSwitchProps {
  theme: "light" | "dark";
  onToggle: () => void;
}

export function ThemeToggleSwitch({ theme, onToggle }: ThemeToggleSwitchProps) {
  const isDark = theme === "dark";
  const label = isDark ? "Switch to light mode" : "Switch to dark mode";

  return (
    <button
      type="button"
      role="switch"
      aria-checked={isDark}
      aria-label={label}
      title={label}
      onClick={onToggle}
      className="group relative min-w-[58px] min-h-[44px] px-0 flex items-center justify-center shrink-0 cursor-pointer bg-transparent border-0 rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--amber-gold)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--kitchen-header-bg)] active:scale-[0.95] transition-transform duration-150 motion-reduce:transition-none"
    >
      {/* Pill Sky Track */}
      <span
        aria-hidden="true"
        className="relative w-[56px] h-[28px] rounded-full overflow-hidden border transition-all duration-500 motion-reduce:transition-none"
        style={{
          background: isDark
            ? "linear-gradient(135deg, #0B1120 0%, #1E1B4B 58%, #312E81 100%)"
            : "linear-gradient(135deg, #0EA5E9 0%, #38BDF8 55%, #FDE68A 100%)",
          borderColor: isDark
            ? "rgba(199, 210, 254, 0.35)"
            : "rgba(255, 255, 255, 0.55)",
          boxShadow: isDark
            ? "inset 0 2px 5px rgba(2, 6, 23, 0.75), 0 0 10px rgba(99, 102, 241, 0.25)"
            : "inset 0 2px 4px rgba(2, 132, 199, 0.32), 0 0 10px rgba(251, 191, 36, 0.28)",
        }}
      >
        {/* Subtle Aurora Glow in Dark / Sun Wash in Light */}
        <span
          className="absolute inset-0 transition-opacity duration-500 motion-reduce:transition-none"
          style={{
            background:
              "radial-gradient(circle at 24% 35%, rgba(129, 140, 248, 0.38), transparent 62%)",
            opacity: isDark ? 1 : 0,
          }}
        />
        <span
          className="absolute inset-0 transition-opacity duration-500 motion-reduce:transition-none"
          style={{
            background:
              "radial-gradient(circle at 25% 50%, rgba(254, 240, 138, 0.55), transparent 58%)",
            opacity: isDark ? 0 : 1,
          }}
        />

        {/* Night Sky Stars & 4-Point Sparkle */}
        <svg
          viewBox="0 0 72 36"
          className="absolute inset-0 w-full h-full pointer-events-none transition-all duration-500 motion-reduce:transition-none"
          style={{
            opacity: isDark ? 1 : 0,
            transform: isDark ? "translateY(0)" : "translateY(6px) scale(0.8)",
          }}
        >
          <path
            d="M15 8 L16.2 11.4 L19.6 12.6 L16.2 13.8 L15 17.2 L13.8 13.8 L10.4 12.6 L13.8 11.4 Z"
            fill="#FEF9C3"
            className="transition-transform duration-700 origin-[15px_12.6px] group-hover:scale-125 motion-reduce:transition-none"
          />
          <circle cx="27" cy="9" r="1.4" fill="#E0E7FF" opacity="0.95" />
          <circle cx="23" cy="23" r="1.1" fill="#C7D2FE" opacity="0.85" />
          <circle cx="11" cy="25" r="0.9" fill="#FFFFFF" opacity="0.7" />
          <path
            d="M31 18 L31.6 19.7 L33.3 20.3 L31.6 20.9 L31 22.6 L30.4 20.9 L28.7 20.3 L30.4 19.7 Z"
            fill="#C7D2FE"
            opacity="0.9"
          />
        </svg>

        {/* Day Sky Clouds */}
        <svg
          viewBox="0 0 72 36"
          className="absolute inset-0 w-full h-full pointer-events-none transition-all duration-500 motion-reduce:transition-none"
          style={{
            opacity: isDark ? 0 : 1,
            transform: isDark ? "translateY(8px) translateX(5px)" : "translateY(0) translateX(0)",
          }}
        >
          <path
            d="M42 29 C42 25.5 45 23 48.5 23.2 C49.8 19.6 53.2 17 57.2 17 C62.3 17 66.5 21.1 66.5 26.2 C66.5 26.5 66.5 26.8 66.4 27.1 C68.5 27.6 70 29.5 70 31.7 L42 31.7 Z"
            fill="rgba(255, 255, 255, 0.9)"
          />
          <path
            d="M36 16 C36 13.8 37.8 12 40 12.1 C40.8 10 42.9 8.5 45.3 8.5 C48.4 8.5 51 11 51 14.1 C51 14.4 51 14.7 50.9 15 L36 15 Z"
            fill="rgba(255, 255, 255, 0.65)"
            className="transition-transform duration-700 group-hover:translate-x-[2px] motion-reduce:transition-none"
          />
        </svg>

        {/* Orbiting Ring Halo Behind Orb */}
        <span
          className="absolute top-[3px] left-[3px] w-[20px] h-[20px] rounded-full pointer-events-none transition-transform duration-500 motion-reduce:transition-none"
          style={{
            transform: isDark
              ? "translateX(28px) scale(1.25)"
              : "translateX(0px) scale(1.4)",
            transitionTimingFunction: "cubic-bezier(0.34, 1.56, 0.64, 1)",
            background: isDark
              ? "radial-gradient(circle, rgba(165, 180, 252, 0.34) 0%, transparent 70%)"
              : "radial-gradient(circle, rgba(254, 240, 138, 0.58) 0%, transparent 70%)",
          }}
        />

        {/* Sliding Sun / Eclipse-Moon Orb */}
        <span
          className="absolute top-[3px] left-[3px] w-[20px] h-[20px] rounded-full overflow-hidden transition-all duration-500 motion-reduce:transition-none"
          style={{
            transform: isDark
              ? "translateX(28px) rotate(-18deg)"
              : "translateX(0px) rotate(0deg)",
            transitionTimingFunction: "cubic-bezier(0.34, 1.56, 0.64, 1)",
            background: isDark
              ? "linear-gradient(145deg, #F8FAFC 0%, #CBD5E1 65%, #94A3B8 100%)"
              : "linear-gradient(145deg, #FEF08A 0%, #FBBF24 55%, #EA580C 100%)",
            boxShadow: isDark
              ? "0 0 10px rgba(199, 210, 254, 0.65), inset -1.5px -1.5px 3px rgba(71, 85, 105, 0.35)"
              : "0 0 11px rgba(251, 191, 36, 0.8), inset -1.5px -1.5px 3px rgba(194, 65, 12, 0.35)",
          }}
        >
          {/* Moon Craters */}
          <span
            className="absolute top-[4.5px] left-[5px] w-[4px] h-[4px] rounded-full bg-slate-400/55 transition-opacity duration-300 motion-reduce:transition-none"
            style={{ opacity: isDark ? 1 : 0 }}
          />
          <span
            className="absolute top-[11px] left-[9px] w-[3px] h-[3px] rounded-full bg-slate-400/45 transition-opacity duration-300 motion-reduce:transition-none"
            style={{ opacity: isDark ? 1 : 0 }}
          />
          <span
            className="absolute top-[9px] left-[4px] w-[2px] h-[2px] rounded-full bg-slate-400/40 transition-opacity duration-300 motion-reduce:transition-none"
            style={{ opacity: isDark ? 1 : 0 }}
          />

          {/* Eclipse Shadow Mask — slides in on dark mode to carve a crisp crescent */}
          <span
            className="absolute -top-[3px] -right-[2px] w-[16px] h-[16px] rounded-full transition-transform duration-500 motion-reduce:transition-none"
            style={{
              background: "linear-gradient(135deg, #1E1B4B 0%, #26235C 100%)",
              transform: isDark
                ? "translate(0px, 0px) scale(1)"
                : "translate(14px, -11px) scale(0.35)",
              transitionTimingFunction: "cubic-bezier(0.34, 1.56, 0.64, 1)",
            }}
          />
        </span>
      </span>
    </button>
  );
}
