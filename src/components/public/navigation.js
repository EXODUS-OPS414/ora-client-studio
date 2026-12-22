// One source for public destinations and the two service definitions.
// The header, the menu, the services comparison, both detail pages, the footer and the
// homepage service links all read from here — change a route or a name in one place.

export const SERVICES = {
  branded: {
    key: "branded",
    name: "Branded Apparel",
    lead: "Start with an existing garment. Personalize it with your branding.",
    sentence: "We source existing garments and apply your logo or artwork.",
    examples: ["Embroidered staff polos", "Printed event shirts", "Branded caps"],
    to: "/services/branded-apparel",
    cta: "Start a Branded Apparel Project",
  },
  custom: {
    key: "custom",
    name: "Custom Apparel",
    lead: "Start with an original concept. Develop it to your specifications.",
    sentence: "We develop an original garment around your fit, fabric and construction requirements.",
    examples: ["A hoodie with a specific fit", "A uniform with purpose-built pockets"],
    to: "/services/custom-apparel",
    cta: "Start a Custom Apparel Project",
  },
};

export const SERVICE_LIST = [SERVICES.branded, SERVICES.custom];

export const NAV = {
  home: { label: "Home", to: "/" },
  services: { label: "Services", to: "/services" },
  process: { label: "Our Process", to: "/process" },
  about: { label: "About the Studio", to: "/about" },
  start: { label: "Start a Project", to: "/", hash: "begin" },
  studio: { label: "The Studio", to: "/", hash: "studio" },
  projects: { label: "My projects", to: "/projects" },
  login: { label: "Sign in", to: "/login" },
  workspace: { label: "Studio", to: "/studio" },
};

/** Where the account action points: sign in, the client's projects, or the studio workspace. */
export function accountEntry({ isAuthenticated, isLoadingAuth, user }) {
  if (isLoadingAuth) return null;
  if (!isAuthenticated) return NAV.login;
  return user?.role === "admin" ? NAV.workspace : NAV.projects;
}