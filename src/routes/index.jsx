import { createFileRoute } from "@tanstack/react-router";
import { SiteShell } from "@/components/site/SiteShell";
import { OrderFlow } from "@/components/order/OrderFlow";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Order custom apparel — ORA Collective Studios" },
      {
        name: "description",
        content:
          "Tell us what you need made in one short form. A person at ORA Collective Studios reviews every order and replies within one business day.",
      },
    ],
  }),
  component: HomePage,
});

function HomePage() {
  return (
    <SiteShell>
      <div className="px-[clamp(18px,4.2vw,68px)] py-10 sm:py-14">
        <OrderFlow />
      </div>
    </SiteShell>
  );
}