import { createFileRoute } from "@tanstack/react-router";
import { SiteShell } from "@/components/site/SiteShell";
import { Hero } from "@/components/home/Hero";
import { HomeLower } from "@/components/home/HomeLower";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "ORA Client Studio — Every creation begins with an idea." },
      {
        name: "description",
        content:
          "ORA Collective Studios manages custom apparel, merchandise and apparel development. Begin a project in minutes and follow it through to delivery.",
      },
    ],
  }),
  component: HomePage,
});

function HomePage() {
  return (
    <SiteShell>
      <Hero />
      <HomeLower />
      <section className="border-y border-border bg-foreground">
        <div className="mx-auto max-w-[1240px] px-5 py-14 sm:py-20 lg:px-8">
          <p className="font-display text-[clamp(1.7rem,3.6vw,2.9rem)] leading-[1.15] tracking-[-0.01em] text-[#F2EBDD]">
            The complexity belongs to the studio.
            <br />
            <span className="italic">The simplicity belongs to you.</span>
          </p>
          <p className="mt-6 max-w-xl text-[13px] leading-relaxed text-[#F2EBDD]/70">
            ORA Collective Studios connects creative ideas with thoughtful product selection, considered design and
            accountable delivery. One studio, from the first sketch to the final box.
          </p>
        </div>
      </section>
    </SiteShell>
  );
}