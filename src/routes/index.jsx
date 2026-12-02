import { Link, createFileRoute } from "@tanstack/react-router";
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
        <p className="mx-auto mt-7 max-w-[760px] border-t border-border pt-5 text-center text-[12.5px] leading-relaxed text-muted-foreground">
          Prefer the guided intake? It asks a few questions, saves your answers as you go and keeps them for next time.{" "}
          <Link
            to="/begin"
            className="text-foreground underline decoration-border underline-offset-4 transition-colors hover:decoration-foreground"
          >
            Start the guided intake
          </Link>
        </p>
      </div>
    </SiteShell>
  );
}