// Which services usually fit a project type. They are pre-selected so the client starts from a
// sensible answer and never has to read twelve options to give the obvious one — but every one of
// them can be unticked, and the full list is one click away.
//
// Only one decoration method is ever suggested, and never two: the qualification engine takes the
// strictest minimum among the methods asked for, so pre-selecting screen printing alongside
// embroidery would raise a uniforms order's floor from 12 to 24 pieces and flag an exception the
// client never asked for. The suggested decoration is always the one that keeps the published
// 12-piece starting point.
export const SERVICE_SUGGESTIONS = {
  uniforms: ["garment_sourcing", "embroidery"],
  merchandise: ["graphic_design", "dtf_printing"],
  brand_development: ["creative_direction", "graphic_design"],
  custom_garment: ["custom_development", "garment_sourcing"],
};

export const suggestedServices = (answers = {}) => SERVICE_SUGGESTIONS[answers?.project_type] ?? [];