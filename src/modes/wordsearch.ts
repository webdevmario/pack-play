import type { Entity } from "../pack";
import { pickOne } from "../random";

export type Direction = readonly [number, number];

/** All eight directions, so words run forwards, backwards and on diagonals. */
export const DIRECTIONS: readonly Direction[] = [
  [0, 1], // right
  [0, -1], // left
  [1, 0], // down
  [-1, 0], // up
  [1, 1], // down-right
  [-1, -1], // up-left
  [1, -1], // down-left
  [-1, 1], // up-right
];

const LETTERS = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";

/** Attempts per word before giving up on placing it. */
const PLACEMENT_ATTEMPTS = 100;

export interface PlacedWord {
  word: string;
  startRow: number;
  startCol: number;
  direction: Direction;
  found: boolean;
}

export interface WordSearchPuzzle {
  grid: string[][];
  words: PlacedWord[];
  gridSize: number;
}

export interface WordSearchSpec {
  /** Square grid edge. Defaults to 14. */
  gridSize?: number;
  /** How many words to place. Defaults to 8. */
  wordCount?: number;
  /** Shortest usable name. Defaults to 3. */
  minLength?: number;
  /** Longest usable name, so a word still fits the grid. Defaults to 10. */
  maxLength?: number;
}

/**
 * Names that work as word-search entries: upper-cased, long enough to be worth
 * finding, short enough to fit, and letters only.
 *
 * Letters-only is stricter than "no hyphens, spaces or dots": the grid is
 * filled from A-Z, so a name carrying a digit or an accent (porygon2) puts a
 * character in the grid that no other cell can ever be, which reads as a
 * rendering fault rather than a word.
 *
 * Callers sample more entities than `wordCount` because this rejects a good
 * share of them (form names, hyphenated breeds).
 */
export function wordSearchCandidates(entities: readonly Entity[], spec: WordSearchSpec = {}): string[] {
  const minLength = spec.minLength ?? 3;
  const maxLength = spec.maxLength ?? 10;

  return entities
    .map((entity) => entity.name.toUpperCase())
    .filter((name) => name.length >= minLength && name.length <= maxLength && /^[A-Z]+$/.test(name));
}

export function canPlace(
  grid: readonly string[][],
  word: string,
  row: number,
  col: number,
  dir: Direction,
  gridSize: number,
): boolean {
  for (let i = 0; i < word.length; i++) {
    const r = row + dir[0] * i;
    const c = col + dir[1] * i;
    if (r < 0 || r >= gridSize || c < 0 || c >= gridSize) return false;
    const letter = grid[r]?.[c];
    if (letter && letter !== word[i]) return false;
  }
  return true;
}

function placeWord(grid: string[][], word: string, row: number, col: number, dir: Direction): void {
  for (let i = 0; i < word.length; i++) {
    const line = grid[row + dir[0] * i];
    if (line) line[col + dir[1] * i] = word.charAt(i);
  }
}

/**
 * Builds a puzzle from already-filtered candidate words. Words that will not
 * fit after {@link PLACEMENT_ATTEMPTS} random placements are dropped, so the
 * returned `words` is what is actually in the grid — never a wish list.
 */
export function buildWordSearch(candidates: readonly string[], spec: WordSearchSpec = {}): WordSearchPuzzle {
  const gridSize = spec.gridSize ?? 14;
  const wordCount = spec.wordCount ?? 8;

  const grid: string[][] = Array.from({ length: gridSize }, () => Array.from({ length: gridSize }, () => ""));
  const words: PlacedWord[] = [];

  for (const word of candidates) {
    if (words.length >= wordCount) break;

    for (let attempt = 0; attempt < PLACEMENT_ATTEMPTS; attempt++) {
      const direction = pickOne(DIRECTIONS);
      const startRow = Math.floor(Math.random() * gridSize);
      const startCol = Math.floor(Math.random() * gridSize);

      if (canPlace(grid, word, startRow, startCol, direction, gridSize)) {
        placeWord(grid, word, startRow, startCol, direction);
        words.push({ word, startRow, startCol, direction, found: false });
        break;
      }
    }
  }

  // Fill what's left with noise.
  for (const line of grid) {
    for (const [c, letter] of line.entries()) {
      if (!letter) line[c] = LETTERS.charAt(Math.floor(Math.random() * LETTERS.length));
    }
  }

  return { grid, words, gridSize };
}

/** Cell keys, in reading order, for a placed word. Keys are `"row-col"`. */
export function wordCells(placed: PlacedWord): string[] {
  const cells: string[] = [];
  for (let i = 0; i < placed.word.length; i++) {
    cells.push(`${placed.startRow + placed.direction[0] * i}-${placed.startCol + placed.direction[1] * i}`);
  }
  return cells;
}

/**
 * Whether a drag is still a straight run. Checked as cells are added, so a
 * selection can never bend mid-word.
 */
export function isStraightLine(cells: readonly string[]): boolean {
  let step: { rows: number; cols: number } | undefined;
  let last: { row: number; col: number } | undefined;

  for (const cell of cells) {
    const [row = NaN, col = NaN] = cell.split("-").map(Number);
    if (last) {
      const rows = row - last.row;
      const cols = col - last.col;
      // The first move sets the direction, one cell at a time.
      step ??= { rows: Math.sign(rows), cols: Math.sign(cols) };
      if (rows !== step.rows || cols !== step.cols) return false;
    }
    last = { row, col };
  }
  return true;
}

/**
 * The unfound word this selection spells, or null. Matches in either
 * direction, so a word can be traced from whichever end the player starts at.
 */
export function matchSelection(words: readonly PlacedWord[], cells: readonly string[]): PlacedWord | null {
  const selection = cells.join(",");

  for (const placed of words) {
    if (placed.found) continue;
    const forward = wordCells(placed);
    if (selection === forward.join(",") || selection === [...forward].reverse().join(",")) {
      return placed;
    }
  }

  return null;
}
