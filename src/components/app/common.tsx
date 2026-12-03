import type { ReactNode } from "react";
import { Download, Inbox, Loader2, TrendingDown, TrendingUp } from "lucide-react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { cn } from "@/lib/utils";
import { exportCSV, exportExcel } from "@/lib/export";
import { label } from "@/lib/format";

export function PageHeader({ title, description, actions }: { title: string; description?: string; actions?: ReactNode }) {
  return (
    <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
      <div className="min-w-0">
        <h1 className="text-2xl font-bold text-foreground sm:text-[1.7rem]">{title}</h1>
        {description && <p className="mt-1 text-sm text-muted-foreground">{description}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}

export function StatCard({
  label: l,
  value,
  hint,
  icon,
  trend,
  tone = "default",
}: {
  label: string;
  value: ReactNode;
  hint?: ReactNode;
  icon?: ReactNode;
  trend?: number | null;
  tone?: "default" | "success" | "warning" | "danger";
}) {
  return (
    <Card className="gap-0 py-4 shadow-none">
      <CardContent className="px-4">
        <div className="flex items-start justify-between gap-2">
          <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">{l}</p>
          {icon && <span className="shrink-0 text-muted-foreground [&_svg]:size-4">{icon}</span>}
        </div>
        <p
          className={cn(
            "mt-2 font-display text-2xl font-bold tabular-nums",
            tone === "success" && "text-success",
            tone === "warning" && "text-warning-foreground",
            tone === "danger" && "text-destructive",
          )}
        >
          {value}
        </p>
        <div className="mt-1 flex items-center gap-2 text-xs text-muted-foreground">
          {trend !== undefined && trend !== null && <Trend value={trend} />}
          {hint}
        </div>
      </CardContent>
    </Card>
  );
}

export function Trend({ value }: { value: number }) {
  if (!isFinite(value)) return null;
  const up = value >= 0;
  return (
    <span className={cn("inline-flex items-center gap-0.5 font-medium", up ? "text-success" : "text-destructive")}>
      {up ? <TrendingUp className="size-3" /> : <TrendingDown className="size-3" />}
      {Math.abs(value).toFixed(0)}%
    </span>
  );
}

export function pctChange(cur: number, prev: number) {
  if (prev === 0) return cur === 0 ? 0 : 100;
  return ((cur - prev) / prev) * 100;
}

export function Section({ title, actions, children, className }: { title: string; actions?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <Card className={cn("gap-3 shadow-none", className)}>
      <CardHeader className="flex flex-row items-center justify-between gap-2 space-y-0">
        <CardTitle className="font-display text-base">{title}</CardTitle>
        {actions}
      </CardHeader>
      <CardContent>{children}</CardContent>
    </Card>
  );
}

export function EmptyState({ title, description }: { title: string; description?: string }) {
  return (
    <div className="flex flex-col items-center justify-center rounded-lg border border-dashed px-6 py-10 text-center">
      <Inbox className="size-8 text-muted-foreground" />
      <p className="mt-3 text-sm font-medium">{title}</p>
      {description && <p className="mt-1 max-w-sm text-xs text-muted-foreground">{description}</p>}
    </div>
  );
}

export function Loading({ text = "Loading…" }: { text?: string }) {
  return (
    <div className="flex items-center justify-center gap-2 py-12 text-sm text-muted-foreground">
      <Loader2 className="size-4 animate-spin" /> {text}
    </div>
  );
}

export function ErrorBox({ error }: { error: unknown }) {
  const m = error instanceof Error ? error.message : typeof error === "object" && error && "message" in error ? String((error as { message: unknown }).message) : "Could not load data";
  return <div className="rounded-lg border border-destructive/30 bg-destructive/5 p-4 text-sm text-destructive">{m}</div>;
}

export function initials(name?: string | null) {
  return (name ?? "?")
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((s) => s[0]?.toUpperCase() ?? "")
    .join("");
}

export function PersonAvatar({ name, src, className }: { name?: string | null | undefined; src?: string | null | undefined; className?: string | undefined }) {
  return (
    <Avatar className={cn("size-8", className)}>
      {src && <AvatarImage src={src} alt={name ?? ""} />}
      <AvatarFallback className="bg-secondary text-xs font-semibold text-secondary-foreground">{initials(name)}</AvatarFallback>
    </Avatar>
  );
}

export function PersonChip({ name, sub, src }: { name?: string | null | undefined; sub?: string | null | undefined; src?: string | null | undefined }) {
  return (
    <div className="flex min-w-0 items-center gap-2">
      <PersonAvatar name={name} src={src} className="size-7 shrink-0" />
      <div className="min-w-0">
        <p className="truncate text-sm font-medium">{name ?? "Unknown"}</p>
        {sub && <p className="truncate text-xs text-muted-foreground">{sub}</p>}
      </div>
    </div>
  );
}

const TONES: Record<string, string> = {
  approved: "bg-success/12 text-success border-success/25",
  verified: "bg-success/12 text-success border-success/25",
  completed: "bg-success/12 text-success border-success/25",
  paid: "bg-success/12 text-success border-success/25",
  submitted: "bg-success/12 text-success border-success/25",
  accepted: "bg-success/12 text-success border-success/25",
  available: "bg-success/12 text-success border-success/25",
  active: "bg-success/12 text-success border-success/25",
  pending: "bg-warning/15 text-warning-foreground border-warning/30",
  late: "bg-warning/15 text-warning-foreground border-warning/30",
  partially_paid: "bg-warning/15 text-warning-foreground border-warning/30",
  in_progress: "bg-warning/15 text-warning-foreground border-warning/30",
  needs_correction: "bg-warning/15 text-warning-foreground border-warning/30",
  unreviewed: "bg-warning/15 text-warning-foreground border-warning/30",
  away: "bg-warning/15 text-warning-foreground border-warning/30",
  working: "bg-chart-3/15 text-foreground border-chart-3/30",
  rejected: "bg-destructive/10 text-destructive border-destructive/25",
  reversed: "bg-destructive/10 text-destructive border-destructive/25",
  flagged: "bg-destructive/10 text-destructive border-destructive/25",
  refunded: "bg-destructive/10 text-destructive border-destructive/25",
  suspicious: "bg-destructive/10 text-destructive border-destructive/25",
  missed: "bg-destructive/10 text-destructive border-destructive/25",
  suspended: "bg-destructive/10 text-destructive border-destructive/25",
};

export function StatusBadge({ status, className }: { status?: string | null; className?: string }) {
  const s = status ?? "";
  return (
    <Badge variant="outline" className={cn("font-medium", TONES[s] ?? "bg-muted text-muted-foreground", className)}>
      {label(s)}
    </Badge>
  );
}

export function ExportMenu({ rows, name, disabled }: { rows: () => Record<string, unknown>[]; name: string; disabled?: boolean }) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="outline" size="sm" disabled={disabled}>
          <Download className="size-4" /> Export
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownMenuItem onClick={() => exportCSV(rows(), name)}>CSV file</DropdownMenuItem>
        <DropdownMenuItem onClick={() => exportExcel(rows(), name)}>Excel file</DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

export function RoleBadge({ role }: { role: string }) {
  const map: Record<string, string> = { super_admin: "Super Admin", admin: "Team Leader", member: "Member" };
  return (
    <Badge variant="outline" className={cn(role === "super_admin" ? "border-primary/30 bg-primary text-primary-foreground" : role === "admin" ? "border-success/30 bg-accent text-accent-foreground" : "")}>
      {map[role] ?? role}
    </Badge>
  );
}
