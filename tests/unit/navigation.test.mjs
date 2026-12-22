// Public navigation is one source: the header, menu, footer, services comparison and both
// service detail pages read from it. These tests pin the destinations the sitewide brief approves,
// so a later copy or route edit cannot silently split the two service paths again.
//
//   node --import ./tests/unit/alias-loader.mjs --test tests/unit/navigation.test.mjs
import { test, describe } from "node:test";
import assert from "node:assert/strict";
import { NAV, SERVICES, SERVICE_LIST, accountEntry } from "@/components/public/navigation";

describe("public navigation", () => {
  test("each service has its own detail route", () => {
    assert.equal(SERVICES.branded.to, "/services/branded-apparel");
    assert.equal(SERVICES.custom.to, "/services/custom-apparel");
    assert.notEqual(SERVICES.branded.to, SERVICES.custom.to);
  });

  test("the comparison and studio pages keep the approved routes", () => {
    assert.equal(NAV.services.to, "/services");
    assert.equal(NAV.process.to, "/process");
    assert.equal(NAV.about.to, "/about");
    assert.equal(NAV.start.to, "/");
    assert.equal(NAV.start.hash, "begin");
  });

  test("service definitions carry the approved homepage wording", () => {
    assert.equal(SERVICES.branded.lead, "Start with an existing garment. Personalize it with your branding.");
    assert.equal(SERVICES.custom.lead, "Start with an original concept. Develop it to your specifications.");
    for (const service of SERVICE_LIST) {
      assert.ok(service.name, "a service has a display name");
      assert.ok(service.examples.length, `${service.name} lists examples`);
      assert.ok(service.cta, `${service.name} has its own start action`);
    }
  });

  test("the account action follows the visitor's role", () => {
    assert.equal(accountEntry({ isAuthenticated: false, isLoadingAuth: false }), NAV.login);
    assert.equal(accountEntry({ isAuthenticated: true, isLoadingAuth: false, user: { role: "admin" } }), NAV.workspace);
    assert.equal(accountEntry({ isAuthenticated: true, isLoadingAuth: false, user: { role: "user" } }), NAV.projects);
    assert.equal(accountEntry({ isAuthenticated: false, isLoadingAuth: true }), null);
  });
});