// Shared by the unit suites: an in-memory stand-in for the Base44 service-role client, test actors
// and the steps that bring a project to a given stage through the real commands.
import assert from "node:assert/strict";
import { runCommand } from "../../src/lib/workflow.server.js";

/* ---------------- in-memory Base44 stand-in ---------------- */

export function fakeBase44({ emailFails = false } = {}) {
  const db = {};
  const emails = [];
  let seq = 0;
  let clock = Date.parse("2026-12-09T15:00:00Z");
  const table = (name) => (db[name] ??= []);
  const match = (row, query) =>
    Object.entries(query).every(([key, want]) => {
      const have = row[key];
      if (want && typeof want === "object" && !Array.isArray(want)) {
        if ("$in" in want) return want.$in.includes(have);
        if ("$ne" in want) return have !== want.$ne;
        if ("$lte" in want) return have <= want.$lte;
      }
      return have === want;
    });
  const sortRows = (list, sort) => {
    if (!sort) return list;
    const desc = sort.startsWith("-");
    const key = desc ? sort.slice(1) : sort;
    return [...list].sort((a, b) => (String(a[key] ?? "") < String(b[key] ?? "") ? -1 : String(a[key] ?? "") > String(b[key] ?? "") ? 1 : 0) * (desc ? -1 : 1));
  };
  const failures = {};
  const entity = (name) => ({
    async filter(query, options) {
      const found = sortRows(table(name).filter((row) => match(row, query)), options?.sort).slice(0, options?.limit ?? 1000);
      return options ? { items: found.map((r) => ({ ...r })) } : found.map((r) => ({ ...r }));
    },
    async list(options) {
      const all = sortRows(table(name), options?.sort).map((r) => ({ ...r }));
      return options ? { items: all } : all; // like the SDK: options give a page, none an array
    },
    async get(id) {
      const row = table(name).find((r) => r.id === id);
      if (!row) throw Object.assign(new Error("not found"), { status: 404 });
      return { ...row };
    },
    async create(record) {
      if (failures[`${name}.create`]?.()) throw new Error(`${name}.create failed`);
      clock += 1000;
      const row = { id: `${name}-${++seq}`, created_date: new Date(clock).toISOString(), updated_date: new Date(clock).toISOString(), ...record };
      table(name).push(row);
      return { ...row };
    },
    async update(id, patch) {
      if (failures[`${name}.update`]?.()) throw new Error(`${name}.update failed`);
      const row = table(name).find((r) => r.id === id);
      if (!row) throw Object.assign(new Error("not found"), { status: 404 });
      clock += 1000;
      Object.assign(row, patch, { updated_date: new Date(clock).toISOString() });
      return { ...row };
    },
    async bulkCreate(records) {
      const made = [];
      for (const record of records) made.push(await this.create(record));
      return made;
    },
    async delete(id) {
      db[name] = table(name).filter((r) => r.id !== id);
    },
    async count(query = {}) {
      return table(name).filter((row) => match(row, query)).length;
    },
  });
  const sr = {
    entities: new Proxy({}, { get: (_, name) => entity(name) }),
    integrations: {
      Core: {
        async SendEmail(payload) {
          if (typeof emailFails === "function" ? emailFails(payload) : emailFails) throw new Error("provider down");
          emails.push(payload);
          return { success: true };
        },
        async CreateFileSignedUrl({ file_uri }) {
          return { signed_url: `https://signed.test/${file_uri}` };
        },
      },
    },
    connectors: {
      async getConnection() {
        throw new Error("not connected");
      },
    },
  };
  table("StudioSetting").push({ id: "settings", studio_email: "studio@example.test", response_hours: 24 });
  return { sr, db, emails, failures, setEmailFails: (value) => (emailFails = value) };
}

export const studio = { role: "studio", email: "admin@example.test", name: "Studio Admin" };
export const clientA = { role: "client", email: "client-a@example.test", name: "Client A" };
let cmdSeq = 0;
export const cmd = () => `cmd-${++cmdSeq}-xxxxxxxx`;

export async function seedProject(sr, overrides = {}) {
  return sr.entities.Project.create({
    project_code: `ORA-2026-${String(++cmdSeq).padStart(4, "0")}`,
    title: "Team uniforms",
    status: "inquiry_received",
    client_name: "Client A",
    client_email: "client-a@example.test",
    internal_notes: "Supplier margin 40%",
    client_link_status: "confirmed",
    state_version: 0,
    ...overrides,
  });
}

export const fresh = (sr, project) => sr.entities.Project.get(project.id);
export const tomorrow = "2026-12-10T17:00:00.000Z";

export async function toQuoteIssued(sr, project) {
  await runCommand(sr, { actor: studio, command: "review_inquiry", project: await fresh(sr, project), input: { outcome: "Clear brief", next_action: "Price it", next_action_due: tomorrow }, command_id: cmd(), expected_version: 0 });
  const quote = await sr.entities.Quote.create({
    project_id: project.id,
    project_code: project.project_code,
    version: 1,
    status: "draft",
    currency: "USD",
    line_items: [{ description: "Embroidered polo", quantity: 40, unit_price: 25 }],
    total: 1000,
    internal_cost: 600,
    internal_notes: "Use supplier B",
  });
  const p = await fresh(sr, project);
  const result = await runCommand(sr, { actor: studio, command: "send_quote", project: p, input: { quote_id: quote.id }, command_id: cmd(), expected_version: p.state_version });
  assert.equal(result.ok, true, result.message);
  return { quote: await sr.entities.Quote.get(quote.id) };
}

