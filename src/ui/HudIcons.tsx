import type { HudMenuId, ResourcePlaceholderItem, SeasonId } from '../data/worldConfig';

interface IconProps {
  className?: string;
}

export function ResourceIcon({
  id,
  className = 'w-4 h-4 shrink-0',
}: {
  id: ResourcePlaceholderItem['id'];
  className?: string;
}) {
  switch (id) {
    case 'grain':
      return (
        <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
          <path
            d="M12 20V5m0 3c-3 0-5-1.6-5-4 3 0 5 1.5 5 4zm0 4c-3 0-5-1.6-5-4 3 0 5 1.5 5 4zm0 4c-3 0-5-1.6-5-4 3 0 5 1.5 5 4zm0-8c3 0 5-1.6 5-4-3 0-5 1.5-5 4zm0 4c3 0 5-1.6 5-4-3 0-5 1.5-5 4zm0 4c3 0 5-1.6 5-4-3 0-5 1.5-5 4z"
            fill="#d9b25f"
            stroke="#2a1f12"
            strokeWidth="1.4"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      );
    case 'food':
      return (
        <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
          <path
            d="M4 14c0-4.2 3.6-7 8-7s8 2.8 8 7v2.5c0 1.4-1.1 2.5-2.5 2.5h-11C5.1 19 4 17.9 4 16.5V14z"
            fill="#c9844b"
            stroke="#2a1f12"
            strokeWidth="1.5"
          />
          <path d="M8.5 9.5l1.5 3m4-3l-1 3" stroke="#5b3316" strokeWidth="1.4" strokeLinecap="round" />
        </svg>
      );
    case 'firewood':
      return (
        <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
          <path
            d="M4 17l13-11 3 3-13 11H4v-3z"
            fill="#a4693c"
            stroke="#261910"
            strokeWidth="1.5"
            strokeLinejoin="round"
          />
          <path d="M6 7l12 10" stroke="#7d4a26" strokeWidth="2.4" strokeLinecap="round" />
        </svg>
      );
    case 'logs':
      return (
        <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
          <rect x="3" y="12" width="14" height="6" rx="2.5" fill="#8b5a34" stroke="#24180f" strokeWidth="1.5" />
          <circle cx="17" cy="15" r="3" fill="#cfa374" stroke="#24180f" strokeWidth="1.4" />
          <rect x="6" y="6" width="13" height="6" rx="2.5" fill="#9c693f" stroke="#24180f" strokeWidth="1.5" />
          <circle cx="19" cy="9" r="3" fill="#d9b183" stroke="#24180f" strokeWidth="1.4" />
        </svg>
      );
    case 'hides':
      return (
        <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
          <path
            d="M7 4l3 2h4l3-2 2 3-1.8 4.2L19 17l-3 3-4-1.5L8 20l-3-3 1.8-5.8L5 7l2-3z"
            fill="#a67c52"
            stroke="#261a11"
            strokeWidth="1.5"
            strokeLinejoin="round"
          />
        </svg>
      );
    case 'salt':
      return (
        <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
          <polygon
            points="12,3 19,8 17,19 7,19 5,8"
            fill="#dce4e8"
            stroke="#2b3338"
            strokeWidth="1.5"
            strokeLinejoin="round"
          />
          <path d="M12 3v16M5 8l7 4 7-4" stroke="#8fa0aa" strokeWidth="1.1" />
        </svg>
      );
    case 'iron':
      return (
        <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
          <polygon
            points="6,9 18,9 21,17 3,17"
            fill="#88939c"
            stroke="#1f252a"
            strokeWidth="1.5"
            strokeLinejoin="round"
          />
          <path d="M7.5 11.5h9" stroke="#c3cdd4" strokeWidth="1.3" strokeLinecap="round" />
        </svg>
      );
    case 'treasury':
      return (
        <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
          <circle cx="12" cy="12" r="8" fill="#d6a549" stroke="#2c1e0c" strokeWidth="1.6" />
          <circle cx="12" cy="12" r="5" fill="none" stroke="#6c4b14" strokeWidth="1.2" />
          <path d="M12 8.5v7M9.5 12h5" stroke="#53380d" strokeWidth="1.4" strokeLinecap="round" />
        </svg>
      );
  }
}

