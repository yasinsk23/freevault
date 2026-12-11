import {
  BadgeCheck,
  Boxes,
  Clapperboard,
  Code2,
  GraduationCap,
  LayoutGrid,
  Palette,
  ShieldCheck,
  Sparkles,
  Wrench,
} from "lucide-react";

export const CATEGORY_ICONS = {
  sparkles: Sparkles,
  palette: Palette,
  clapperboard: Clapperboard,
  "layout-grid": LayoutGrid,
  "code-2": Code2,
  "shield-check": ShieldCheck,
  "graduation-cap": GraduationCap,
  wrench: Wrench,
  box: Boxes,
  verified: BadgeCheck,
};

export function CategoryIcon({ name, ...props }) {
  const Icon = CATEGORY_ICONS[name] || Boxes;
  return <Icon aria-hidden="true" {...props} />;
}
