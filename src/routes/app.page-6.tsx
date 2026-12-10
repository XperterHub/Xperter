import { createFileRoute } from "@tanstack/react-router";
import { HaloView } from "@/components/halo/HaloView";

export const Route = createFileRoute("/app/page-6")({
  head: () => ({
    meta: [
      { title: "Halo — Xperter" },
      {
        name: "description",
        content: "Focus timer, persistent workspace notes, and live cross-app activity in Xperter.",
      },
      { property: "og:title", content: "Halo — Xperter" },
      {
        property: "og:description",
        content: "Focus timer, persistent workspace notes, and live cross-app activity in Xperter.",
      },
    ],
  }),
  component: Page,
});

function Page() {
  return <HaloView />;
}
