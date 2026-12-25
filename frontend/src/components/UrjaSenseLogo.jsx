export default function UrjaSenseLogo({ size = 34, showText = true, textClass = 'text-base' }) {
  return (
    <div className="inline-flex items-center gap-2.5 select-none">
      <svg
        width={size}
        height={size}
        viewBox="0 -4 80 88"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-label="UrjaSense logo"
        className="shrink-0"
      >
        {/* Mint Teal IoT Signal Arcs */}
        <path
          d="M15 19 Q40 -2 65 19"
          stroke="#2DD4BF"
          strokeWidth="5.5"
          strokeLinecap="round"
        />
        <path
          d="M24 27 Q40 12 56 27"
          stroke="#2DD4BF"
          strokeWidth="5.5"
          strokeLinecap="round"
        />
        {/* Rounded U Body (adapts to Light & Dark theme) */}
        <path
          d="M17 34 V53 C17 66.5 27.3 75 40 75 C52.7 75 63 66.5 63 53 V34"
          stroke="var(--text-primary)"
          strokeWidth="12"
          strokeLinecap="butt"
        />
        {/* Amber Gold Lightning Bolt */}
        <path
          d="M43 31 L29 51 H39.5 L36.5 66 L51 44 H40.5 Z"
          fill="#F59E0B"
        />
      </svg>

      {showText && (
        <span className={`font-bold tracking-tight leading-none ${textClass}`}>
          <span style={{ color: 'var(--text-primary)' }}>Urja</span>
          <span className="text-amber-500 dark:text-amber-400">Sense</span>
        </span>
      )}
    </div>
  );
}