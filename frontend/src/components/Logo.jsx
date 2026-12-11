import { Link } from "react-router-dom";

export function LogoMark({ size = 32, className = "" }) {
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
        <linearGradient id="fv-logo-gradient" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#ff9db2" />
          <stop offset="1" stopColor="#93032e" />
        </linearGradient>
      </defs>
      <rect width="64" height="64" rx="18" fill="#151515" />
      <rect x="1" y="1" width="62" height="62" rx="17" fill="none" stroke="url(#fv-logo-gradient)" strokeOpacity=".34" />
      <circle cx="32" cy="31" r="16.5" fill="none" stroke="url(#fv-logo-gradient)" strokeWidth="3.2" />
      <circle cx="32" cy="31" r="5.2" fill="url(#fv-logo-gradient)" />
      <path d="M32 37.5v9" stroke="url(#fv-logo-gradient)" strokeWidth="3.4" strokeLinecap="round" />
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
