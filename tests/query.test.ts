import assert from "node:assert/strict";
import { test } from "node:test";

import { MAX_RANDOM, parsePackQuery, queryPack } from "../src/query";
import { NO_IMAGE_ID, PACK } from "./fixtures";

function entities(result: ReturnType<typeof queryPack<never>> | any) {
  assert.equal(result.ok, true);
  return result.entities;
}

test("an empty query returns the whole pack", () => {
  const result = queryPack(PACK);
  assert.equal(result.ok, true);
  if (!result.ok) return;
  assert.equal(result.total, PACK.entities.length);
  assert.equal(result.entities.length, PACK.entities.length);
});

test("withImage and withArt drop rows the pack says have no asset", () => {
  const ids = entities(queryPack(PACK, { withImage: true })).map(
    (e: { id: number }) => e.id
  );
  assert.ok(!ids.includes(NO_IMAGE_ID));
  assert.equal(ids.length, PACK.entities.length - 1);
});

test("query matches names case-insensitively, as a substring", () => {
  assert.deepEqual(
    entities(queryPack(PACK, { query: "SAUR" })).map(
      (e: { name: string }) => e.name
    ),
    ["bulbasaur", "ivysaur"]
  );
});

test("id matches exactly, whether given as a number or a string", () => {
  assert.equal(entities(queryPack(PACK, { id: 4 }))[0].name, "charmander");
  assert.equal(entities(queryPack(PACK, { id: "4" }))[0].name, "charmander");
  assert.equal(entities(queryPack(PACK, { id: 9999 })).length, 0);
});

test("a multi facet filter matches any of the entity's values", () => {
  const names = entities(
    queryPack(PACK, { facets: { type: "poison" } })
  ).map((e: { name: string }) => e.name);
  assert.deepEqual(names, ["bulbasaur", "ivysaur", "oddish"]);
});

test("a single facet filter matches on equality", () => {
  const names = entities(
    queryPack(PACK, { facets: { generation: "gen-ii" } })
  ).map((e: { name: string }) => e.name);
  assert.deepEqual(names, [
    "cyndaquil",
    "totodile",
    "hoothoot",
    "porygon2",
    "sudowoodo",
  ]);
});

test("facet filters compose, and unknown facet keys are ignored", () => {
  const names = entities(
    queryPack(PACK, {
      facets: { type: "water", generation: "gen-ii", nonsense: "x" },
    })
  ).map((e: { name: string }) => e.name);
  assert.deepEqual(names, ["totodile"]);
});

test("an empty facet value is not a filter", () => {
  assert.equal(
    entities(queryPack(PACK, { facets: { type: undefined } })).length,
    PACK.entities.length
  );
});

test("pagination slices the filtered set and reports the pre-slice total", () => {
  const result = queryPack(PACK, { offset: 2, limit: 3 });
  assert.equal(result.ok, true);
  if (!result.ok) return;
  assert.equal(result.total, PACK.entities.length);
  assert.deepEqual(
    result.entities.map((e) => e.name),
    ["oddish", "charmander", "cyndaquil"]
  );
});

test("random samples without replacement and reports the sample size", () => {
  const result = queryPack(PACK, { random: 5 });
  assert.equal(result.ok, true);
  if (!result.ok) return;
  assert.equal(result.entities.length, 5);
  assert.equal(result.total, 5);
  assert.equal(new Set(result.entities.map((e) => e.id)).size, 5);
});

test("random asking for more than the pack holds returns the whole pack", () => {
  const result = queryPack(PACK, { random: 500 });
  assert.equal(result.ok, true);
  if (!result.ok) return;
  assert.equal(result.entities.length, PACK.entities.length);
});

test("random is capped at MAX_RANDOM", () => {
  const big = {
    ...PACK,
    entities: Array.from({ length: MAX_RANDOM + 50 }, (_, i) => ({
      ...PACK.entities[0],
      id: i,
    })),
  };
  const result = queryPack(big, { random: MAX_RANDOM + 50 });
  assert.equal(result.ok, true);
  if (!result.ok) return;
  assert.equal(result.entities.length, MAX_RANDOM);
});

test("random refuses to combine with offset or limit", () => {
  for (const extra of [{ offset: 10 }, { limit: 10 }]) {
    const result = queryPack(PACK, { random: 3, ...extra });
    assert.equal(result.ok, false);
    if (result.ok) return;
    assert.equal(result.status, 400);
    assert.match(result.error, /cannot be combined/);
  }
});

test("random rejects values that are not positive integers", () => {
  for (const bad of [0, -1, Number.NaN]) {
    const result = queryPack(PACK, { random: bad });
    assert.equal(result.ok, false);
    if (result.ok) return;
    assert.equal(result.status, 400);
    assert.match(result.error, /positive integer/);
  }
});

test("parsePackQuery turns every declared facet into a filter param", () => {
  const parsed = parsePackQuery(PACK, {
    type: "grass",
    generation: "gen-i",
    color: "green",
    nonsense: "ignored",
  });
  assert.deepEqual(parsed.facets, {
    type: "grass",
    generation: "gen-i",
    color: "green",
  });
});

test("parsePackQuery maps the legacy spritesOnly and artOnly flags", () => {
  const parsed = parsePackQuery(PACK, { spritesOnly: "1", artOnly: "1" });
  assert.equal(parsed.withImage, true);
  assert.equal(parsed.withArt, true);

  const off = parsePackQuery(PACK, { spritesOnly: "0" });
  assert.equal(off.withImage, false);
});

test("parsePackQuery leaves random undefined when absent, so pagination applies", () => {
  assert.equal(parsePackQuery(PACK, {}).random, undefined);
  assert.equal(parsePackQuery(PACK, { random: "25" }).random, 25);
});

test("parsePackQuery keeps an unparseable random so queryPack can reject it", () => {
  const parsed = parsePackQuery(PACK, { random: "abc" });
  assert.ok(Number.isNaN(parsed.random));
  const result = queryPack(PACK, parsed);
  assert.equal(result.ok, false);
});

test("parsePackQuery takes the first value of a repeated param", () => {
  assert.deepEqual(parsePackQuery(PACK, { type: ["grass", "fire"] }).facets, {
    type: "grass",
  });
});
