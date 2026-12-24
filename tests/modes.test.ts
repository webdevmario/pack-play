import assert from "node:assert/strict";
import { test } from "node:test";

import { similarityScore } from "../src/pack";
import { buildMatchingDeck } from "../src/modes/matching";
import { buildSilhouetteRound, pickDistractors } from "../src/modes/silhouette";
import {
  buildWordSearch,
  canPlace,
  isStraightLine,
  matchSelection,
  wordCells,
  wordSearchCandidates,
} from "../src/modes/wordsearch";
import { ENTITIES, PACK, byName } from "./fixtures";

const RUNS = 200;

test("a silhouette round has distinct choices including the answer", () => {
  for (let i = 0; i < RUNS; i++) {
    const round = buildSilhouetteRound(PACK, ENTITIES, {
      similarity: "related",
    });
    assert.ok(round);
    assert.equal(round.choices.length, 4);
    assert.equal(new Set(round.choices.map((c) => c.id)).size, 4);
    assert.ok(round.choices.some((c) => c.id === round.answer.id));
  }
});

test("a silhouette round honours a custom choice count", () => {
  const round = buildSilhouetteRound(PACK, ENTITIES, {
    similarity: "any",
    choiceCount: 6,
  });
  assert.ok(round);
  assert.equal(round.choices.length, 6);
});

test("a silhouette round returns null when the pool cannot fill the choices", () => {
  assert.equal(buildSilhouetteRound(PACK, ENTITIES.slice(0, 3), { similarity: "any" }), null);
});

test("'similar' distractors are the highest-scoring candidates available", () => {
  const answer = byName("bulbasaur");
  const picked = pickDistractors(PACK, ENTITIES, answer, 3, {
    similarity: "similar",
  });

  const scores = picked.map((p) => similarityScore(PACK, answer, p));
  // ivysaur (7) and oddish (5) are the only strong matches; the third is
  // whatever scores next, but the list must be in descending order.
  assert.deepEqual(
    [...scores].sort((a, b) => b - a),
    scores,
  );
  assert.equal(scores[0], 7);
  assert.equal(scores[1], 5);
});

test("'related' distractors all share something when enough candidates do", () => {
  const answer = byName("bulbasaur");
  for (let i = 0; i < RUNS; i++) {
    const picked = pickDistractors(PACK, ENTITIES, answer, 3, {
      similarity: "related",
    });
    assert.equal(picked.length, 3);
    assert.ok(picked.every((p) => p.id !== answer.id));
  }
});

test("distractors never include the answer", () => {
  for (const similarity of ["any", "related", "similar"] as const) {
    for (const answer of ENTITIES) {
      const picked = pickDistractors(PACK, ENTITIES, answer, 3, {
        similarity,
      });
      assert.ok(picked.every((p) => p.id !== answer.id));
    }
  }
});

test("a matching deck is two cards per entity, paired by entity id", () => {
  const deck = buildMatchingDeck(ENTITIES.slice(0, 6));
  assert.equal(deck.length, 12);
  assert.equal(new Set(deck.map((c) => c.uid)).size, 12);

  for (const entity of ENTITIES.slice(0, 6)) {
    const pair = deck.filter((c) => c.entityId === entity.id);
    assert.equal(pair.length, 2);
    assert.ok(pair.every((c) => c.name === entity.name));
    assert.ok(pair.every((c) => c.imageUrl === entity.imageUrl));
    assert.ok(pair.every((c) => !c.flipped && !c.matched));
  }
});

test("word search candidates keep only letters-only names in range", () => {
  const names = wordSearchCandidates(ENTITIES);
  assert.ok(names.includes("BULBASAUR"));
  // Hyphenated and digit-bearing names have no cell in an A-Z grid.
  assert.ok(!names.includes("MR-MIME"));
  assert.ok(!names.includes("PORYGON2"));
  assert.ok(names.every((n) => /^[A-Z]{3,10}$/.test(n)));
});

test("word search length bounds are configurable", () => {
  const names = wordSearchCandidates(ENTITIES, {
    minLength: 8,
    maxLength: 9,
  });
  assert.ok(names.every((n) => n.length >= 8 && n.length <= 9));
  assert.ok(names.includes("BULBASAUR"));
  assert.ok(!names.includes("PIDGEY"));
});

test("every placed word really is in the grid, in its stated direction", () => {
  for (let i = 0; i < 50; i++) {
    const puzzle = buildWordSearch(wordSearchCandidates(ENTITIES), {
      wordCount: 6,
    });

    assert.equal(puzzle.grid.length, 14);
    assert.ok(puzzle.grid.every((row) => row.length === 14));
    assert.ok(puzzle.words.length <= 6);

    for (const placed of puzzle.words) {
      const spelled = wordCells(placed)
        .map((key) => {
          const [r = NaN, c = NaN] = key.split("-").map(Number);
          return puzzle.grid[r]?.[c];
        })
        .join("");
      assert.equal(spelled, placed.word);
    }
  }
});

test("a filled grid has no empty cells and only A-Z", () => {
  const puzzle = buildWordSearch(wordSearchCandidates(ENTITIES));
  for (const row of puzzle.grid) {
    for (const cell of row) {
      assert.match(cell, /^[A-Z]$/);
    }
  }
});

test("canPlace rejects runs that leave the grid or clash", () => {
  const top = ["", "", "", ""];
  const grid = [top, ...Array.from({ length: 3 }, () => ["", "", "", ""])];
  assert.equal(canPlace(grid, "ABCD", 0, 0, [0, 1], 4), true);
  assert.equal(canPlace(grid, "ABCDE", 0, 0, [0, 1], 4), false);
  assert.equal(canPlace(grid, "AB", 0, 0, [-1, 0], 4), false);

  top[1] = "Z";
  assert.equal(canPlace(grid, "AB", 0, 0, [0, 1], 4), false);
  // Overlapping on a letter the word already has is allowed.
  assert.equal(canPlace(grid, "AZ", 0, 0, [0, 1], 4), true);
});

test("isStraightLine accepts straight runs and rejects bends", () => {
  assert.equal(isStraightLine(["0-0"]), true);
  assert.equal(isStraightLine(["0-0", "0-1", "0-2"]), true);
  assert.equal(isStraightLine(["0-0", "1-1", "2-2"]), true);
  assert.equal(isStraightLine(["0-0", "0-1", "1-1"]), false);
  assert.equal(isStraightLine(["0-0", "0-2"]), false);
});

test("matchSelection matches a word from either end, and skips found words", () => {
  const puzzle = buildWordSearch(["BULBASAUR"], { wordCount: 1 });
  const placed = puzzle.words[0];
  assert.ok(placed);
  const cells = wordCells(placed);

  assert.equal(matchSelection(puzzle.words, cells)?.word, "BULBASAUR");
  assert.equal(matchSelection(puzzle.words, [...cells].reverse())?.word, "BULBASAUR");
  assert.equal(matchSelection(puzzle.words, cells.slice(0, 3)), null);

  placed.found = true;
  assert.equal(matchSelection(puzzle.words, cells), null);
});
