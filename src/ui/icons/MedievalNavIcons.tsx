interface IconProps {
  readonly className?: string;
}

export function HeraldicShieldSvgIcon({ className = 'w-5 h-5' }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" aria-hidden="true">
      <path d="M12 2.5L20 6v6c0 5.1-3.3 8.5-8 10-4.7-1.5-8-4.9-8-10V6l8-3.5z" fill="#2b1e12" stroke="#d4a652" strokeWidth="1.6" />
      <path d="M7.5 14l1.5-5 3 2.5L15 9l1.5 5h-9z" fill="#d4a652" />
    </svg>
  );
}

export function NavBuildIcon({ className = 'w-4 h-4' }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true">
      <path d="M14.5 5.5l4 4-9.5 9.5H5v-4l9.5-9.5z" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M12 8l4 4" />
    </svg>
  );
}

export function NavCourtIcon({ className = 'w-4 h-4' }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true">
      <path d="M4 17l2-9 6 4 6-4 2 9H4z" strokeLinejoin="round" />
      <path d="M5 20h14" strokeLinecap="round" />
    </svg>
  );
}

export function NavRealmsIcon({ className = 'w-4 h-4' }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true">
      <path d="M4 10l8-6 8 6v10H4V10z" strokeLinejoin="round" />
      <path d="M9.5 20v-6h5v6" strokeLinejoin="round" />
    </svg>
  );
}

export function NavWarPeaceIcon({ className = 'w-4 h-4' }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true">
      <path d="M5 19L19 5M15 5h4v4M5 5l14 14M9 5H5v4" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function NavChronicleIcon({ className = 'w-4 h-4' }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true">
      <path d="M6 4h11a2 2 0 012 2v12a2 2 0 01-2 2H6a2 2 0 01-2-2V6a2 2 0 012-2z" />
      <path d="M8 9h7M8 13h7M8 17h4" strokeLinecap="round" />
    </svg>
  );
}

export function SunSvgIcon({ className = 'w-4 h-4' }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" stroke="#f0c869" strokeWidth="1.7" aria-hidden="true">
      <circle cx="12" cy="12" r="4.5" fill="#e5b34f" />
      <path d="M12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9l2.1 2.1M17 17l2.1 2.1M19.1 4.9L17 7M7 17l-2.1 2.1" strokeLinecap="round" />
    </svg>
  );
}

export function MoonSvgIcon({ className = 'w-4 h-4' }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="#d7dff2" stroke="#8ea3cc" strokeWidth="1.4" aria-hidden="true">
      <path d="M18.5 14.5A7 7 0 019.5 5.5a7 7 0 109 9z" strokeLinejoin="round" />
    </svg>
  );
}

export function WeatherSvgIcon({ weather, className = 'w-4 h-4' }: IconProps & { readonly weather: string }) {
  if (weather === 'snow' || weather === 'blizzard') {
    return (
      <svg viewBox="0 0 24 24" className={className} fill="none" stroke="#c8e2f8" strokeWidth="1.7" aria-hidden="true">
        <path d="M12 3v18M4.5 7.5l15 9M19.5 7.5l-15 9" strokeLinecap="round" />
      </svg>
    );
  }
  if (weather === 'storm') {
    return (
      <svg viewBox="0 0 24 24" className={className} fill="none" stroke="#f5cb5c" strokeWidth="1.8" aria-hidden="true">
        <path d="M13 3L6 14h5l-1 7 8-12h-5l0-6z" strokeLinejoin="round" />
      </svg>
    );
  }
  if (weather === 'rain') {
    return (
      <svg viewBox="0 0 24 24" className={className} fill="none" stroke="#8ec8ec" strokeWidth="1.7" aria-hidden="true">
        <path d="M6 13a4 4 0 010-8 5 5 0 019.5 1.5A3.5 3.5 0 0118 13H6z" />
        <path d="M8 17l-1 3M12 17l-1 3M16 17l-1 3" strokeLinecap="round" />
      </svg>
    );
  }
  return <SunSvgIcon className={className} />;
}

export function SoundSvgIcon({ muted, className = 'w-4 h-4' }: IconProps & { readonly muted: boolean }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true">
      <path d="M5 9v6h4l5 4V5L9 9H5z" strokeLinejoin="round" />
      {muted ? (
        <path d="M17 9l4 6M21 9l-4 6" strokeLinecap="round" />
      ) : (
        <path d="M17 8.5a5 5 0 010 7M19.5 6a8.5 8.5 0 010 12" strokeLinecap="round" />
      )}
    </svg>
  );
}
