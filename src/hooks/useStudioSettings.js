import { useEffect, useState } from "react";
import { base44 } from "@/api/base44Client";

const DEFAULTS = {
  studio_email: "",
  response_hours: 24,
  business_hours: "Monday to Friday, 9am – 5pm",
  intake_open: true,
  default_owner_email: "",
  delivery_buffer_days: 14,
  intake_closed_message: "",
};

/** Reads the studio's public operating settings; falls back to defaults. */
export function useStudioSettings() {
  const [settings, setSettings] = useState({ ...DEFAULTS, id: "" });

  useEffect(() => {
    let active = true;
    base44.entities.StudioSetting.list()
      .then((rows) => {
        if (active && rows?.length) setSettings({ ...DEFAULTS, ...rows[0], id: rows[0].id });
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  return settings;
}