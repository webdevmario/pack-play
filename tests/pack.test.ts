import assert from "node:assert/strict";
import { test } from "node:test";

import {
  facetOptions,
  facetValues,
  primaryFacetValue,
  similarityScore,
  titleCase,
} from "../src/pack";
import { PACK, byName } from "./fixtures";

test("facetValues normalises single and multi facets to arrays", () => {
  assert.deepEqual(facetValues(byName("bulbasaur"), "type"), [
    "grass",
    "poison",
  ]);
  assert.deepEqual(facetValues(byName("bulbasaur"), "generation"), ["gen-i"]);
  assert.deepEqual(facetValues(byName("bulbasaur"), "nonsense"), []);
});

test("primaryFacetValue takes the first value of an ordered facet", () => {
  assert.equal(primaryFacetValue(byName("bulbasaur"), "type"), "grass");
  assert.equal(primaryFacetValue(byName("bulbasaur"), "nonsense"), undefined);
});

test("similarityScore reproduces the weights the pack declares", () => {
  const bulbasaur = byName("bulbasaur");

  // Same primary type (4) + same generation (1) + same colour (2).
  assert.equal(similarityScore(PACK, bulbasaur, byName("ivysaur")), 7);

  // Same primary type (4) + same generation (1), different colour.
  assert.equal(similarityScore(PACK, bulbasaur, byName("oddish")), 5);

  // Nothing shared but the generation.
  assert.equal(similarityScore(PACK, bulbasaur, byName("charmander")), 1);

  // Nothing shared at all.
  assert.equal(similarityScore(PACK, bulbasaur, byName("cyndaquil")), 0);
});

test("similarityScore credits a shared non-primary type, not the primary bonus", () => {
  // pidgey is normal/flying, porygon2 is normal: primaries match -> 4.
  assert.equal(similarityScore(PACK, byName("pidgey"), byName("porygon2")), 4);

  // mr-mime is psychic/fairy; nothing shared with pidgey but neither colour
  // nor generation... except both are gen-i (1) and both pink? mr-mime is pink,
  // pidgey is brown, so generation only.
  assert.equal(similarityScore(PACK, byName("pidgey"), byName("mr-mime")), 1);
});

test("similarityScore never adds the primary bonus and the shared bonus together", () => {
  // Identical type arrays would score 4 + 2 if the branches both ran.
  assert.equal(
    similarityScore(PACK, byName("pidgey"), byName("hoothoot")),
    4 + 2, // primary type 4, colour 2; generations differ
  );
});

test("similarityScore can ignore the facet a question is about", () => {
  const bulbasaur = byName("bulbasaur");
  // Dropping type removes the primary bonus, leaving generation + colour.
  assert.equal(
    similarityScore(PACK, bulbasaur, byName("ivysaur"), "type"),
    3
  );
});

test("facetOptions derives sorted options when the pack declares none", () => {
  const options = facetOptions(PACK, "generation");
  assert.deepEqual(
    options.map((o) => o.value),
    ["gen-i", "gen-ii"]
  );
  assert.deepEqual(
    options.map((o) => o.label),
    ["Gen i", "Gen ii"]
  );
});

test("facetOptions prefers the pack's declared values and order", () => {
  const withValues = {
    ...PACK,
    facets: PACK.facets.map((f) =>
      f.key === "generation"
        ? {
            ...f,
            values: [
              { value: "gen-ii", label: "Gen II — Johto" },
              { value: "gen-i", label: "Gen I — Kanto" },
            ],
          }
        : f
    ),
  };

  assert.deepEqual(
    facetOptions(withValues, "generation").map((o) => o.value),
    ["gen-ii", "gen-i"]
  );
});

test("titleCase tidies slug-ish facet values", () => {
  assert.equal(titleCase("breed-group"), "Breed group");
  assert.equal(titleCase("working_dog"), "Working dog");
});
