import { Link } from "@tanstack/react-router";
import { ArrowUpRight } from "lucide-react";
import { DESKTOP_ROOM_URL } from "@/components/landing/StudioDesktopHero";
import { Wordmark } from "@/components/site/Wordmark";
import { SERVICE_LIST } from "@/components/public/navigation";

const door =
  "group flex items-center justify-between gap-4 border-t border-white/25 py-4 text-[12px] uppercase tracking-[0.16em] text-ora-cream transition-colors hover:text-ora-champagne focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ora-focus";

/**
 * One narrow form on the shared public canvas, beside the homepage's own ivory hero: the room
 * photograph, the signature line and the two service doors. The auth flows themselves live in each
 * page; this only frames them, and always leaves a way back to the public site.
 */
export function AuthLayout({ title, subtitle, footer, children }) {
  return (
    <div className="flex min-h-screen flex-col bg-pub-canvas font-ora-text text-pub-ink antialiased">
      <header className="mx-auto flex w-full max-w-[1320px] items-center justify-between gap-4 px-[clamp(20px,4vw,60px)] py-6">
        <Link to="/" aria-label="ORA Collective Studios — home">
          <Wordmark />
        </Link>
        <Link
          to="/"
          className="inline-flex min-h-[44px] items-center text-[11px] uppercase tracking-[0.18em] text-pub-muted transition-colors hover:text-pub-ink focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-pub-focus"
        >
          Back to the studio
        </Link>
      </header>

      <main className="flex-1 lg:grid lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
        <div className="flex justify-center px-[clamp(20px,4vw,60px)] pb-16 pt-4 sm:pt-10 lg:items-center">
          <div className="w-full max-w-[440px]">
            <h1 className="font-ora-display text-[clamp(34px,5vw,46px)] font-normal leading-[1.05]">{title}</h1>
            {subtitle ? <p className="mt-3 text-[15px] leading-[1.6] text-pub-muted">{subtitle}</p> : null}
            <div className="mt-8 border-t border-pub-line pt-8">{children}</div>
            {footer ? <p className="mt-6 text-[13px] leading-[1.6] text-pub-muted">{footer}</p> : null}

            {/* Phones and tablets: the same two doors the homepage opens on. */}
            <nav aria-label="Services" className="mt-10 lg:hidden">
              {SERVICE_LIST.map((service) => (
                <Link
                  key={service.key}
                  to={service.to}
                  className="group flex items-center justify-between gap-4 border-t border-pub-line py-3 text-[11px] uppercase tracking-[0.16em] text-pub-muted transition-colors hover:text-pub-ink"
                >
                  {service.name}
                  <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                </Link>
              ))}
            </nav>
          </div>
        </div>

        <aside className="relative hidden overflow-hidden lg:block">
          <img
            src={DESKTOP_ROOM_URL}
            alt=""
            width={2048}
            height={1072}
            loading="lazy"
            className="absolute inset-0 h-full w-full object-cover"
          />
          <div aria-hidden="true" className="absolute inset-0 bg-gradient-to-b from-black/75 via-black/35 to-black/80" />
          <div className="relative flex h-full flex-col justify-between gap-10 p-[clamp(32px,4vw,56px)]">
            <p className="text-[11px] uppercase tracking-[0.26em] text-ora-champagne">Apparel design studio</p>
            <div>
              <h2 className="hero-display text-[clamp(2.4rem,3.4vw,3.6rem)] leading-[0.98] text-ora-cream">
                <span className="block italic">Ideation to</span>
                <span className="block">Creation.</span>
              </h2>
              <div className="mt-10">
                {SERVICE_LIST.map((service) => (
                  <Link key={service.key} to={service.to} className={door}>
                    {service.name}
                    <ArrowUpRight className="h-4 w-4 text-ora-champagne" aria-hidden="true" />
                  </Link>
                ))}
              </div>
            </div>
          </div>
        </aside>
      </main>
    </div>
  );
}