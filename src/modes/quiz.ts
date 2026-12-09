import {
  facetValues,
  findFacet,
  titleCase,
  type Entity,
  type FacetDef,
  type FacetHost,
  type Pack,
} from "../pack";
import { pickOne, shuffle } from "../random";
import { pickDistractors, type Similarity } from "./silhouette";

/**
 * A question about a facet: the prompt names a facet value and the choices are
 * names, exactly one of which carries it. "Which of these is a herding breed?"
 */
export interface FacetQuestion<E extends Entity> {
  kind: "facet";
  prompt: string;
  /** Present the choices as labels, not pictures. */
  present: "name";
  choices: E[];
  answer: E;
  facetKey: string;
  facetValue: string;
}

/**
 * A question about an entity: the prompt names it and the choices are pictures.
 * "Which one is the corgi?"
 */
export interface IdentifyQuestion<E extends Entity> {
  kind: "identify";
  prompt: string;
  /** Present the choices as pictures. */
  present: "image";
  choices: E[];
  answer: E;
}

export type QuizQuestion<E extends Entity> =
  | FacetQuestion<E>
  | IdentifyQuestion<E>;

export interface QuizSpec {
  /** Total choices including the answer. Defaults to 4. */
  choiceCount?: number;
  /** How close the wrong answers sit to the right one. Defaults to "related". */
  similarity?: Similarity;
  /**
   * Chance of asking a facet question rather than an identify question, 0..1.
   * Defaults to 0.5. A pack with no quizzable facet always gets identify.
   */
  facetShare?: number;
  /** Prompt for identify questions. `{name}` is replaced. */
  identifyPrompt?: string;
}

const DEFAULT_IDENTIFY_PROMPT = "Which one is the {name}?";

/**
 * Whether two entities are too alike by name to tell apart from pictures: one
 * display name is the other's prefix at a separator, as a variant of the same
 * thing usually is — "pikachu" against "pikachu-pop-star", "terrier" against
 * "terrier-norfolk".
 *
 * An identify question names the answer and offers pictures, so a choice whose
 * name merely extends the answer's is not a wrong answer the player can rule
 * out. Measured at roughly 1 in 110 questions on a 1,351-row Pokémon pack, and
 * it is worse on packs that name sub-breeds that way.
 *
 * Deliberately only a prefix at a boundary, not any shared substring:
 * "mr-mime" and "mr-rime" are different things and make a fine pair.
 */
export function namesAreAmbiguous(a: string, b: string): boolean {
  const first = a.toLowerCase();
  const second = b.toLowerCase();
  if (first === second) return true;

  const [shorter, longer] =
    first.length < second.length ? [first, second] : [second, first];

  return (
    longer.startsWith(shorter) && /[-\s_]/.test(longer.charAt(shorter.length))
  );
}

/** Facets the pack has marked quizzable. */
export function quizzableFacets(pack: FacetHost): FacetDef[] {
  return pack.facets.filter((def) => def.quiz !== undefined);
}

function labelFor(def: FacetDef, value: string): string {
  const declared = def.values?.find((option) => option.value === value);
  return declared ? declared.label : titleCase(value);
}

/**
 * One facet question, or null when the pool cannot support one.
 *
 * The wrong answers must not carry the asked facet value — they are wrong — but
 * they are ranked by similarity on *every other* facet, so they sit in the same
 * neighbourhood as the answer. Without that the right answer is often the only
 * plausible-looking name in the list.
 */
export function buildFacetQuestion<E extends Entity>(
  pack: Pack<E>,
  pool: readonly E[],
  spec: QuizSpec = {},
  facetKey?: string
): FacetQuestion<E> | null {
  const choiceCount = spec.choiceCount ?? 4;
  const candidateFacets = facetKey
    ? quizzableFacets(pack).filter((def) => def.key === facetKey)
    : quizzableFacets(pack);
  if (candidateFacets.length === 0) return null;

  // Try each quizzable facet, and each candidate value within it, until one
  // can supply an answer and enough wrong answers.
  for (const def of shuffle(candidateFacets)) {
    const values = new Set<string>();
    for (const entity of pool) {
      for (const value of facetValues(entity, def.key)) values.add(value);
    }

    for (const value of shuffle([...values])) {
      const holders = pool.filter((e) =>
        facetValues(e, def.key).includes(value)
      );
      const nonHolders = pool.filter(
        (e) => !facetValues(e, def.key).includes(value)
      );

      // The answer comes from the holders and every wrong answer from the
      // non-holders, so exactly one choice ever carries the value.
      if (holders.length === 0) continue;
      if (nonHolders.length < choiceCount - 1) continue;

      const answer = pickOne(holders);
      const distractors = pickDistractors(
        pack,
        nonHolders,
        answer,
        choiceCount - 1,
        {
          similarity: spec.similarity ?? "related",
          ignoreFacetKey: def.key,
        }
      );
      if (distractors.length < choiceCount - 1) continue;

      return {
        kind: "facet",
        present: "name",
        prompt: def.quiz!.prompt.replace("{value}", labelFor(def, value)),
        choices: shuffle([answer, ...distractors]),
        answer,
        facetKey: def.key,
        facetValue: value,
      };
    }
  }

  return null;
}

/**
 * One identify-by-picture question, or null when the pool is too small. Only
 * entities with a usable image are eligible, since the choices are pictures.
 */
export function buildIdentifyQuestion<E extends Entity>(
  pack: Pack<E>,
  pool: readonly E[],
  spec: QuizSpec = {}
): IdentifyQuestion<E> | null {
  const choiceCount = spec.choiceCount ?? 4;
  const hasImage = pack.hasImage;
  const usable = hasImage ? pool.filter((e) => hasImage(e)) : pool;
  if (usable.length < choiceCount) return null;

  const answer = pickOne(usable);

  // Variants of the answer can't serve as wrong answers: see namesAreAmbiguous.
  const eligible = usable.filter(
    (e) => e.id === answer.id || !namesAreAmbiguous(answer.name, e.name)
  );

  const distractors = pickDistractors(pack, eligible, answer, choiceCount - 1, {
    similarity: spec.similarity ?? "related",
  });
  if (distractors.length < choiceCount - 1) return null;

  return {
    kind: "identify",
    present: "image",
    prompt: (spec.identifyPrompt ?? DEFAULT_IDENTIFY_PROMPT).replace(
      "{name}",
      answer.name
    ),
    choices: shuffle([answer, ...distractors]),
    answer,
  };
}

/**
 * One quiz question of either kind. Falls back to the other kind rather than
 * returning null, so a pack with no quizzable facets still plays.
 */
export function buildQuizQuestion<E extends Entity>(
  pack: Pack<E>,
  pool: readonly E[],
  spec: QuizSpec = {}
): QuizQuestion<E> | null {
  const wantFacet = Math.random() < (spec.facetShare ?? 0.5);

  if (wantFacet) {
    return (
      buildFacetQuestion(pack, pool, spec) ??
      buildIdentifyQuestion(pack, pool, spec)
    );
  }

  return (
    buildIdentifyQuestion(pack, pool, spec) ??
    buildFacetQuestion(pack, pool, spec)
  );
}

/** Whether a chosen entity is the question's answer. */
export function isCorrect<E extends Entity>(
  question: QuizQuestion<E>,
  chosen: E
): boolean {
  return chosen.id === question.answer.id;
}

/** The facet a question was about, for a hint line. */
export function questionFacet<E extends Entity>(
  pack: Pack<E>,
  question: QuizQuestion<E>
): FacetDef | undefined {
  return question.kind === "facet"
    ? findFacet(pack, question.facetKey)
    : undefined;
}
