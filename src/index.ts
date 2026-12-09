/**
 * pack-play — the mini-game engine behind Pokéstop Arcade and Pup Parade.
 *
 * Nothing here knows what a Pokémon or a dog is. A host app supplies a
 * {@link Pack} (named, pictured entities plus facet definitions) and every mode
 * works off that. See README.md for the shape of a pack.
 */

export type {
  Entity,
  FacetDef,
  FacetHost,
  FacetOption,
  FacetQuizSpec,
  FacetValue,
  Pack,
} from "./pack";
export {
  facetOptions,
  facetValues,
  findFacet,
  primaryFacetValue,
  similarityScore,
  titleCase,
} from "./pack";

export { pickOne, sample, shuffle } from "./random";

export type { PackQuery, PackQueryResult, RawQuery } from "./query";
export { MAX_RANDOM, parsePackQuery, queryPack } from "./query";

export type { ChoiceSpec, Round, Similarity } from "./modes/silhouette";
export { buildSilhouetteRound, pickDistractors } from "./modes/silhouette";

export type { MatchCard } from "./modes/matching";
export { buildMatchingDeck } from "./modes/matching";

export type {
  Direction,
  PlacedWord,
  WordSearchPuzzle,
  WordSearchSpec,
} from "./modes/wordsearch";
export {
  DIRECTIONS,
  buildWordSearch,
  canPlace,
  isStraightLine,
  matchSelection,
  wordCells,
  wordSearchCandidates,
} from "./modes/wordsearch";

export type {
  FacetQuestion,
  IdentifyQuestion,
  QuizQuestion,
  QuizSpec,
} from "./modes/quiz";
export {
  buildFacetQuestion,
  buildIdentifyQuestion,
  buildQuizQuestion,
  isCorrect,
  namesAreAmbiguous,
  questionFacet,
  quizzableFacets,
} from "./modes/quiz";
