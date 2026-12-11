import { ROLE_LABELS } from "@/lib/account-roles";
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
    <div className="mb-5 flex min-w-0 flex-col gap-3 sm:mb-8 sm:flex-row sm:items-end sm:justify-between">
      <div className="min-w-0">
        <h1 className="break-words text-[1.55rem] font-extrabold tracking-[-0.035em] text-foreground sm:text-[2rem]">{title}</h1>
        {description && <p className="mt-2 max-w-2xl text-[13px] leading-6 text-muted-foreground">{description}</p>}
      </div>
      {actions && <div className="flex w-full min-w-0 flex-col gap-2 sm:w-auto sm:flex-row sm:flex-wrap sm:items-center [&>*]:w-full sm:[&>*]:w-auto">{actions}</div>}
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
    <Card className="group min-w-0 gap-0 rounded-2xl border-border/70 bg-card py-4 shadow-[0_2px_12px_-8px_rgba(15,23,42,0.18)] sm:py-5 transition-all duration-200 hover:-translate-y-0.5 hover:border-primary/20 hover:shadow-[0_12px_28px_-16px_rgba(15,23,42,0.24)]">
      <CardContent className="min-w-0 px-3.5 sm:px-5">
        <div className="flex items-start justify-between gap-2">
          <p className="min-w-0 break-words text-[11px] font-semibold leading-4 tracking-wide text-muted-foreground">{l}</p>
          {icon && <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-primary/7 text-primary [&_svg]:size-[18px]">{icon}</span>}
        </div>
        <p
          className={cn(
            "mt-3 font-display break-words text-[clamp(1.35rem,5vw,1.8rem)] font-extrabold tracking-tight tabular-nums",
            tone === "success" && "text-success",
            tone === "warning" && "text-warning-foreground",
            tone === "danger" && "text-destructive",
          )}
        >
          {value}
        </p>
        <div className="mt-2 flex min-w-0 flex-wrap items-center gap-2 text-xs text-muted-foreground">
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
    <Card className={cn("w-full min-w-0 gap-4 overflow-hidden rounded-2xl border-border/70 bg-card py-5 shadow-[0_2px_12px_-8px_rgba(15,23,42,0.16)]", className)}>
      <CardHeader className="flex min-w-0 flex-row flex-wrap items-center justify-between gap-3 space-y-0 px-5 pb-1">
        <CardTitle className="min-w-0 flex-1 whitespace-normal break-words font-display text-[15px] font-bold tracking-tight">{title}</CardTitle>
        {actions && <div className="shrink-0">{actions}</div>}
      </CardHeader>
      <CardContent className="w-full min-w-0 px-5">{children}</CardContent>
    </Card>
  );
}

export function EmptyState({ title, description }: { title: string; description?: string }) {
  return (
    <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-border/80 bg-muted/20 px-6 py-14 text-center">
      <Inbox className="size-8 text-muted-foreground" />
      <p className="mt-3 text-sm font-medium">{title}</p>
      {description && <p className="mt-1 max-w-sm text-xs text-muted-foreground">{description}</p>}
    </div>
  );
}

export function Loading({ text = "Loading…" }: { text?: string }) {
  return (
    <div className="flex min-h-36 items-center justify-center gap-2 rounded-2xl border border-border/60 bg-card/60 py-12 text-sm text-muted-foreground">
      <Loader2 className="size-4 animate-spin" /> {text}
    </div>
  );
}

export function ErrorBox({ error }: { error: unknown }) {
  const m = error instanceof Error ? error.message : typeof error === "object" && error && "message" in error ? String((error as { message: unknown }).message) : "Could not load data";
  return <div className="rounded-xl border border-destructive/25 bg-destructive/[0.06] p-4 text-sm leading-6 text-destructive">{m}</div>;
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
  const map: Record<string, string> = ROLE_LABELS;
  return (
    <Badge variant="outline" className={cn(role === "super_admin" ? "border-primary/30 bg-primary text-primary-foreground" : role === "admin" ? "border-success/30 bg-accent text-accent-foreground" : "")}>
      {map[role] ?? role}
    </Badge>
  );
}
