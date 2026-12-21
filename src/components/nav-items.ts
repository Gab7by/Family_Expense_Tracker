import { ChartPie, History, House, Plus, Settings, Users } from "lucide-react";

export const NAV = [
  { href: "/", label: "Dashboard", icon: House },
  { href: "/history", label: "History", icon: History },
  { href: "/add", label: "Add expense", icon: Plus },
  { href: "/reports", label: "Reports", icon: ChartPie },
  { href: "/members", label: "Family members", icon: Users },
  { href: "/settings", label: "Settings", icon: Settings },
] as const;

export function isActive(pathname: string, href: string): boolean {
  return href === "/" ? pathname === "/" : pathname === href || pathname.startsWith(`${href}/`);
}
