import test from 'node:test';
import assert from 'node:assert/strict';
import { encode, decode, decodeToString, DecodeError } from '../src/index.js';

test('encodes plain ASCII unchanged', () => {
  assert.equal(encode('hello world'), 'hello world');
});

test('encodes non-ASCII as UTF-8 hex escapes', () => {
  assert.equal(encode('caf\u00e9'), 'caf=C3=A9');
});

test('encodes an equals sign', () => {
  assert.equal(encode('a=b'), 'a=3Db');
});

test('encodes a trailing space', () => {
  assert.equal(encode('hi '), 'hi=20');
});

test('encodes a trailing tab', () => {
  assert.equal(encode('hi\t'), 'hi=09');
});

test('keeps interior spaces unencoded', () => {
  assert.equal(encode('a b'), 'a b');
});

test('encodes a space before a newline', () => {
  assert.equal(encode('a \nb'), 'a=20\nb');
});

test('inserts soft line breaks before 76 characters', () => {
  const input = 'x'.repeat(80);
  const encoded = encode(input);
  const lines = encoded.split('\n');
  assert.ok(lines.every((line) => line.length <= 75));
  assert.equal(decodeToString(encoded), input);
});

test('decodes hex escapes to bytes', () => {
  const bytes = decode('caf=C3=A9');
  assert.deepEqual(Array.from(bytes), [0x63, 0x61, 0x66, 0xc3, 0xa9]);
});

test('decodes a soft line break', () => {
  assert.equal(decodeToString('hel=\nlo'), 'hello');
});

test('decodes a CRLF soft line break', () => {
  assert.equal(decodeToString('hel=\r\nlo'), 'hello');
});

test('round-trips UTF-8 text', () => {
  const input = '\u00e9\u00e8\u00ea \u4e2d\u6587 \ud83d\ude00';
  assert.equal(decodeToString(encode(input)), input);
});

test('throws on a truncated escape at end of input', () => {
  assert.throws(() => decode('abc='), DecodeError);
});

test('throws on a truncated escape with one hex digit', () => {
  assert.throws(() => decode('abc=A'), DecodeError);
});

test('throws on a non-hex escape sequence', () => {
  assert.throws(() => decode('abc=ZZ'), DecodeError);
});

test('decodes an empty string to empty bytes', () => {
  assert.deepEqual(Array.from(decode('')), []);
});

test('encodes an empty string to an empty string', () => {
  assert.equal(encode(''), '');
});
