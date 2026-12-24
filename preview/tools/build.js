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
  return recipe.map(({ size, seed }) => ({ id: `${size}-${seed}`, patches: makeBoard(size, seed).patches }));
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const boards = buildBoards().map(({ id, patches }) => (
    `  {\n    id: '${id}',\n    patches: [\n${patches.map((line) => `      '${line}',\n`).join('')}    ],\n  },\n`
  ));
  const text = `// Made by tools/build.js. One letter per square: the patch it belongs to.
// Saved games use the ids. The answers are not kept here.
export const BOARDS = [\n${boards.join('')}];\n`;
  await writeFile(new URL('../data/boards.js', import.meta.url), text);
  console.log(`Wrote ${boards.length} boards`);
}
