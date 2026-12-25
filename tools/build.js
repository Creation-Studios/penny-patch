// Writes data/boards.js from the list below. Run with: node tools/build.js
// For different boards, change the seeds here, not the finished file.
// Keep them in order: by size, then the hardest step the logic solver needs, then
// how often it needs that step, then seed. A board's number is its place here.
import { writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { makeBoard } from './make.js';

export const RECIPE = [
  { size: 5, seed: 3 },
  { size: 5, seed: 4 },
  { size: 5, seed: 31 },
  { size: 5, seed: 18 },
  { size: 5, seed: 43 },
  { size: 5, seed: 21 },

  { size: 6, seed: 7 },
  { size: 6, seed: 23 },
  { size: 6, seed: 10 },
  { size: 6, seed: 18 },
  { size: 6, seed: 24 },
  { size: 6, seed: 52 },
  { size: 6, seed: 28 },
  { size: 6, seed: 200 },

  { size: 7, seed: 17 },
  { size: 7, seed: 77 },
  { size: 7, seed: 3 },
  { size: 7, seed: 7 },
  { size: 7, seed: 35 },
  { size: 7, seed: 41 },
  { size: 7, seed: 22 },
  { size: 7, seed: 14 },

  { size: 8, seed: 67 },
  { size: 8, seed: 45 },
  { size: 8, seed: 36 },
  { size: 8, seed: 12 },
  { size: 8, seed: 53 },
  { size: 8, seed: 10 },
  { size: 8, seed: 35 },
  { size: 8, seed: 118 },
];

export function buildBoards(recipe = RECIPE) {
  return recipe.map(({ size, seed }) => {
    const { patches, coins } = makeBoard(size, seed);
    return { id: `${size}-${seed}`, patches, coins };
  });
}

// The whole of data/boards.js.
export function boardsFile(boards = buildBoards()) {
  const entries = boards.map(({ id, patches, coins }) => (
    `  {\n    id: '${id}',\n    patches: [\n${patches.map((line) => `      '${line}',\n`).join('')}    ],\n    coins: [${coins.join(', ')}],\n  },\n`
  ));
  return `// Made by tools/build.js. Don't edit it by hand. Saved games use the ids.
//   patches  one letter per square: the patch it belongs to
//   coins    the squares that hold a coin, counted row by row from 0 at the top left
export const BOARDS = [\n${entries.join('')}];\n`;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  await writeFile(new URL('../data/boards.js', import.meta.url), boardsFile());
  console.log(`Wrote ${RECIPE.length} boards`);
}
