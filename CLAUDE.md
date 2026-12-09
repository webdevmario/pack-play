# pack-play

Data-agnostic mini-game engine. TypeScript sources only, no build step — host
apps transpile it (`transpilePackages` in Next). Consumed by `pokestop`
(Pokéstop Arcade) and, next, the dog app **Pup Parade**.

See `README.md` for the pack contract and the mode APIs. The short version: a
`Pack` is entities (`id`, `name`, `imageUrl`, optional `artUrl`, a bag of
`facets`) plus `FacetDef`s, and facets drive filters, distractor similarity and
quiz questions. No mode may reach for a domain-specific field — that invariant
is the whole point of the package.

## Layout

| Path | What |
|---|---|
| `src/pack.ts` | `Entity` / `FacetDef` / `Pack`, facet helpers, `similarityScore` |
| `src/random.ts` | `sample` (partial Fisher-Yates), `shuffle`, `pickOne` |
| `src/query.ts` | `queryPack`, `parsePackQuery`, `MAX_RANDOM` |
| `src/modes/` | `silhouette`, `wordsearch`, `matching`, `quiz` |
| `src/ui/`, `src/hooks/` | the shared primitives and `useGameTimer` / `useReducedMotion` |
| `tailwind-preset.ts`, `styles.css` | the styling contract the primitives need |
| `tests/` | `node --test` over the pure logic, via a CJS compile |

`src/ui` is `.tsx` and is deliberately **excluded** from the test compile — the
tests cover logic only and need no DOM.

## Conventions

- Generic helpers that only need facets take `FacetHost`, not `Pack<E>`:
  `Pack<E>` is not assignable to `Pack<Entity>` because its callbacks take `E`,
  so a `Pack<Entity>` parameter breaks every generic caller.
- Internal imports are **extensionless**. That is what a bundler expects; it is
  also why the tests compile to CommonJS rather than running TS directly.
- `tsc --noEmit` and `npm test` are the gate. There is no lint config yet.

## Open work

Priority order. Dates are absolute.

1. **The quiz mode has no UI yet** (2026-12-08). The generator
   (`src/modes/quiz.ts`) is done and covered by tests, but no app renders it:
   pokestop has no quiz page, since the quiz was scoped for the dog app.
   Whoever builds the first quiz screen should ship it as a mode component here
   if it comes out generic, or in the app if it doesn't.
2. **`facetOptions` derived labels are crude** (2026-12-08).
   `titleCase("gen-i")` gives "Gen i". Fine for dogs ("herding" → "Herding"),
   wrong for roman numerals, which is why the Pokémon pack declares explicit
   `values` for generation. Worth a per-facet label override if a second pack
   hits it.
3. **`./styles.css` export is untested outside Next 15** (2026-12-08). The
   `@import "@webdevmario/pack-play/styles.css"` form relies on the bundler
   honouring the `exports` map for CSS. It works under Next 15 / PostCSS.
