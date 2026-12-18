import test from "node:test";
import assert from "node:assert/strict";
import { toggleChecklistItem } from "./recipeChecklistState.js";

test("checklists toggle individual entries, support any order, and preserve previous state", () => {
  const initial = [];
  const checked = toggleChecklistItem(initial, 2);
  assert.deepEqual(initial, []);
  assert.deepEqual(checked, [2]);
  const next = toggleChecklistItem(checked, 0);
  assert.deepEqual(next, [2, 0]);
  assert.deepEqual(toggleChecklistItem(next, 2), [0]);
  assert.deepEqual(next, [2, 0]);
});

test("ingredients and steps can be checked and reset independently", () => {
  let ingredients = toggleChecklistItem([], 1);
  let steps = toggleChecklistItem([], 2);
  ingredients = toggleChecklistItem(ingredients, 0);
  assert.deepEqual(ingredients, [1, 0]);
  assert.deepEqual(steps, [2]);
  ingredients = [];
  assert.deepEqual(steps, [2]);
  ingredients = toggleChecklistItem(ingredients, 1);
  steps = [];
  assert.deepEqual(ingredients, [1]);
  assert.deepEqual(steps, []);
});