export function SeasonIcon({ season, className = 'w-4 h-4 shrink-0' }: { season: SeasonId; className?: string }) {
  switch (season) {
    case 'spring':
      return (
        <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
          <path d="M12 20V9M12 12c-4 0-7-2.5-7-6 4 0 7 2 7 6zm0 2c4 0 7-2.5 7-6-4 0-7 2-7 6z" fill="#82b366" stroke="#1f2b16" strokeWidth="1.4" strokeLinejoin="round" />
        </svg>
      );
    case 'summer':
      return (
        <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
          <circle cx="12" cy="12" r="4.5" fill="#dfb04f" stroke="#36240c" strokeWidth="1.4" />
          <path d="M12 3v3M12 18v3M3 12h3M18 12h3M5.6 5.6l2.1 2.1M16.3 16.3l2.1 2.1M18.4 5.6l-2.1 2.1M7.7 16.3l-2.1 2.1" stroke="#dfb04f" strokeWidth="1.6" strokeLinecap="round" />
        </svg>
      );
    case 'autumn':
      return (
        <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
          <path d="M12 3c4 3 6.5 6.5 5 11-1 3-3.5 4.5-5 5-1.5-.5-4-2-5-5-1.5-4.5 1-8 5-11z" fill="#cc7b3f" stroke="#2d1a0d" strokeWidth="1.5" />
          <path d="M12 7v14" stroke="#472711" strokeWidth="1.4" strokeLinecap="round" />
        </svg>
      );
    case 'winter':
      return (
        <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
          <path d="M12 3v18M3 12h18M5.8 5.8l12.4 12.4M18.2 5.8L5.8 18.2" stroke="#9cc4df" strokeWidth="1.8" strokeLinecap="round" />
          <circle cx="12" cy="12" r="2.2" fill="#e6f2fa" />
        </svg>
      );
  }
}

export function MenuIcon({ id, className = 'w-5 h-5 shrink-0' }: { id: HudMenuId; className?: string }) {
  switch (id) {
    case 'build':
      return (
        <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
          <path d="M4 11l8-6 8 6v9H4v-9z" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" />
          <path d="M9.5 20v-5.5h5V20" fill="none" stroke="currentColor" strokeWidth="1.6" />
        </svg>
      );
    case 'villagers':
      return (
        <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
          <circle cx="9" cy="8.5" r="3" fill="none" stroke="currentColor" strokeWidth="1.8" />
          <path d="M3.5 19c.6-3 2.7-4.8 5.5-4.8s4.9 1.8 5.5 4.8" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
          <circle cx="16.5" cy="9.5" r="2.3" fill="none" stroke="currentColor" strokeWidth="1.6" />
          <path d="M15.2 14.5c2.2.3 3.9 1.8 4.4 4.5" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
        </svg>
      );
    case 'trade':
      return (
        <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
          <path d="M12 4v15M6 8h12M6 8l-2.5 5h5L6 8zm12 0l-2.5 5h5L18 8zM8 19h8" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      );
    case 'world':
      return (
        <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
          <path d="M12 3l7 3v5.5c0 4.6-2.9 7.8-7 9.5-4.1-1.7-7-4.9-7-9.5V6l7-3z" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" />
          <path d="M12 7v9M8.5 11.5h7" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
        </svg>
      );
  }
}

export function PauseGlyph({ className = 'w-4 h-4' }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
      <rect x="6" y="5" width="4" height="14" rx="1" fill="currentColor" />
      <rect x="14" y="5" width="4" height="14" rx="1" fill="currentColor" />
    </svg>
  );
}

export function GearGlyph({ className = 'w-4 h-4' }: IconProps) {
  return (
    <svg viewBox="0 0 20 20" className={className} fill="none" aria-hidden="true">
      <circle cx="10" cy="10" r="3" stroke="currentColor" strokeWidth="1.7" />
      <path
        d="M10 2.5v2.2M10 15.3v2.2M2.5 10h2.2M15.3 10h2.2M4.7 4.7l1.6 1.6M13.7 13.7l1.6 1.6M15.3 4.7l-1.6 1.6M6.3 13.7l-1.6 1.6"
        stroke="currentColor"
        strokeWidth="1.7"
        strokeLinecap="round"
      />
    </svg>
  );
}
