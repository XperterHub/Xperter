import { createFileRoute } from "@tanstack/react-router";
import { TrackView } from "@/components/track-page";

export const Route = createFileRoute("/app/page-5")({
  head: () => ({
    meta: [
      { title: "Track — Xperter" },
      {
        name: "description",
        content:
          "Daily expense tracker with category budgets, monthly cash flow, auto-pay investments, and company claims in Xperter.",
      },
      { property: "og:title", content: "Track — Xperter" },
      {
        property: "og:description",
        content:
          "Daily expense tracker with category budgets, monthly cash flow, auto-pay investments, and company claims in Xperter.",
      },
    ],
  }),
  component: Page,
});

function Page() {
  return <TrackView />;
}
