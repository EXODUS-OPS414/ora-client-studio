import { Link } from "@tanstack/react-router";
import { Wordmark } from "@/components/site/Wordmark";
import { MessageStudio } from "./MessageStudio";
import { SERVICE_LIST } from "./navigation";

const linkClass =
  "inline-flex min-h-[40px] items-center text-[13px] text-ora-muted transition-colors hover:text-ora-parchment focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ora-focus";
const heading = "text-[10.5px] uppercase tracking-[0.24em] text-ora-champagne";

/** The shared public footer: the espresso band that closes every page, as the homepage does. */
export function PublicFooter() {
  return (
    <footer className="pub-band mt-[clamp(56px,8vw,112px)]">
      <div className="pub-frame grid gap-10 py-12 sm:grid-cols-2 lg:grid-cols-[1.2fr_1fr_1fr]">
        <div>
          <Link to="/" aria-label="ORA Collective Studios — home">
            <Wordmark tone="light" />
          </Link>
          <p className="mt-5 font-ora-display text-[22px] italic leading-[1.25] text-ora-parchment">
            Ideation to Creation.
          </p>
        </div>

        <nav aria-label="Services">
          <p className={heading}>Services</p>
          <ul className="mt-3 space-y-0.5">
            {SERVICE_LIST.map((service) => (
              <li key={service.key}>
                <Link to={service.to} className={linkClass}>
                  {service.name}
                </Link>
              </li>
            ))}
            <li>
              <Link to="/services" className={linkClass}>
                Compare both
              </Link>
            </li>
          </ul>
        </nav>

        <nav aria-label="Studio">
          <p className={heading}>Studio</p>
          <ul className="mt-3 space-y-0.5">
            <li>
              <Link to="/process" className={linkClass}>
                Our Process
              </Link>
            </li>
            <li>
              <Link to="/about" className={linkClass}>
                About the Studio
              </Link>
            </li>
            <li>
              <Link to="/" hash="begin" className={linkClass}>
                Start a Project
              </Link>
            </li>
            <li>
              <Link to="/projects" className={linkClass}>
                My projects
              </Link>
            </li>
            <li>
              <MessageStudio className={linkClass} />
            </li>
          </ul>
        </nav>
      </div>

      <div className="pub-frame flex flex-col gap-1 border-t border-ora-cream/15 py-6 text-[10.5px] uppercase tracking-[0.2em] text-ora-muted sm:flex-row sm:justify-between">
        <p>© {new Date().getFullYear()} ORA Collective Studios</p>
        <p>Every inquiry is read by a person</p>
      </div>
    </footer>
  );
}