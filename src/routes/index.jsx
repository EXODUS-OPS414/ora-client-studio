import { useRef } from "react";
import { Link, createFileRoute } from "@tanstack/react-router";
import { useAuth } from "@/lib/AuthContext";
import { HERO_PRELOAD, LandingHeader, LandingHero } from "@/components/landing/LandingHero";
import { DESKTOP_ROOM_URL, StudioDesktopHero } from "@/components/landing/StudioDesktopHero";
import { LandingFooter, StudioGlimpse } from "@/components/landing/StudioGlimpse";
import { IntakeExperience } from "@/features/intake/IntakeExperience";
import { MenuButton } from "@/components/public/MenuButton";
import { SERVICE_LIST } from "@/components/public/navigation";
import { getPublicSettings } from "@/lib/public-settings-fns";
import { CHAPTERS, EXPLORE_STUDIO_HREF, HERO, SEASONAL_NOTE, STUDIO_GLIMPSE } from "@/features/intake/content";

export const Route = createFileRoute("/")({
  // The seasonal greeting is read on the server, so the hero paints with it already decided.
  // If the request itself fails (e.g. offline during client navigation), keep the default greeting.
  loader: () =>
    getPublicSettings()
      .then((settings) => settings.seasonal)
      .catch(() => SEASONAL_NOTE),
  head: () => ({
    meta: [
      { title: "ORA Collective Studios — Ideation to Creation" },
      {
        name: "description",
        content:
          "The vision is yours. The process is ours. Apparel design, sourcing and production, guided by one studio from first idea to final delivery.",
      },
      { name: "theme-color", content: "#100C0A" },
      { property: "og:title", content: "The vision is yours. The process is ours. — ORA Collective Studios" },
      { property: "og:description", content: "Apparel design, sourcing and production, guided by one studio." },
    ],
    links: [
      // Frame 06 type: Cormorant Garamond (display) and Inter (text). Loaded here only, so other pages don't pay for it.
      {
        rel: "stylesheet",
        href: "https://fonts.googleapis.com/css2?family=Cormorant+Garamond:ital,wght@0,400;0,500;0,600;1,400;1,500&family=Inter:wght@300;400;500&display=swap",
      },
      // Each hero preloads only the photo its own layout shows.
      ...HERO_PRELOAD.map((href) => ({ rel: "preload", as: "image", href, media: "(max-width: 1199px)" })),
      { rel: "preload", as: "image", href: DESKTOP_ROOM_URL, media: "(min-width: 1200px)" },
    ],
  }),
  component: LandingPage,
});

const footerLink =
  "inline-flex min-h-[44px] items-center font-light underline decoration-ora-line-strong underline-offset-[6px] transition-colors hover:text-ora-text hover:decoration-ora-champagne focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ora-focus";
const headerLink =
  "inline-flex min-h-[44px] items-center text-[12.5px] font-medium uppercase tracking-ora-nav text-ora-cream transition-colors hover:text-ora-champagne focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ora-focus";
// The menu trigger, styled to sit in the hero header like its neighbours.
const heroMenuLink =
  "inline-flex min-h-[44px] items-center text-[12.5px] font-medium uppercase tracking-ora-nav text-ora-cream transition-colors hover:text-ora-champagne focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ora-focus";

function AccountLink() {
  const { isAuthenticated, isLoadingAuth, user } = useAuth();
  if (isLoadingAuth) return <span className="w-16" />;
  if (!isAuthenticated)
    return (
      <Link to="/login" className={headerLink}>
        Sign in
      </Link>
    );
  return (
    <Link to={user?.role === "admin" ? "/studio" : "/projects"} className={headerLink}>
      {user?.role === "admin" ? "Studio" : "My projects"}
    </Link>
  );
}

function LandingPage() {
  const intakeRef = useRef(null);
  const seasonal = Route.useLoaderData();
  const begin = () => intakeRef.current?.begin();

  return (
    <div className="min-h-screen bg-ora-base font-ora-text antialiased">
      <a
        href="#begin"
        className="sr-only z-50 rounded-ora-button bg-ora-champagne px-4 py-3 text-ora-on-champagne focus:not-sr-only focus:fixed focus:left-4 focus:top-4"
      >
        Skip to the project intake
      </a>
      <main>
        {/* Below 1200px the existing hero; at 1200px and up the desktop composition. */}
        <div className="ora9-legacy">
          <LandingHero
            copy={HERO}
            seasonal={seasonal}
            stages={CHAPTERS}
            exploreHref={EXPLORE_STUDIO_HREF}
            onBegin={begin}
            services={SERVICE_LIST}
            header={
              <LandingHeader
                exploreHref="/services"
                exploreLabel="Services"
                startLabel={HERO.startCta}
                onStart={begin}
                account={<AccountLink />}
                menu={
                  <MenuButton className={heroMenuLink} onStart={begin}>
                    Menu
                  </MenuButton>
                }
              />
            }
          />
        </div>
        <StudioDesktopHero exploreHref="/services" onBegin={begin} />
        <IntakeExperience ref={intakeRef} exploreHref={EXPLORE_STUDIO_HREF} />
        <StudioGlimpse copy={STUDIO_GLIMPSE} onBegin={begin} />
      </main>
      <LandingFooter
        links={
          <>
            <Link to="/services" className={footerLink}>
              Services
            </Link>
            <Link to="/process" className={footerLink}>
              Our Process
            </Link>
            <Link to="/about" className={footerLink}>
              About the Studio
            </Link>
            <Link to="/projects" className={footerLink}>
              My projects
            </Link>
          </>
        }
      />
    </div>
  );
}