import { Globe, Laptop, Monitor, Smartphone, Terminal } from "lucide-react";

const ICONS = {
  Windows: Monitor,
  macOS: Laptop,
  Linux: Terminal,
  Android: Smartphone,
  iOS: Smartphone,
  Web: Globe,
};

export default function PlatformList({ platforms = [], compact = false }) {
  if (!platforms.length) return null;
  return (
    <ul className={`platform-list ${compact ? "platform-list--compact" : ""}`} aria-label="Supported platforms">
      {platforms.map((platform) => {
        const Icon = ICONS[platform] || Monitor;
        return (
          <li key={platform} className="platform-chip">
            <Icon size={compact ? 12 : 14} aria-hidden="true" />
            <span>{platform}</span>
          </li>
        );
      })}
    </ul>
  );
}
