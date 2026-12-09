import type { Entity } from "../pack";
import { shuffle } from "../random";

export interface MatchCard {
  /** Unique per card, so the two halves of a pair are distinguishable. */
  uid: string;
  /** The entity both halves of the pair share. */
  entityId: string | number;
  name: string;
  imageUrl: string;
  flipped: boolean;
  matched: boolean;
}

/**
 * Two face-down cards per entity, shuffled. The caller samples the entities
 * first (one per pair), so the deck is `entities.length * 2` cards.
 */
export function buildMatchingDeck(entities: readonly Entity[]): MatchCard[] {
  const cards: MatchCard[] = [];

  for (const entity of entities) {
    for (const half of ["a", "b"] as const) {
      cards.push({
        uid: `${entity.id}-${half}`,
        entityId: entity.id,
        name: entity.name,
        imageUrl: entity.imageUrl,
        flipped: false,
        matched: false,
      });
    }
  }

  return shuffle(cards);
}
