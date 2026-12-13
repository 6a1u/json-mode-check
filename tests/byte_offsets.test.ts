import test from 'node:test';
import assert from 'node:assert/strict';
import { checkRecord } from '../src/checker.ts';

test('byte offset includes multibyte prefix', () => {
  const result = checkRecord('{"é":1,}');
  assert.equal(result.ok, false);
  assert.equal(result.index, 8);
  assert.match(result.message, /object key/);
});
