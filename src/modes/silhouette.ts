import { similarityScore, type Entity, type Pack } from "../pack";
import { shuffle } from "../random";

/**
 * How close the distractors must be to the answer.
 *
 * - `any` takes whatever is in the pool.
 * - `related` prefers anything sharing a weighted facet, sampled from that band
 *   so rounds stay varied.
 * - `similar` takes the most similar entities available.
 */
export type Similarity = "any" | "related" | "similar";

export interface ChoiceSpec {
  similarity: Similarity;
  /** Total choices including the answer. Defaults to 4. */
  choiceCount?: number;
  /**
   * Facet to leave out of similarity scoring, for questions *about* a facet.
   * See {@link similarityScore}.
   */
  ignoreFacetKey?: string;
}

export interface Round<E extends Entity> {
  answer: E;
  /** The answer plus its distractors, shuffled. */
  choices: E[];
}

/** Width of the band `related` samples from, so medium isn't deterministic. */
const RELATED_BAND = 12;

/**
 * Picks `count` wrong answers for `answer` out of `pool`, at the requested
 * closeness. `pool` may contain the answer; it is excluded by id.
 */
export function pickDistractors<E extends Entity>(
  pack: Pack<E>,
  pool: readonly E[],
  answer: E,
  count: number,
  spec: ChoiceSpec
): E[] {
  const others = pool.filter((e) => e.id !== answer.id);

  if (spec.similarity === "any") {
    return shuffle(others).slice(0, count);
  }

  const ranked = others
    .map((entity) => ({
      entity,
      score: similarityScore(pack, answer, entity, spec.ignoreFacetKey),
    }))
    .sort((a, b) => b.score - a.score);

  if (spec.similarity === "similar") {
    return ranked.slice(0, count).map((r) => r.entity);
  }

  // Prefer anything sharing a weighted facet, but keep it varied by sampling
  // from the related band rather than taking the strict top.
  const related = ranked.filter((r) => r.score > 0);
  const band = related.length >= count ? related : ranked;
  return shuffle(band.slice(0, Math.max(count, RELATED_BAND)))
    .slice(0, count)
    .map((r) => r.entity);
}

/**
 * One silhouette round: an answer drawn from `pool` plus distractors at the
 * requested closeness. Returns null when the pool is too small to fill the
 * choices, which is the caller's cue to widen the sample.
 */
export function buildSilhouetteRound<E extends Entity>(
  pack: Pack<E>,
  pool: readonly E[],
  spec: ChoiceSpec
): Round<E> | null {
  const choiceCount = spec.choiceCount ?? 4;
  if (pool.length < choiceCount) return null;

  const answer = pool[Math.floor(Math.random() * pool.length)];
  const distractors = pickDistractors(
    pack,
    pool,
    answer,
    choiceCount - 1,
    spec
  );

  return { answer, choices: shuffle([answer, ...distractors]) };
}
