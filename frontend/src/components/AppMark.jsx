import { appInitials } from "../utils";
import { CategoryIcon } from "./CategoryIcon";

function nameHash(value) {
  return [...value].reduce((total, char) => (total * 31 + char.charCodeAt(0)) % 997, 7);
}

export default function AppMark({ app, size = "md" }) {
  const accent = app?.category?.accent || "#34d399";
  const hash = nameHash(app?.name || "FreeVault");
  const rotation = (hash % 30) - 15;
  return (
    <span
      className={`app-mark app-mark--${size}`}
      style={{
        "--mark-accent": accent,
        "--mark-rot": `${rotation}deg`,
      }}
      aria-hidden="true"
    >
      <span className="app-mark-grid" />
      <CategoryIcon className="app-mark-glyph" name={app?.category?.icon} size={size === "lg" ? 18 : 12} />
      <span className="app-mark-initials">{appInitials(app?.name)}</span>
    </span>
  );
}
