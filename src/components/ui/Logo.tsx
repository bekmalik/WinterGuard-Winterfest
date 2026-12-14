export function Logo({ className = "" }: { className?: string }) {
  return (
    <span className={`inline-flex items-center gap-2 ${className}`}>
      <svg viewBox="0 0 32 32" aria-hidden className="size-6">
        <path d="M16 2 4 7v8c0 7.5 5 12.8 12 15 7-2.2 12-7.5 12-15V7L16 2Z" fill="#0f1c33" stroke="#7ccbff" strokeWidth="1.6" />
        <g stroke="#d6efff" strokeWidth="1.6" strokeLinecap="round">
          <path d="M16 9v13M10.4 12.3l11.2 6.4M21.6 12.3l-11.2 6.4" />
        </g>
      </svg>
      <span className="font-semibold tracking-tight text-ink">
        Winter<span className="text-ice-300">Guard</span>
      </span>
    </span>
  );
}
