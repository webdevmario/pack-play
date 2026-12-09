# pack-play

The mini-game engine behind **Pokéstop Arcade** and **Pup Parade**. Nothing in
here knows what a Pokémon or a dog is: a host app supplies a *pack*, and every
mode works off that.

Four modes ship: silhouette guessing, word search, matching, and a
facet-driven multiple-choice quiz. Plus the UI primitives the games are built
from, a Tailwind preset, and the query layer that filters and samples a pack.

## Installing

```bash
npm i github:webdevmario/pack-play#v0.2.0
```

It ships **TypeScript sources, not a build**. In a Next app, transpile it:

```js
// next.config.js
const nextConfig = {
  transpilePackages: ["@webdevmario/pack-play"],
};
```

## A pack

A pack is "a list of named things with pictures, plus a bag of labels". That is
the whole data contract — no mode reaches for a domain-specific field.

```ts
import type { Pack } from "@webdevmario/pack-play";

const dogs: Pack<DogBreed> = {
  id: "dogs",
  label: "Dogs",
  entities: breeds.map((b) => ({
    id: b.slug,
    name: b.name,
    imageUrl: photoUrl(b.slug),   // cards, tiles, quiz photos
    artUrl: portraitUrl(b.slug),  // silhouette round, detail views
    facets: {
      group: b.breedGroup,        // "herding"
      origin: b.country,          // "wales"
      size: b.size,               // "small"
      coat: b.coat,               // ["short", "double"]
    },
  })),
  facets: [
    {
      key: "group",
      label: "Breed group",
      kind: "single",
      weight: 3,
      quiz: { prompt: "Which of these is a {value} breed?" },
    },
    { key: "origin", label: "From", kind: "single", weight: 1 },
    { key: "size", label: "Size", kind: "single", weight: 2 },
    { key: "coat", label: "Coat", kind: "multi", weight: 1 },
  ],
  hasImage: (b) => BREEDS_WITH_PHOTOS.has(b.id),
};
```

### Facets do three jobs

1. **Filters.** `facetOptions(pack, "group")` gives a filter control's options,
   from the facet's declared `values` or derived from the entities.
2. **Distractor similarity.** `weight` is the credit two entities earn for
   sharing *any* value; `primaryWeight` is extra credit, on ordered `multi`
   facets, when their *first* values match (a Pokémon's primary type). Those
   two are scored alternatively, never together. A facet with no weight sits
   out of scoring entirely. This is what makes "hard" distractors hard.
3. **Quiz questions.** A facet with a `quiz` spec can become a question;
   `{value}` in the prompt is replaced with the value's label.

## Querying a pack

`queryPack` filters, samples or paginates. It returns a result object rather
than throwing, so an API route maps it straight onto a status code and a client
can call it against an in-memory pack.

```ts
import { parsePackQuery, queryPack } from "@webdevmario/pack-play";

export default function handler(req, res) {
  const result = queryPack(pack, parsePackQuery(pack, req.query));
  if (!result.ok) return res.status(result.status).json({ error: result.error });
  res.status(200).json({ entities: result.entities, total: result.total });
}
```

`parsePackQuery` turns every facet the pack declares into a filter param under
its own key, so a pack gains a filter by declaring a facet and the route never
changes. `random` is capped at `MAX_RANDOM` (500) and **refuses** to combine
with `offset`/`limit`: those are two different meanings of "which rows", and
composing them would paginate an already-sampled set.

## Modes

```ts
// Silhouette: an answer plus distractors at a chosen closeness.
const round = buildSilhouetteRound(pack, pool, { similarity: "similar" });

// Word search: a grid, plus the words actually placed in it.
const puzzle = buildWordSearch(wordSearchCandidates(pool), { gridSize: 14 });
const hit = matchSelection(puzzle.words, selectedCells);

// Matching: two face-down cards per entity, shuffled.
const deck = buildMatchingDeck(pool);

// Quiz: a facet question or an identify-by-photo question.
const question = buildQuizQuestion(pack, pool, { facetShare: 0.5 });
```

The quiz's two kinds are deliberately different shapes. A **facet** question
names a value and offers names (`present: "name"`) — its wrong answers all
*lack* the asked value but are ranked by similarity on every *other* facet, so
they sit in the same neighbourhood as the answer. An **identify** question names
an entity and offers pictures (`present: "image"`), with wrong answers drawn
from the same facet bucket but never a *variant* of the answer — "pikachu"
against "pikachu-pop-star", or "terrier" against "terrier-norfolk", cannot be
told apart from pictures and so is not a wrong answer at all. Both report `answer`, and `isCorrect(question, choice)`
settles a guess.

## UI

```ts
import { Button, Card, StatTile, fieldClasses } from "@webdevmario/pack-play/ui";
import { useGameTimer } from "@webdevmario/pack-play/hooks";
```

The primitives are written against semantic Tailwind utilities
(`bg-surface-raised`, `rounded-card`, `text-label`), so a host app needs both
halves of the contract:

```ts
// tailwind.config.ts
import packPlay from "@webdevmario/pack-play/tailwind-preset";

export default {
  presets: [packPlay],
  content: [
    "./pages/**/*.{ts,tsx}",
    "./components/**/*.{ts,tsx}",
    // Tailwind only emits classes it can see.
    "./node_modules/@webdevmario/pack-play/src/**/*.{ts,tsx}",
  ],
};
```

```css
/* globals.css — before your own rules, so you can override any token */
@import "@webdevmario/pack-play/styles.css";
```

`styles.css` carries the design tokens as space-separated RGB channels (so
Tailwind's opacity modifiers work) plus the classes the components and the word
search grid need. Re-skin by redefining the variables, not by editing the preset.

## Development

```bash
npm run typecheck   # tsc --noEmit over src, tests and the preset
npm test            # compiles the pure logic to CJS and runs node --test
npm run build       # both
```

There is no bundling step by design: the host app's bundler transpiles the
sources, so there is no publish/version loop while iterating. Use `npm link`
to work on an app and the engine at once.
