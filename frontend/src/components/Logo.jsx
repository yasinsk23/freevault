import { useId } from "react";
import { Link } from "react-router-dom";

const GEAR_TEETH_ANGLES = [0, 45, 90, 135, 180, 225, 270, 315];

export function LogoMark({ size = 32, className = "" }) {
  const rawId = useId();
  const uid = rawId.replace(/[^a-zA-Z0-9_-]/g, "");
  const gradientId = `fv-logo-gradient-${uid}`;
  const maskId = `fv-logo-crescent-${uid}`;
  const gradientUrl = `url(#${gradientId})`;

  return (
    <svg
      className={className}
      width={size}
      height={size}
      viewBox="0 0 64 64"
      role="img"
      aria-label="FreeVault logo"
    >
      <defs>
        <linearGradient id={gradientId} x1="0.1" y1="0" x2="0.9" y2="1">
          <stop offset="0" stopColor="#ffc2cf" />
          <stop offset="0.45" stopColor="#ff7095" />
          <stop offset="1" stopColor="#93032e" />
        </linearGradient>
        <mask id={maskId}>
          <rect width="64" height="64" fill="#000" />
          <circle cx="31.6" cy="25" r="7.6" fill="#fff" />
          <circle cx="35.8" cy="22.2" r="6.4" fill="#000" />
        </mask>
      </defs>
      <rect width="64" height="64" rx="17" fill="#151515" />
      <rect
        x="1"
        y="1"
        width="62"
        height="62"
        rx="16"
        fill="none"
        stroke={gradientUrl}
        strokeOpacity="0.4"
      />
      <g fill={gradientUrl}>
        {GEAR_TEETH_ANGLES.map((angle) => (
          <rect
            key={angle}
            x="29.4"
            y="2.6"
            width="5.2"
            height="9.4"
            rx="1.9"
            transform={`rotate(${angle} 32 25)`}
          />
        ))}
      </g>
      <circle cx="32" cy="25" r="13.35" fill="none" stroke={gradientUrl} strokeWidth="6.3" />
      <rect width="64" height="64" fill={gradientUrl} mask={`url(#${maskId})`} />
      <g fill={gradientUrl}>
        <rect x="28.4" y="35.5" width="7.2" height="22.5" rx="3.3" />
        <rect x="34.2" y="43.6" width="8.2" height="4.3" rx="1.6" />
        <rect x="34.2" y="50.6" width="6.4" height="4.3" rx="1.6" />
      </g>
    </svg>
  );
}

export default function Logo({ compact = false }) {
  return (
    <Link to="/" className="brand" aria-label="FreeVault home">
      <LogoMark />
      {!compact && (
        <span className="brand-word">
          Free<span>Vault</span>
        </span>
      )}
    </Link>
  );
}
