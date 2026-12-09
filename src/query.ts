import {
  facetValues,
  findFacet,
  type Entity,
  type FacetHost,
  type Pack,
} from "./pack";
import { sample } from "./random";

/**
 * A dense board (hide & seek, a large matching grid) needs a few hundred rows
 * in one request; splitting it into capped batches meant independent draws
 * that overlapped.
 */
export const MAX_RANDOM = 500;

export interface PackQuery {
  /** Case-insensitive substring match on {@link Entity.name}. */
  query?: string;
  /** Exact id match, compared as a string so numeric and slug ids both work. */
  id?: string | number;
  /**
   * Facet key -> required value. A `multi` facet matches when the value is
   * among the entity's values; a `single` facet matches on equality. Unknown
   * keys are ignored rather than returning nothing.
   */
  facets?: Readonly<Record<string, string | undefined>>;
  /** Drop entities whose {@link Pack.hasImage} is false. */
  withImage?: boolean;
  /** Drop entities whose {@link Pack.hasArt} is false. */
  withArt?: boolean;
  /** Sample this many, uniformly, capped at {@link MAX_RANDOM}. */
  random?: number;
  offset?: number;
  limit?: number;
}

export type PackQueryResult<E extends Entity> =
  | { ok: true; entities: E[]; total: number }
  | { ok: false; status: number; error: string };

/**
 * Filter, sample or paginate a pack. Returns a result object rather than
 * throwing so an HTTP handler can map it straight onto a status code, and so
 * the same function is usable client-side against an in-memory pack.
 *
 * `random` and `offset`/`limit` are two different meanings of "which rows":
 * composing them would paginate an already-sampled set. Rejected explicitly
 * rather than silently.
 */
export function queryPack<E extends Entity>(
  pack: Pack<E>,
  params: PackQuery = {}
): PackQueryResult<E> {
  let results: readonly E[] = pack.entities;

  if (params.withImage && pack.hasImage) {
    const hasImage = pack.hasImage;
    results = results.filter((e) => hasImage(e));
  }

  if (params.withArt && pack.hasArt) {
    const hasArt = pack.hasArt;
    results = results.filter((e) => hasArt(e));
  }

  if (params.query) {
    const needle = params.query.toLowerCase();
    results = results.filter((e) => e.name.toLowerCase().includes(needle));
  }

  if (params.id !== undefined) {
    const wanted = String(params.id);
    results = results.filter((e) => String(e.id) === wanted);
  }

  if (params.facets) {
    for (const [key, value] of Object.entries(params.facets)) {
      if (!value) continue;
      if (!findFacet(pack, key)) continue;
      results = results.filter((e) => facetValues(e, key).includes(value));
    }
  }

  if (params.random !== undefined) {
    if (params.offset !== undefined || params.limit !== undefined) {
      return {
        ok: false,
        status: 400,
        error:
          "`random` cannot be combined with `offset` or `limit`. Use `random` to sample, or `offset`/`limit` to paginate.",
      };
    }

    if (!Number.isFinite(params.random) || params.random < 1) {
      return {
        ok: false,
        status: 400,
        error: "`random` must be a positive integer.",
      };
    }

    const count = Math.min(params.random, MAX_RANDOM);
    const picked = sample(results, count);
    return { ok: true, entities: picked, total: picked.length };
  }

  const total = results.length;
  const offset = params.offset ?? 0;
  const limit = params.limit ?? total;

  return { ok: true, entities: results.slice(offset, offset + limit), total };
}

/** A URL/querystring bag, as `req.query` or `URLSearchParams.entries` gives it. */
export type RawQuery = Readonly<
  Record<string, string | string[] | undefined>
>;

function first(raw: string | string[] | undefined): string | undefined {
  if (raw === undefined) return undefined;
  return Array.isArray(raw) ? raw[0] : raw;
}

function int(raw: string | string[] | undefined): number | undefined {
  const value = first(raw);
  if (value === undefined) return undefined;
  return parseInt(value, 10);
}

/**
 * Maps raw request query params onto a {@link PackQuery}. Every facet the pack
 * declares becomes a filter param under its own key, so a pack gains a filter
 * by declaring a facet and the route never changes.
 *
 * `spritesOnly` / `artOnly` are accepted as the `withImage` / `withArt` flags
 * under the names the existing pokestop API used.
 */
export function parsePackQuery(pack: FacetHost, raw: RawQuery): PackQuery {
  const facets: Record<string, string | undefined> = {};
  for (const def of pack.facets) {
    const value = first(raw[def.key]);
    if (value) facets[def.key] = value;
  }

  const random = int(raw.random);

  return {
    query: first(raw.query),
    id: first(raw.id),
    facets,
    withImage: first(raw.spritesOnly) === "1" || first(raw.withImage) === "1",
    withArt: first(raw.artOnly) === "1" || first(raw.withArt) === "1",
    // `random` is only "present" if the caller sent it at all: a missing param
    // must stay undefined so pagination applies, but an unparseable one has to
    // reach queryPack so it can be rejected.
    random: raw.random === undefined ? undefined : (random as number),
    offset: int(raw.offset),
    limit: int(raw.limit),
  };
}
