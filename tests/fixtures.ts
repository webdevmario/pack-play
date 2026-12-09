import type { Entity, Pack } from "../src/pack";

/**
 * A miniature pack with the same facet shape as the real Pokémon pack: one
 * ordered multi facet with a weighted primary, and two single facets. Enough to
 * exercise similarity, filtering and both question kinds.
 */
export interface TestEntity extends Entity {
  id: number;
}

function entity(
  id: number,
  name: string,
  types: string[],
  generation: string,
  color: string
): TestEntity {
  return {
    id,
    name,
    imageUrl: `/img/${id}.png`,
    artUrl: `/art/${id}.png`,
    facets: { type: types, generation, color },
  };
}

export const ENTITIES: TestEntity[] = [
  entity(1, "bulbasaur", ["grass", "poison"], "gen-i", "green"),
  entity(2, "ivysaur", ["grass", "poison"], "gen-i", "green"),
  entity(3, "oddish", ["grass", "poison"], "gen-i", "blue"),
  entity(4, "charmander", ["fire"], "gen-i", "red"),
  entity(5, "cyndaquil", ["fire"], "gen-ii", "yellow"),
  entity(6, "squirtle", ["water"], "gen-i", "blue"),
  entity(7, "totodile", ["water"], "gen-ii", "blue"),
  entity(8, "pidgey", ["normal", "flying"], "gen-i", "brown"),
  entity(9, "hoothoot", ["normal", "flying"], "gen-ii", "brown"),
  entity(10, "porygon2", ["normal"], "gen-ii", "pink"),
  entity(11, "mr-mime", ["psychic", "fairy"], "gen-i", "pink"),
  entity(12, "sudowoodo", ["rock"], "gen-ii", "brown"),
  // A variant of row 4, to exercise the identify question's name guard.
  entity(13, "charmander-mega", ["fire"], "gen-i", "red"),
];

/** Row 13 stands in for a row the source dataset has no sprite for. */
export const NO_IMAGE_ID = 99;

export const PACK: Pack<TestEntity> = {
  id: "test",
  label: "Test",
  entities: [
    ...ENTITIES,
    entity(NO_IMAGE_ID, "spriteless", ["normal"], "gen-i", "white"),
  ],
  facets: [
    {
      key: "type",
      label: "Type",
      kind: "multi",
      primaryWeight: 4,
      weight: 2,
      quiz: { prompt: "Which of these is a {value} type?" },
    },
    { key: "generation", label: "Generation", kind: "single", weight: 1 },
    {
      key: "color",
      label: "Colour",
      kind: "single",
      weight: 2,
      quiz: { prompt: "Which of these is mostly {value}?" },
    },
  ],
  hasImage: (e) => e.id !== NO_IMAGE_ID,
  hasArt: (e) => e.id !== NO_IMAGE_ID,
};

export function byName(name: string): TestEntity {
  const found = ENTITIES.find((e) => e.name === name);
  if (!found) throw new Error(`no fixture named ${name}`);
  return found;
}
