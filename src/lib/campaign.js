// Only short campaign labels. No raw URLs, click IDs, free text or referrers.
const tag = (value) => typeof value === "string" && /^[a-z][a-z0-9_-]{0,47}$/i.test(value) && !/[0-9]{7}/.test(value) ? value.toLowerCase() : "";
export function campaignLabel(value) {
  if (typeof value !== "string") return "";
  const parts = value.split("/");
  return parts.length === 3 && parts.every(tag) ? parts.map(tag).join("/") : "";
}
export function campaignFromSearch(search) {
  const params = new URLSearchParams(search);
  const source = tag(params.get("utm_source"));
  if (!source) return "";
  return [source, tag(params.get("utm_medium")) || "unspecified", tag(params.get("utm_campaign")) || "unspecified"].join("/");
}
let memory = "";
export function captureCampaign() {
  if (typeof window === "undefined") return "";
  const value = campaignFromSearch(window.location.search);
  if (value) memory = value;
  try {
    if (value) window.sessionStorage.setItem("ora-campaign", value);
    else if (!memory) memory = campaignLabel(window.sessionStorage.getItem("ora-campaign"));
  } catch { /* Private browsing can restrict storage. */ }
  return memory;
}
