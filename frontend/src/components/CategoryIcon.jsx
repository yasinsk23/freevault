import {
  BadgeCheck,
  BookOpen,
  Boxes,
  Clapperboard,
  Code2,
  Gamepad2,
  GraduationCap,
  LayoutGrid,
  Palette,
  ShieldCheck,
  Sparkles,
  Wand2,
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
  "book-open": BookOpen,
  "gamepad-2": Gamepad2,
  "wand-2": Wand2,
  wrench: Wrench,
  box: Boxes,
  verified: BadgeCheck,
};

export function CategoryIcon({ name, ...props }) {
  const Icon = CATEGORY_ICONS[name] || Boxes;
  return <Icon aria-hidden="true" {...props} />;
}
