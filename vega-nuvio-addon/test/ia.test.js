import test from "node:test";
import assert from "node:assert/strict";
import { hasAllowedLicense, normalizeId } from "../src/ia.js";

test("allows explicit public domain and Creative Commons license URLs", () => {
  assert.equal(hasAllowedLicense("https://creativecommons.org/publicdomain/zero/1.0/"), true);
  assert.equal(hasAllowedLicense("https://creativecommons.org/licenses/by/4.0/"), true);
  assert.equal(hasAllowedLicense("https://archive.org/details/license-not-stated"), false);
  assert.equal(hasAllowedLicense(undefined), false);
});

test("accepts only namespaced, safe Internet Archive IDs", () => {
  assert.equal(normalizeId("ia:night_of_the_living_dead"), "night_of_the_living_dead");
  assert.throws(() => normalizeId("tt1234567"));
  assert.throws(() => normalizeId("ia:../../etc/passwd"));
});
