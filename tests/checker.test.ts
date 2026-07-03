import test from 'node:test';
import assert from 'node:assert/strict';
import { checkRecord, fixNewlinesInStrings } from '../src/checker.ts';

test('accepts strict JSON objects', () => {
  const result = checkRecord('{"status":200,"path":"/var/log/nginx/access.log"}');
  assert.equal(result.ok, true);
  assert.equal(result.message, 'valid JSON');
});

test('rejects a trailing comma', () => {
  const result = checkRecord('{"a":1,}');
  assert.equal(result.ok, false);
  assert.equal(result.index, 7);
  assert.match(result.message, /object key/);
});

test('reports invalid escapes at the escape byte', () => {
  const result = checkRecord('{"msg":"bad' + String.fromCharCode(92) + 'q"}');
  assert.equal(result.ok, false);
  assert.match(result.message, /escape/);
});

test('reports control characters inside strings', () => {
  const result = checkRecord('{"msg":"line' + String.fromCharCode(10) + 'break"}');
  assert.equal(result.ok, false);
  assert.match(result.message, /control character/);
});

test('counts byte offsets with multibyte prefixes', () => {
  const result = checkRecord('{"é":1,}');
  assert.equal(result.ok, false);
  assert.equal(result.index, 8);
});

test('escapes raw newlines inside strings only', () => {
  const raw = '{"msg":"one' + String.fromCharCode(10) + 'two"}' + String.fromCharCode(10) + '{"ok":true}';
  const expected = '{"msg":"one' + String.fromCharCode(92, 110) + 'two"}' + String.fromCharCode(10) + '{"ok":true}';
  const fixed = fixNewlinesInStrings(raw);
  assert.equal(fixed.count, 1);
  assert.equal(fixed.text, expected);
  const records = fixed.text.split(String.fromCharCode(10));
  assert.equal(checkRecord(records[0]).ok, true);
  assert.equal(checkRecord(records[1]).ok, true);
});
