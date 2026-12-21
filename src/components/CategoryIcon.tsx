import {
  Church,
  CircleEllipsis,
  Droplets,
  Fuel,
  GraduationCap,
  HandHeart,
  HeartPulse,
  House,
  PartyPopper,
  Shirt,
  ShoppingBasket,
  Sofa,
  Tag,
  Wifi,
  Wrench,
  Zap,
  type LucideIcon,
} from "lucide-react";

const ICONS: Record<string, LucideIcon> = {
  "shopping-basket": ShoppingBasket,
  fuel: Fuel,
  zap: Zap,
  droplets: Droplets,
  wifi: Wifi,
  house: House,
  "graduation-cap": GraduationCap,
  "heart-pulse": HeartPulse,
  shirt: Shirt,
  sofa: Sofa,
  "hand-heart": HandHeart,
  "party-popper": PartyPopper,
  church: Church,
  wrench: Wrench,
  "circle-ellipsis": CircleEllipsis,
  tag: Tag,
};

export const CATEGORY_ICON_NAMES = Object.keys(ICONS);

export function CategoryIcon({ icon, className }: { icon: string; className?: string }) {
  const Icon = ICONS[icon] ?? Tag;
  return <Icon className={className} aria-hidden />;
}
