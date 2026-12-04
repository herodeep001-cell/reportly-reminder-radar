import { Activity, BarChart3, Bell, ClipboardCheck, ClipboardList, FileText, Gauge, MessageSquare, Settings, ShieldCheck, ShoppingBag, Trophy, UserCircle, Users, Wallet, Crown } from "lucide-react";
import type { Role } from "@/hooks/use-me";

export interface NavItem { to: string; label: string; icon: typeof Gauge; roles?: Role[] }

export const NAV: { group: string; items: NavItem[] }[] = [
  {
    group: "Daily work",
    items: [
      { to: "/dashboard", label: "Dashboard", icon: Gauge },
      { to: "/report", label: "Daily Report", icon: ClipboardList },
      { to: "/reports", label: "Report History", icon: FileText },
      { to: "/orders", label: "Orders", icon: ShoppingBag },
      { to: "/finances", label: "Finances", icon: Wallet },
    ],
  },
  {
    group: "Performance",
    items: [
      { to: "/analytics", label: "Analytics", icon: BarChart3 },
      { to: "/top-earners", label: "Top Earners", icon: Trophy },
      { to: "/feedback", label: "Feedback", icon: MessageSquare },
    ],
  },
  {
    group: "Team",
    items: [
      { to: "/team", label: "My Team", icon: Users, roles: ["admin"] },
      { to: "/people", label: "All Users", icon: Users, roles: ["super_admin"] },
      { to: "/approvals", label: "Approvals", icon: ClipboardCheck, roles: ["super_admin"] },
      { to: "/access", label: "Reporting Access", icon: ShieldCheck, roles: ["super_admin"] },
      { to: "/become-leader", label: "Become a Team Leader", icon: Crown, roles: ["member"] },
    ],
  },
  {
    group: "Account",
    items: [
      { to: "/notifications", label: "Notifications", icon: Bell },
      { to: "/profile", label: "My Profile", icon: UserCircle },
      { to: "/settings", label: "Organisation Settings", icon: Settings, roles: ["super_admin"] },
      { to: "/activity", label: "Activity Log", icon: Activity, roles: ["super_admin"] },
    ],
  },
];
