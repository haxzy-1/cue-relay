import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { resolve } from 'node:path';

const cli = resolve(process.argv[2] ?? 'packages/cli/bin/knolo.mjs');
const cwd = fileURLToPath(new URL('.', import.meta.url));
const file = name => readFileSync(new URL(name, import.meta.url));
const single = ['matinee.receipt.json', 'evening.receipt.json'];
const spans = single.flatMap(name => {
  const { objectId, start, end } = JSON.parse(file(name)).receipt.returned[0];
  return ['--span', objectId + ':' + start + ':' + end];
});
function receipt(...args) {
  return JSON.parse(execFileSync(process.execPath,
    [cli, 'receipt', ...args, '--pack', 'house.v5'], { cwd, encoding:'utf8' }));
}
const options = [...single, 'both.receipt.json'];
const before = receipt('select', ...single, ...spans);
const after = receipt('select', ...options, ...spans);
assert.deepEqual(before.selected.map(row => row.input), [1, 2]);
assert.deepEqual(after.selected.map(row => row.input), [3]);
assert.deepEqual(after.selected[0].covers, [1, 2]);
assert.equal(after.selected[0].bundleSha256, receipt('cite', options[2]).bundleSha256);
assert.equal(before.totalBytes, single.reduce((n, name) => n + file(name).length, 0));
assert.equal(after.totalBytes, file(options[2]).length);
console.log('Two original files:', before.totalBytes, 'bytes');
console.log('One combined file:', after.totalBytes, 'bytes');
console.log('Both requested byte ranges covered. File hash matches receipt cite.');
