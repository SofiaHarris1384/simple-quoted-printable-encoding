# simple-quoted-printable-encoding

Encodes and decodes text containing non-ASCII characters into a 7-bit ASCII-safe format using equals signs.

```js
import { encode, decodeToString } from 'simple-quoted-printable-encoding';

const encoded = encode('caf\u00e9');
// 'caf=C3=A9'

const decoded = decodeToString(encoded);
// 'caf\u00e9'
```

The package exports four names: `encode`, `decode`, `decodeToString`, and `DecodeError`.

## Why this exists

Quoted-printable is the encoding email and some older protocols use to carry
UTF-8 text through channels that only accept 7-bit ASCII. The problem is not
the encoding itself, which is simple, but the boundary conditions: trailing
spaces and tabs must be escaped or they vanish in transit, soft line breaks
must fit inside 76 characters, and malformed input has to be distinguishable
from valid input that happens to decode to nothing.

This library makes one deliberate trade-off: `decode` is strict. If it sees
an equals sign that is not followed by two hex digits, a soft line break, or
the end of input, it throws a `DecodeError` instead of guessing. That means a
caller with slightly damaged input gets an exception rather than a quietly
corrupted string. If you need lenient recovery, catch the error and handle it
at the call site.

## The awkward edge

A space or tab is only encoded when it is the last byte on a line. A space in
the middle of a line is left as-is, because encoding every space would roughly
triple the size of ordinary prose. The consequence is that `encode('a b')`
returns `'a b'`, while `encode('a ')` returns `'a=20'`. Both are correct
quoted-printable, but the asymmetry surprises people the first time they see
it.

## API

### `encode(input: string | Uint8Array): string`

Returns the quoted-printable representation of `input`. Strings are encoded
as UTF-8 first, so non-ASCII characters become `=XX` sequences. Soft line
breaks are inserted so no output line exceeds 75 characters.

### `decode(input: string): Uint8Array`

Returns the raw bytes represented by `input`. Throws `DecodeError` on a
malformed escape sequence.

### `decodeToString(input: string): string`

Calls `decode` and interprets the result as UTF-8. Use this when you know the
original text was UTF-8.

### `DecodeError`

An `Error` subclass thrown by `decode` and `decodeToString`.
