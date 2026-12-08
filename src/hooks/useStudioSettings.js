import { useEffect, useState } from "react";
import { getPublicSettings } from "@/lib/public-settings-fns";

// Only the public settings: StudioSetting itself is readable by studio admins only.
const DEFAULTS = {
  intake_open: true,
  intake_closed_message: "",
};

/** The studio's public intake settings, read through the server; falls back to defaults. */
export function useStudioSettings() {
  const [settings, setSettings] = useState(DEFAULTS);

  useEffect(() => {
    let active = true;
    getPublicSettings()
      .then((result) => {
        if (active && result) {
          setSettings({ intake_open: result.intake_open, intake_closed_message: result.intake_closed_message });
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  return settings;
}
