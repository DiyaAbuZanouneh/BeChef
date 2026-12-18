import test from "node:test";
import assert from "node:assert/strict";
import { titleFor } from "./documentTitles.js";

test("titleFor names public, dashboard and unknown pages", () => {
  assert.equal(titleFor("/"), "BeChef: Learn cooking with real chefs");
  assert.equal(titleFor("/faq"), "FAQ · BeChef");
  assert.equal(titleFor("/courses/12/learn/"), "Learning · BeChef");
  assert.equal(titleFor("/student"), "My dashboard · BeChef");
  assert.equal(titleFor("/chef/notifications"), "Notifications · BeChef");
  assert.equal(titleFor("/nothing-here"), "Page not found · BeChef");
});
