import { createFileRoute, redirect } from "@tanstack/react-router";
export const Route = createFileRoute("/_app/changes")({
  head: () => ({ meta: [{ title: "Report History — Reportly" }, { name: "description", content: "Daily reports with threaded changes." }, { property: "og:title", content: "Report History — Reportly" }, { property: "og:description", content: "Daily reports with threaded changes." }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" }] }),
  beforeLoad: () => { throw redirect({ to: "/reports" }); },
});
