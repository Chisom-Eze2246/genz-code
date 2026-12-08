import { CSSProperties, ReactNode, useEffect, useRef, useState } from 'react';

/* ------------------------------------------------------------------ */
/* In-view hook: flips once when the element approaches the viewport   */
/* ------------------------------------------------------------------ */
export function useInView<T extends HTMLElement = HTMLDivElement>(rootMargin = '0px 0px -12% 0px') {
  const ref = useRef<T>(null);
  const [inView, setInView] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (
      window.matchMedia('(prefers-reduced-motion: reduce)').matches ||
      typeof IntersectionObserver === 'undefined'
    ) {
      setInView(true);
      return;
    }
    const io = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setInView(true);
          io.disconnect();
        }
      },
      { rootMargin, threshold: 0.01 }
    );
    io.observe(el);
    return () => io.disconnect();
  }, [rootMargin]);

  return { ref, inView };
}

/* ------------------------------------------------------------------ */
/* Asterisk ornament (the ✳ used through the inspo)                    */
/* ------------------------------------------------------------------ */
export const Asterisk = ({
  className = '',
  spin = false,
  strokeWidth = 1.6,
}: {
  className?: string;
  spin?: boolean;
  strokeWidth?: number;
}) => (
  <svg
    viewBox="0 0 24 24"
    aria-hidden="true"
    className={`inline-block ${spin ? 'animate-spin-slow' : ''} ${className}`}
    fill="none"
    stroke="currentColor"
    strokeWidth={strokeWidth}
    strokeLinecap="round"
  >
    <path d="M12 2v20M2 12h20M4.9 4.9l14.2 14.2M19.1 4.9 4.9 19.1" />
  </svg>
);

/* ------------------------------------------------------------------ */
/* Blur-in text: letters resolve from a soft blur, one after another   */
/* ------------------------------------------------------------------ */
export const BlurText = ({
  text,
  className = '',
  delay = 0,
  step = 28,
  play = true,
}: {
  text: string;
  className?: string;
  delay?: number;
  step?: number;
  play?: boolean;
}) => {
  // Keep each word on one line; animate letter by letter inside it.
  const words = text.split(' ');
  let index = 0;
  return (
    <span className={className} aria-label={text} role="text">
      {words.map((word, w) => (
        <span key={w} aria-hidden="true" className="inline-block whitespace-nowrap">
          {Array.from(word).map((ch) => {
            const i = index++;
            return (
              <span
                key={i}
                className={`blur-char ${play ? 'blur-char-in' : ''}`}
                style={{ animationDelay: `${delay + i * step}ms` }}
              >
                {ch}
              </span>
            );
          })}
          {w < words.length - 1 && (index++, ' ')}
        </span>
      ))}
    </span>
  );
};

/* ------------------------------------------------------------------ */
/* Iridescent "3D" art: layered CSS gradients standing in for renders  */
/* ------------------------------------------------------------------ */
export type IriVariant = 'cubes' | 'stripes' | 'swirl' | 'rings' | 'glass' | 'blue';

// Decorative block: plain black, no gradients or imagery.
export const IriArt = ({ className = '' }: { variant?: IriVariant; className?: string; scrim?: boolean }) => (
  <div className={`absolute inset-0 bg-[#0b0b0d] ${className}`} aria-hidden="true" />
);

/* ------------------------------------------------------------------ */
/* Fork arrow: a thick stem that splits outward (the inspo's ⅄ shape)  */
/* ------------------------------------------------------------------ */
export const ForkArrow = ({ className = '', id }: { className?: string; id: string }) => (
  <svg viewBox="0 0 200 260" className={className} aria-hidden="true" fill="none">
    <defs>
      <linearGradient id={`fork-${id}`} x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor="#ffffff" stopOpacity="0" />
        <stop offset="0.45" stopColor="#d9dbe1" stopOpacity="0.9" />
        <stop offset="1" stopColor="#bfc2ca" />
      </linearGradient>
    </defs>
    <path
      d="M100 0 V150 M100 150 C100 205 55 205 22 250 M100 150 C100 205 145 205 178 250"
      stroke={`url(#fork-${id})`}
      strokeWidth="26"
      strokeLinecap="butt"
    />
  </svg>
);

/* Brand mark built from two arcs: blue on the left, red/orange right */
export const YMark = ({ className = '' }: { className?: string }) => (
  <svg viewBox="0 0 240 170" className={className} aria-hidden="true" fill="none">
    <defs>
      <linearGradient id="ym-l" x1="0" x2="1" y1="0" y2="0">
        <stop offset="0" stopColor="#2b44ff" />
        <stop offset="1" stopColor="#6a5bff" />
      </linearGradient>
      <linearGradient id="ym-r" x1="0" x2="1" y1="1" y2="0">
        <stop offset="0" stopColor="#ffb000" />
        <stop offset="0.45" stopColor="#ff3b30" />
        <stop offset="1" stopColor="#ff6a8a" />
      </linearGradient>
    </defs>
    <path d="M20 10 C20 80 60 100 120 110" stroke="url(#ym-l)" strokeWidth="34" />
    <path d="M220 10 C220 80 180 100 120 110" stroke="url(#ym-r)" strokeWidth="34" />
    <path d="M120 105 V170" stroke="url(#ym-r)" strokeWidth="34" />
    <g fill="#ffffff" opacity="0.85">
      {[0, 1, 2].map((r) =>
        [0, 1, 2].map((c) => <circle key={`${r}-${c}`} cx={14 + c * 8} cy={10 + r * 8} r="1.8" />)
      )}
    </g>
  </svg>
);

/* ------------------------------------------------------------------ */
/* Card shell for iridescent wallet-style cards                        */
/* ------------------------------------------------------------------ */
export const IriCard = ({
  variant,
  image,
  imageAlt = '',
  title,
  subtitle,
  number,
  className = '',
  style,
}: {
  variant?: IriVariant;
  image?: string;
  imageAlt?: string;
  title?: string;
  subtitle?: string;
  number?: string;
  className?: string;
  style?: CSSProperties;
}) => (
  <div
    className={`relative isolate overflow-hidden rounded-[22px] bg-white shadow-[0_30px_60px_-20px_rgba(40,40,90,0.35)] ring-1 ring-white/70 ${className}`}
    style={style}
  >
    {variant && <IriArt variant={variant} />}
    {image && (
      <img
        src={image}
        alt={imageAlt}
        loading="lazy"
        decoding="async"
        className="absolute inset-0 w-full h-full object-cover object-left-top"
      />
    )}
    {number && (
      <span className="absolute right-4 bottom-3 text-[2.6em] font-semibold leading-none text-transparent [-webkit-text-stroke:1px_rgba(30,30,50,0.55)] tracking-tight">
        {number}
      </span>
    )}
    {(title || subtitle) && (
      <div className="absolute left-4 bottom-4 text-[#15161b]">
        {title && <p className="text-[0.9em] font-bold leading-tight">{title}</p>}
        {subtitle && <p className="text-[0.7em] opacity-70 leading-tight">{subtitle}</p>}
      </div>
    )}

  </div>
);

/* ------------------------------------------------------------------ */
/* Dark tiled wall backdrop                                            */
/* ------------------------------------------------------------------ */
export const TileWall = ({ children, className = '' }: { children?: ReactNode; className?: string }) => (
  <div className={`relative tile-wall ${className}`}>
    <div aria-hidden="true" className="absolute inset-0 tile-wall-light pointer-events-none" />
    {children}
  </div>
);
