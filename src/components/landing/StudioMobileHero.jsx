import { Link } from "@tanstack/react-router";
import { ArrowUpRight } from "lucide-react";
import { DESKTOP_ROOM_URL } from "@/components/landing/StudioDesktopHero";
import { Wordmark } from "@/components/site/Wordmark";
import { Burger, DiagArrow } from "@/components/public/Arrow";
import { MenuButton } from "@/components/public/MenuButton";
import { SERVICE_LIST } from "@/components/public/navigation";

export function StudioMobileHero({ copy, seasonal, exploreHref, onBegin, account }) {
  return (
    <section aria-labelledby="ora-hook" className="bg-pub-canvas text-pub-ink">
      <header className="pub-frame flex min-h-[72px] items-center justify-between gap-2">
        <Link to="/" aria-label="ORA Collective Studios — home"><Wordmark /></Link>
        <div className="flex items-center gap-2 sm:gap-7 text-[11px] uppercase tracking-[0.1em] sm:text-[12.5px] sm:tracking-[0.16em]">
          <span className="hidden brightness-0 md:inline-flex">{account}</span>
          <button type="button" className="inline-flex min-h-11 items-center gap-2 uppercase" onClick={onBegin}>
            <span className="hidden min-[380px]:inline">{copy.primaryCta}</span>
            <span className="min-[380px]:hidden">Start</span>
            <DiagArrow className="h-3 w-3" />
          </button>
          <MenuButton className="inline-flex min-h-11 items-center gap-3 uppercase" onStart={onBegin}>Menu <Burger /></MenuButton>
        </div>
      </header>
      <div className="relative isolate flex min-h-[clamp(320px,90vw,510px)] items-center overflow-hidden bg-[#c5b5a3] text-[#211a15]">
        <img src={DESKTOP_ROOM_URL} alt="The ORA studio with its cutting table and garment rail" width="2048" height="1072"
          fetchPriority="high" className="absolute inset-0 -z-20 h-full w-full object-cover object-[94%_50%] sm:object-right" />
        <div aria-hidden="true" className="absolute inset-0 -z-10 bg-[linear-gradient(90deg,transparent_30%,rgba(244,234,215,0.25)_70%)]" />
        <div className="ml-auto mr-[5vw] w-[clamp(180px,51vw,320px)] pb-10 pt-6">
          <p className="text-[clamp(10px,1.55vw,12px)] font-medium uppercase tracking-[0.09em]">Apparel design &amp; production</p>
          <h1 id="ora-hook" className="hero-display mt-2 text-[clamp(40px,10.6vw,4.5rem)] leading-[0.96]">
            <em>Ideation to</em>{" "}<span className="block text-right">Creation.</span>
          </h1>
          <Link to={exploreHref} className="ml-auto flex min-h-11 w-fit items-center gap-3 border-b border-current text-[13px] sm:text-[15px]">
            {copy.secondaryCta}<ArrowUpRight aria-hidden="true" className="h-4 w-4" />
          </Link>
        </div>
      </div>
      <nav className="pub-tex pub-tex-concrete bg-pub-plane" aria-label="Services">
        <ul className="pub-frame grid gap-6 py-6 sm:grid-cols-2">
          {SERVICE_LIST.map((service) => (
            <li key={service.key}>
              <Link to={service.to} className="block">
                <span className="flex items-center justify-between font-ora-display text-[1.75rem] leading-none">
                  {service.name}<ArrowUpRight className="h-4 w-4" />
                </span>
                <span className="mt-2 block text-[14px] leading-relaxed text-pub-muted">{service.lead}</span>
              </Link>
            </li>
          ))}
        </ul>
      </nav>
      <div className="pub-frame">
        {seasonal?.enabled && (seasonal.greeting || seasonal.verse) ? (
          <aside aria-label="Seasonal greeting" className="py-6">
            {seasonal.greeting ? (
              <p className="text-[12px] uppercase tracking-[0.14em] text-pub-oak">{seasonal.greeting}</p>
            ) : null}
            {seasonal.verse ? (
              <p className="mt-2 max-w-[40ch] font-display text-[16px] italic leading-relaxed text-pub-muted">
                {seasonal.reference ? <span>{seasonal.reference}: </span> : null}
                <q>{seasonal.verse}</q>
              </p>
            ) : null}
          </aside>
        ) : null}
      </div>
    </section>
  );
}
