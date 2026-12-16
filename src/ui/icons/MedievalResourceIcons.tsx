import type { HudClusterId } from '../../sim/hudClusters';

interface IconProps {
  readonly className?: string;
}

export function ClusterProvisionsIcon({ className = 'w-4 h-4' }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" stroke="#e5be75" strokeWidth="1.7" aria-hidden="true">
      <path d="M12 3v18M12 7c-2.5 0-4-1.5-4-3.5 2 0 4 1.2 4 3.5zm0 0c2.5 0 4-1.5 4-3.5-2 0-4 1.2-4 3.5z" strokeLinejoin="round" />
      <path d="M12 12c-2.8 0-4.5-1.6-4.5-3.8 2.2 0 4.5 1.3 4.5 3.8zm0 0c2.8 0 4.5-1.6 4.5-3.8-2.2 0-4.5 1.3-4.5 3.8z" strokeLinejoin="round" />
    </svg>
  );
}

export function ClusterMaterialsIcon({ className = 'w-4 h-4' }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" stroke="#c8a87e" strokeWidth="1.7" aria-hidden="true">
      <ellipse cx="7" cy="16" rx="3" ry="3.5" />
      <path d="M7 12.5h11a3 3.5 0 010 7H7" />
      <path d="M6 9l5-5 4 4-5 5M14 5l4 4" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function ClusterTreasuryIcon({ className = 'w-4 h-4' }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" stroke="#f0c869" strokeWidth="1.7" aria-hidden="true">
      <circle cx="12" cy="12" r="8" fill="#463216" />
      <path d="M12 7.5v9M9.5 10h4.5M9.5 14h4.5" strokeLinecap="round" />
    </svg>
  );
}

export function ClusterFolkIcon({ className = 'w-4 h-4' }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" stroke="#d8caa8" strokeWidth="1.7" aria-hidden="true">
      <circle cx="9" cy="8" r="3" />
      <path d="M4 19c0-2.8 2.2-5 5-5s5 2.2 5 5" strokeLinecap="round" />
      <circle cx="16.5" cy="9.5" r="2.2" />
      <path d="M15 14.5c2.2.3 4 2 4 4.5" strokeLinecap="round" />
    </svg>
  );
}

export function ClusterIconById({ id, className = 'w-4 h-4' }: IconProps & { readonly id: HudClusterId }) {
  if (id === 'provisions') return <ClusterProvisionsIcon className={className} />;
  if (id === 'materials') return <ClusterMaterialsIcon className={className} />;
  if (id === 'treasury') return <ClusterTreasuryIcon className={className} />;
  return <ClusterFolkIcon className={className} />;
}
