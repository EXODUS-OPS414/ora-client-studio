import { useEffect, useRef } from "react";
import { Link } from "@tanstack/react-router";
import "./studio-desktop-hero.css";

/*
 * The desktop homepage hero: the studio room photograph with the ORA lockup, the staggered
 * "Ideation to / Creation." headline, one action and the two service links — all placed from the
 * 1440 × 754 reference. Shown at 1200px and up only; the existing hero stays below that.
 */

export const DESKTOP_ROOM_URL =
  "https://base44.app/api/apps/6b10371899fcac0713172fd2/files/mp/public/6b10371899fcac0713172fd2/b365a05c642f98ab820937bbd72b79bb_ora-studio-room.png";

const LOGO_URL =
  "https://base44.app/api/apps/6b10371899fcac0713172fd2/files/mp/public/6b10371899fcac0713172fd2/5e1ca23ee7a643bdfb16e0b5ebb8896d_ora-logo-transparent.png";

// 1px transparent gif: what the photo slot loads below 1200px, so the room is never fetched there.
const BLANK_PX = "data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7";

const pin = (x, y, size = 16) => ({ "--x": x, "--y": y, "--s": size });
const scaled = (n) => `calc(${n} * 100cqw / 1440)`;

/** A fine diagonal arrow drawn in the current colour. */
function DiagArrow({ size, className, style }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 14 14"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      className={className}
      style={{ width: scaled(size), height: scaled(size), ...style }}
    >
      <path d="M2.2 11.8 11.8 2.2M4.4 2.2h7.4v7.4" />
    </svg>
  );
}

/** One lower service link: a title, its arrow, and two lines of description. */
function ServiceLink({ x, arrowX, href, title, lines }) {
  return (
    <a href={href} className="pin ora9-service" style={pin(x, 641)}>
      <span className="ora9-service-title">{title}</span>
      <DiagArrow size={14} className="ora9-service-arrow" style={{ left: scaled(arrowX - x) }} />
      <span className="ora9-service-desc">
        {lines.map((line) => (
          <span key={line} style={{ display: "block" }}>
            {line}
          </span>
        ))}
      </span>
    </a>
  );
}

export function StudioDesktopHero({ exploreHref, serviceHref, onBegin, account }) {
  const dialogRef = useRef(null);
  const menuRef = useRef(null);

  const closeMenu = () => dialogRef.current?.close();

  // Leaving the desktop layout puts the menu trigger away, so the open dialog closes with it.
  useEffect(() => {
    const desktop = window.matchMedia("(min-width: 1200px)");
    const onChange = () => {
      if (!desktop.matches) dialogRef.current?.close();
    };
    desktop.addEventListener("change", onChange);
    return () => desktop.removeEventListener("change", onChange);
  }, []);

  const startFromMenu = () => {
    closeMenu();
    onBegin();
  };

  return (
    <div className="ora9-shell">
      <section className="ora9-stage" aria-label="ORA Collective Studios">
        <picture>
          <source media="(min-width: 1200px)" srcSet={DESKTOP_ROOM_URL} />
          <img className="room" src={BLANK_PX} alt="" width={2048} height={1072} fetchPriority="high" />
        </picture>

        {/* ------------------------------------------------------------ header */}
        <a href="/" className="ora9-lockup" aria-label="ORA Collective Studios — home">
          <span
            className="ora9-logo"
            aria-hidden="true"
            style={{ WebkitMaskImage: `url(${LOGO_URL})`, maskImage: `url(${LOGO_URL})` }}
          />
          <span className="ora9-divider" aria-hidden="true" />
          <span className="ora9-descriptor">
            Collective
            <br />
            Studios
          </span>
        </a>

        <button type="button" className="ora9-nav" style={pin(1075, 36)} onClick={onBegin}>
          Start a Project
          <DiagArrow size={12} className="ora9-nav-arrow" />
        </button>

        <button
          type="button"
          ref={menuRef}
          className="ora9-nav"
          style={pin(1301, 36)}
          aria-haspopup="dialog"
          onClick={() => dialogRef.current?.showModal()}
        >
          Menu
          <span className="ora9-burger" aria-hidden="true">
            <span />
            <span />
          </span>
        </button>

        {/* -------------------------------------------------------------- hero */}
        <p className="pin ora9-eyebrow" style={pin(943, 208, 11)}>
          Apparel design studio
        </p>

        <h1 className="ora9-h1" aria-label="Ideation to Creation.">
          <span className="pin display" style={{ ...pin(932, 230, 97), fontStyle: "italic" }}>
            Ideation to
          </span>{" "}
          <span className="pin display" style={pin(1038, 317, 101)}>
            Creation.
          </span>
        </h1>

        <a href={exploreHref} className="pin ora9-explore" style={pin(1200, 461)}>
          Explore our services
          <DiagArrow size={12} className="ora9-explore-arrow" />
        </a>

        {/* ----------------------------------------------------- service links */}
        <ServiceLink
          x={52}
          arrowX={240}
          href={serviceHref}
          title="Branded Apparel"
          lines={["Start with an existing garment.", "Personalize it with your branding."]}
        />
        <ServiceLink
          x={1140}
          arrowX={1320}
          href={serviceHref}
          title="Custom Apparel"
          lines={["Start with an original concept.", "Develop it to your specifications."]}
        />
      </section>

      {/* ------------------------------------------------------------- menu */}
      <dialog
        ref={dialogRef}
        className="ora9-menu-dialog"
        aria-label="Menu"
        onClose={() => menuRef.current?.focus()}
      >
        <div className="ora9-menu-inner">
          <p className="ora9-menu-title">Menu</p>
          <ul className="ora9-menu-list">
            <li>
              <Link to="/" className="ora9-menu-item" onClick={closeMenu}>
                Home
              </Link>
            </li>
            <li>
              <a href={exploreHref} className="ora9-menu-item" onClick={closeMenu}>
                Studio
              </a>
            </li>
            <li>
              <button type="button" className="ora9-menu-item" onClick={startFromMenu}>
                Start a Project
              </button>
            </li>
            <li onClick={closeMenu}>{account}</li>
          </ul>
          <button type="button" className="ora9-menu-close" onClick={closeMenu}>
            Close
          </button>
        </div>
      </dialog>
    </div>
  );
}