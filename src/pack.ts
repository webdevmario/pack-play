/**
 * The data contract every game mode in this package works against.
 *
 * A pack is "a list of named things with pictures and a bag of labels". That is
 * the whole surface area: no mode reaches for a domain-specific field, so a
 * Pokemon pack and a dog-breed pack are interchangeable.
 */

/** A facet value as stored on an entity. */
export type FacetValue = string | readonly string[] | undefined;

export interface Entity {
  /** Stable within the pack. Used as a React key and for answer comparison. */
  id: string | number;
  /** Display name. Also the word-search source and the quiz answer label. */
  name: string;
  /** Small image: grid cards, matching tiles, quiz photo choices. */
  imageUrl: string;
  /**
   * Large image for the silhouette round and detail views. Modes that need it
   * filter on {@link Pack.hasArt} first, so this may be absent.
   */
  artUrl?: string;
  /**
   * The labels that drive filtering, distractor similarity and quiz questions.
   * Keys must match a {@link FacetDef.key} to be used by any of them; extra
   * keys are carried through untouched.
   */
  facets: Readonly<Record<string, FacetValue>>;
}

export interface FacetOption {
  value: string;
  label: string;
}

export interface FacetQuizSpec {
  /**
   * Question text. `{value}` is replaced with the facet value's label, e.g.
   * "Which of these is a {value} breed?" -> "... a herding breed?".
   */
  prompt: string;
}

export interface FacetDef {
  /** Matches the key used in {@link Entity.facets}. */
  key: string;
  /** Human label for filter controls, e.g. "Type". */
  label: string;
  /**
   * `multi` facets hold an ordered array (a Pokemon's types, a breed's
   * temperament words); `single` facets hold one string.
   */
  kind: "single" | "multi";
  /**
   * Similarity credit when the two entities share *any* value for this facet.
   * Higher means this facet matters more when choosing hard distractors.
   * Omit (or 0) to keep the facet out of similarity scoring entirely.
   */
  weight?: number;
  /**
   * Extra credit, for `multi` facets only, when the *first* values match. Use
   * it where the array is ordered by significance (a Pokemon's primary type).
   * Scored instead of `weight`, never on top of it.
   */
  primaryWeight?: number;
  /**
   * Fixed options for filter controls, in the order they should appear. Omit to
   * derive them from the entities with {@link facetOptions}.
   */
  values?: readonly FacetOption[];
  /** Present if this facet can be turned into a quiz question. */
  quiz?: FacetQuizSpec;
}

/**
 * The part of a pack the facet helpers need. Taking this rather than
 * `Pack<E>` keeps them callable from generic code: `Pack<E>` is not assignable
 * to `Pack<Entity>`, because its callbacks take `E`.
 */
export interface FacetHost {
  readonly facets: readonly FacetDef[];
}

export interface Pack<E extends Entity = Entity> extends FacetHost {
  /** Slug, e.g. "pokemon" or "dogs". */
  id: string;
  /** Display name, e.g. "Pokémon". */
  label: string;
  entities: readonly E[];
  facets: readonly FacetDef[];
  /** Formats an id for display, e.g. "#0025". Defaults to `String(id)`. */
  formatId?: (entity: E) => string;
  /**
   * Whether {@link Entity.imageUrl} actually resolves. Some source datasets
   * have rows with no sprite, which render as invisible, unclickable boxes, so
   * anything placing images on screen filters on this.
   */
  hasImage?: (entity: E) => boolean;
  /** Whether {@link Entity.artUrl} actually resolves. Often a different set. */
  hasArt?: (entity: E) => boolean;
}

/** Normalises a facet value to an array, so `single` and `multi` read alike. */
export function facetValues(entity: Entity, key: string): readonly string[] {
  const raw = entity.facets[key];
  if (raw === undefined) return [];
  return typeof raw === "string" ? [raw] : raw;
}

/** The first facet value, i.e. the primary one for ordered `multi` facets. */
export function primaryFacetValue(
  entity: Entity,
  key: string
): string | undefined {
  return facetValues(entity, key)[0];
}

export function findFacet(
  pack: FacetHost,
  key: string
): FacetDef | undefined {
  return pack.facets.find((f) => f.key === key);
}

/**
 * Options for a facet's filter control: the declared `values` when the pack
 * supplies them, otherwise every value present in `entities`, sorted.
 */
export function facetOptions<E extends Entity>(
  pack: Pack<E>,
  key: string,
  entities: readonly E[] = pack.entities
): readonly FacetOption[] {
  const def = findFacet(pack, key);
  if (def?.values) return def.values;

  const seen = new Set<string>();
  for (const entity of entities) {
    for (const value of facetValues(entity, key)) seen.add(value);
  }

  return [...seen]
    .sort()
    .map((value) => ({ value, label: titleCase(value) }));
}

/** "breed-group" / "breed_group" -> "Breed group". Used for derived labels. */
export function titleCase(value: string): string {
  const spaced = value.replace(/[-_]+/g, " ").trim();
  return spaced.charAt(0).toUpperCase() + spaced.slice(1);
}

/**
 * How plausible `candidate` is as a wrong answer for `answer`: higher is a
 * harder distractor. Driven entirely by the pack's facet weights, so each pack
 * decides what "looks alike" means without the modes knowing anything about it.
 *
 * `ignoreFacetKey` excludes the facet a question is *about*: when asking
 * "which of these is a herding breed?", breed group must not pull the wrong
 * answers toward the right one.
 */
export function similarityScore(
  pack: FacetHost,
  answer: Entity,
  candidate: Entity,
  ignoreFacetKey?: string
): number {
  let score = 0;

  for (const def of pack.facets) {
    if (def.key === ignoreFacetKey) continue;
    if (!def.weight && !def.primaryWeight) continue;

    const mine = facetValues(answer, def.key);
    const theirs = facetValues(candidate, def.key);
    if (mine.length === 0 || theirs.length === 0) continue;

    if (def.kind === "multi" && def.primaryWeight) {
      if (theirs[0] === mine[0]) {
        score += def.primaryWeight;
        continue;
      }
    }

    if (def.weight && theirs.some((value) => mine.includes(value))) {
      score += def.weight;
    }
  }

  return score;
}
