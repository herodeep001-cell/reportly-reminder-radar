import { Activity, BarChart3, Bell, ClipboardCheck, ClipboardList, Crown, FileText, Gauge, Image, MessageSquare, Settings, ShieldCheck, ShoppingBag, Trophy, UserCheck, UserCircle, Users, UsersRound, Wallet } from "lucide-react";
import type { AccountRole } from "@/lib/account-roles";

export interface NavItem { to: string; label: string; icon: typeof Gauge }
export interface NavGroup { group: string; items: NavItem[] }

const account: NavItem[] = [
  { to: "/notifications", label: "Notifications", icon: Bell },
  { to: "/profile", label: "My Profile", icon: UserCircle },
];

/** Each role has its own menu; the pages a role may open are decided in src/lib/access.ts. */
const MENUS: Record<AccountRole, NavGroup[]> = {
  super_admin: [
    { group: "Organisation", items: [
      { to: "/dashboard", label: "Organisation Overview", icon: Gauge },
      { to: "/people", label: "All Users", icon: Users },
      { to: "/teams", label: "Team Management", icon: UsersRound },
      { to: "/approvals", label: "Approvals", icon: ClipboardCheck },
      { to: "/access", label: "Reporting Access", icon: ShieldCheck },
    ] },
    { group: "Records", items: [
      { to: "/reports", label: "All Reports", icon: FileText },
      { to: "/orders", label: "All Orders", icon: ShoppingBag },
      { to: "/finances", label: "Organisation Finances", icon: Wallet },
      { to: "/evidence", label: "Scouting Evidence", icon: Image },
      { to: "/attendance", label: "Attendance", icon: UserCheck },
    ] },
    { group: "Performance", items: [
      { to: "/analytics", label: "Organisation Analytics", icon: BarChart3 },
      { to: "/top-earners", label: "Top Earners", icon: Trophy },
      { to: "/feedback", label: "Feedback", icon: MessageSquare },
    ] },
    { group: "Control", items: [
      { to: "/settings", label: "Organisation Settings", icon: Settings },
      { to: "/activity", label: "Activity Log", icon: Activity },
    ] },
    { group: "My account", items: account },
  ],
  admin: [
    { group: "My team", items: [
      { to: "/dashboard", label: "Team Overview", icon: Gauge },
      { to: "/team", label: "My Team", icon: Users },
      { to: "/reports", label: "Team Reports", icon: FileText },
      { to: "/orders", label: "Team Orders", icon: ShoppingBag },
      { to: "/finances", label: "Team Finances", icon: Wallet },
      { to: "/evidence", label: "Scouting Evidence", icon: Image },
      { to: "/attendance", label: "Team Attendance", icon: UserCheck },
    ] },
    { group: "Performance", items: [
      { to: "/analytics", label: "Team Analytics", icon: BarChart3 },
      { to: "/top-earners", label: "Top Earners", icon: Trophy },
      { to: "/feedback", label: "Feedback", icon: MessageSquare },
    ] },
    { group: "My account", items: [{ to: "/report", label: "My Daily Report", icon: ClipboardList }, ...account] },
  ],
  member: [
    { group: "My work", items: [
      { to: "/dashboard", label: "My Dashboard", icon: Gauge },
      { to: "/report", label: "Daily Report", icon: ClipboardList },
      { to: "/reports", label: "My Reports", icon: FileText },
      { to: "/orders", label: "My Orders", icon: ShoppingBag },
      { to: "/finances", label: "My Balance", icon: Wallet },
    ] },
    { group: "My progress", items: [
      { to: "/analytics", label: "My Analytics", icon: BarChart3 },
      { to: "/attendance", label: "My Attendance", icon: UserCheck },
      { to: "/top-earners", label: "Top Earners", icon: Trophy },
      { to: "/feedback", label: "Feedback", icon: MessageSquare },
    ] },
    { group: "My account", items: [...account, { to: "/become-leader", label: "Become a Team Leader", icon: Crown }] },
  ],
};

export function navFor(role: AccountRole): NavGroup[] {
  return MENUS[role];
}
