import assert from "node:assert/strict";
import { test } from "node:test";

import { facetValues } from "../src/pack";
import {
  buildFacetQuestion,
  buildIdentifyQuestion,
  buildQuizQuestion,
  isCorrect,
  namesAreAmbiguous,
  questionFacet,
  quizzableFacets,
} from "../src/modes/quiz";
import { ENTITIES, NO_IMAGE_ID, PACK } from "./fixtures";

const RUNS = 300;

test("quizzableFacets lists only the facets with a quiz spec", () => {
  assert.deepEqual(
    quizzableFacets(PACK).map((f) => f.key),
    ["type", "color"]
  );
});

test("a facet question has exactly one choice carrying the asked value", () => {
  for (let i = 0; i < RUNS; i++) {
    const question = buildFacetQuestion(PACK, ENTITIES);
    assert.ok(question);

    const holders = question.choices.filter((c) =>
      facetValues(c, question.facetKey).includes(question.facetValue)
    );
    assert.equal(holders.length, 1);
    assert.equal(holders[0].id, question.answer.id);
  }
});

test("a facet question's prompt interpolates the facet value's label", () => {
  const question = buildFacetQuestion(PACK, ENTITIES, {}, "type");
  assert.ok(question);
  assert.equal(question.facetKey, "type");
  assert.ok(!question.prompt.includes("{value}"));
  assert.match(question.prompt, /^Which of these is a .+ type\?$/);
});

test("a facet question can be asked about a named facet", () => {
  for (let i = 0; i < 50; i++) {
    const question = buildFacetQuestion(PACK, ENTITIES, {}, "color");
    assert.ok(question);
    assert.equal(question.facetKey, "color");
  }
});

test("a facet question returns null for a facet the pack cannot quiz", () => {
  assert.equal(buildFacetQuestion(PACK, ENTITIES, {}, "generation"), null);
});

test("facet distractors are not drawn at random from the whole pool", () => {
  // With `related`, the wrong answers should share some *other* facet with the
  // answer far more often than chance would give. Measured over many rounds so
  // a single unlucky draw can't fail the run.
  let shared = 0;
  let total = 0;

  for (let i = 0; i < RUNS; i++) {
    const question = buildFacetQuestion(PACK, ENTITIES, {}, "type");
    assert.ok(question);

    for (const choice of question.choices) {
      if (choice.id === question.answer.id) continue;
      total++;
      const sameGen =
        choice.facets.generation === question.answer.facets.generation;
      const sameColour = choice.facets.color === question.answer.facets.color;
      if (sameGen || sameColour) shared++;
    }
  }

  assert.ok(total > 0);
  assert.ok(
    shared / total > 0.6,
    `expected most distractors to share a facet, got ${shared}/${total}`
  );
});

test("an identify question only offers entities with a usable image", () => {
  const pool = [...ENTITIES, ...PACK.entities.filter((e) => e.id === NO_IMAGE_ID)];
  for (let i = 0; i < RUNS; i++) {
    const question = buildIdentifyQuestion(PACK, pool);
    assert.ok(question);
    assert.ok(question.choices.every((c) => c.id !== NO_IMAGE_ID));
    assert.equal(question.present, "image");
  }
});

test("an identify question names the answer in its prompt", () => {
  const question = buildIdentifyQuestion(PACK, ENTITIES);
  assert.ok(question);
  assert.equal(question.prompt, `Which one is the ${question.answer.name}?`);
});

test("an identify prompt is overridable", () => {
  const question = buildIdentifyQuestion(PACK, ENTITIES, {
    identifyPrompt: "Point at the {name}!",
  });
  assert.ok(question);
  assert.equal(question.prompt, `Point at the ${question.answer.name}!`);
});

test("an identify question returns null when the pool is too small", () => {
  assert.equal(buildIdentifyQuestion(PACK, ENTITIES.slice(0, 3)), null);
});

test("buildQuizQuestion produces both kinds over many rounds", () => {
  const kinds = new Set<string>();
  for (let i = 0; i < RUNS; i++) {
    const question = buildQuizQuestion(PACK, ENTITIES);
    assert.ok(question);
    assert.equal(question.choices.length, 4);
    assert.equal(new Set(question.choices.map((c) => c.id)).size, 4);
    assert.ok(question.choices.some((c) => c.id === question.answer.id));
    kinds.add(question.kind);
  }
  assert.deepEqual([...kinds].sort(), ["facet", "identify"]);
});

test("buildQuizQuestion falls back to identify when no facet is quizzable", () => {
  const plain = {
    ...PACK,
    facets: PACK.facets.map(({ quiz: _quiz, ...rest }) => rest),
  };
  for (let i = 0; i < 50; i++) {
    const question = buildQuizQuestion(plain, ENTITIES, { facetShare: 1 });
    assert.ok(question);
    assert.equal(question.kind, "identify");
  }
});

test("isCorrect compares by id", () => {
  const question = buildIdentifyQuestion(PACK, ENTITIES);
  assert.ok(question);
  assert.equal(isCorrect(question, question.answer), true);
  const wrong = question.choices.find((c) => c.id !== question.answer.id)!;
  assert.equal(isCorrect(question, wrong), false);
});

test("questionFacet resolves the facet behind a facet question only", () => {
  const facet = buildFacetQuestion(PACK, ENTITIES, {}, "type");
  assert.ok(facet);
  assert.equal(questionFacet(PACK, facet)?.label, "Type");

  const identify = buildIdentifyQuestion(PACK, ENTITIES);
  assert.ok(identify);
  assert.equal(questionFacet(PACK, identify), undefined);
});

test("namesAreAmbiguous catches variants of the same thing", () => {
  assert.equal(namesAreAmbiguous("pikachu", "pikachu-pop-star"), true);
  assert.equal(namesAreAmbiguous("pikachu-pop-star", "pikachu"), true);
  assert.equal(namesAreAmbiguous("terrier", "terrier norfolk"), true);
  assert.equal(namesAreAmbiguous("corgi", "corgi_cardigan"), true);
  assert.equal(namesAreAmbiguous("poodle", "Poodle"), true);
});

test("namesAreAmbiguous leaves genuinely different names alone", () => {
  // A prefix that isn't at a separator is a different word.
  assert.equal(namesAreAmbiguous("mr-mime", "mr-rime"), false);
  assert.equal(namesAreAmbiguous("pike", "pikachu"), false);
  assert.equal(namesAreAmbiguous("boxer", "boxerdog"), false);
  assert.equal(namesAreAmbiguous("corgi", "collie"), false);
});

test("an identify question never offers a variant of its own answer", () => {
  // charmander / charmander-mega are both in the fixture pack.
  for (let i = 0; i < RUNS; i++) {
    const question = buildIdentifyQuestion(PACK, ENTITIES);
    assert.ok(question);
    for (const choice of question.choices) {
      if (choice.id === question.answer.id) continue;
      assert.equal(
        namesAreAmbiguous(question.answer.name, choice.name),
        false,
        `${question.answer.name} vs ${choice.name}`
      );
    }
  }
});

test("the name guard does not apply to facet questions", () => {
  // There, the choices are names on screen, so a variant is a fair wrong
  // answer: the player reads it rather than telling two pictures apart.
  const question = buildFacetQuestion(PACK, ENTITIES, {}, "type");
  assert.ok(question);
  assert.equal(question.choices.length, 4);
});
