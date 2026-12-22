import { Link } from "@tanstack/react-router";
import { Wordmark } from "@/components/site/Wordmark";
import { MessageStudio } from "./MessageStudio";
import { SERVICE_LIST } from "./navigation";

const linkClass =
  "inline-flex min-h-[40px] items-center text-[13px] text-pub-muted transition-colors hover:text-pub-ink focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-pub-focus";
const heading = "text-[12px] uppercase tracking-[0.14em] text-pub-oak";

/** The shared public footer, kept in the same light as the page it closes. */
export function PublicFooter() {
  return (
    <footer className="relative mt-[var(--pub-space-band)]">
      {/* The closing steel seam, matching the header: the page sits inside one metal frame. */}
      <span className="pub-steel-rule absolute inset-x-0 top-0" aria-hidden="true" />
      <div className="pub-frame grid gap-10 py-12 sm:grid-cols-2 lg:grid-cols-[1.2fr_1fr_1fr]">
        <div>
          <Link to="/" aria-label="ORA Collective Studios — home">
            <Wordmark />
          </Link>
          <p className="mt-5 font-ora-display text-[22px] italic leading-[1.25] text-pub-ink">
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
                My Projects
              </Link>
            </li>
            <li>
              <MessageStudio className={linkClass} />
            </li>
          </ul>
        </nav>
      </div>

      <div className="pub-frame flex flex-col gap-1 border-t border-pub-line py-6 text-[12px] uppercase tracking-[0.14em] text-pub-muted sm:flex-row sm:justify-between">
        <p>© {new Date().getFullYear()} ORA Collective Studios</p>
        <p>Every inquiry is read by a person</p>
      </div>
    </footer>
  );
}