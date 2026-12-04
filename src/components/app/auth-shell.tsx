import type { ReactNode } from "react";
import { FileBarChart2 } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";

export function AuthShell({ title, subtitle, children, wide }: { title: string; subtitle?: string; children: ReactNode; wide?: boolean }) {
  return (
    <div className="grid min-h-screen lg:grid-cols-[1fr_minmax(0,1.1fr)]">
      <aside className="hidden flex-col justify-between bg-primary p-10 text-primary-foreground lg:flex">
        <div className="flex items-center gap-2 font-display text-xl font-bold">
          <FileBarChart2 className="size-6" /> Reportly
        </div>
        <div>
          <p className="font-display text-4xl font-bold leading-tight">Every day, accounted for.</p>
          <p className="mt-4 max-w-md text-primary-foreground/75">
            Daily reports, orders, money and attendance for your whole organisation — with a clear line of responsibility from every member to the top.
          </p>
        </div>
        <p className="text-xs text-primary-foreground/60">Internal use only · All activity is recorded</p>
      </aside>
      <main className="flex items-center justify-center bg-background px-4 py-10">
        <Card className={wide ? "w-full max-w-xl" : "w-full max-w-md"}>
          <CardContent className="px-6 sm:px-8">
            <div className="mb-6 flex items-center gap-2 font-display text-lg font-bold lg:hidden">
              <FileBarChart2 className="size-5" /> Reportly
            </div>
            <h1 className="font-display text-2xl font-bold">{title}</h1>
            {subtitle && <p className="mt-1 text-sm text-muted-foreground">{subtitle}</p>}
            <div className="mt-6">{children}</div>
          </CardContent>
        </Card>
      </main>
    </div>
  );
}
