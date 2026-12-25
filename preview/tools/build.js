// Writes data/boards.js from the list below. Run with: npm run boards
// For different boards, change the seeds here, not the finished file.
import { writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { makeBoard } from './make.js';

export const RECIPE = [
  { size: 5, seed: 20 },
  { size: 6, seed: 17 },
  { size: 8, seed: 25 },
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
