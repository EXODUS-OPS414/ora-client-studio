import { Link, createFileRoute } from "@tanstack/react-router";
import { SiteShell } from "@/components/site/SiteShell";
import { OrderFlow } from "@/components/order/OrderFlow";

// The direct single-page order form (formerly at /). Kept as-is for clients who
// already know their garments and sizes; the intake landing at / links here.
export const Route = createFileRoute("/order")({
  head: () => ({
    meta: [
      { title: "Place an order — ORA Collective Studios" },
      {
        name: "description",
        content:
          "Tell us what you need made in one short form. A person at ORA Collective Studios reviews every order and replies within one business day.",
      },
    ],
  }),
  component: OrderPage,
});

function OrderPage() {
  return (
    <SiteShell>
      <div className="px-[clamp(18px,4.2vw,68px)] py-10 sm:py-14">
        <OrderFlow />
        <p className="mx-auto mt-7 max-w-[760px] border-t border-border pt-5 text-center text-[12.5px] leading-relaxed text-muted-foreground">
          Still shaping the idea?{" "}
          <Link
            to="/"
            hash="begin"
            className="text-foreground underline decoration-border underline-offset-4 transition-colors hover:decoration-foreground"
          >
            Start with the three-chapter intake
          </Link>
        </p>
      </div>
    </SiteShell>
  );
}
