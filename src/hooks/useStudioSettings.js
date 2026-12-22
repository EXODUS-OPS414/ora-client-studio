import { useEffect, useState } from "react";
import { getPublicSettings } from "@/lib/public-settings-fns";

// Only the public settings: StudioSetting itself is readable by studio admins only.
const DEFAULTS = {
  intake_open: true,
  intake_closed_message: "",
  studio_phone: "",
};

// The public guidelines arrive grouped; qualification reads them as StudioSetting-shaped fields,
// so they are flattened here once rather than in every component.
const GUIDELINE_FIELDS = {
  guideline_embroidery: "embroidery",
  guideline_printing: "printing",
  guideline_dtf: "dtf",
  guideline_outerwear: "outerwear",
  guideline_sample: "sample",
  guideline_design: "design",
};

const fromPublicSettings = (result) => ({
  intake_open: result.intake_open,
  intake_closed_message: result.intake_closed_message,
  studio_phone: result.studio_phone ?? "",
  ...Object.fromEntries(Object.entries(GUIDELINE_FIELDS).map(([field, key]) => [field, result.guidelines?.[key]])),
});

/**
 * The studio's public intake settings, read through the server; falls back to defaults.
 * A page whose loader already fetched them passes the result in, so the same request is never
 * made twice and the first paint already holds the real settings.
 */
export function useStudioSettings(initial) {
  const [settings, setSettings] = useState(() => (initial ? fromPublicSettings(initial) : DEFAULTS));

  useEffect(() => {
    if (initial) return;
    let active = true;
    getPublicSettings()
      .then((result) => {
        if (active && result) setSettings(fromPublicSettings(result));
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [initial]);

  return settings;
}