/**
 * Core quoted-printable encoding and decoding routines.
 *
 * The encoder follows RFC 2045 section 6.7: bytes outside the printable
 * ASCII range (33-126) are emitted as =XX, except that spaces and tabs
 * at the end of a line must be encoded so they survive transport.
 *
 * The decoder is deliberately strict about malformed input. Rather than
 * silently dropping bad escape sequences, it throws a DecodeError so a
 * caller can distinguish "this was never quoted-printable" from "this
 * decoded to an empty string".
 */

export class DecodeError extends Error {
  constructor(message) {
    super(message);
    this.name = 'DecodeError';
  }
}

const HEX = '0123456789ABCDEF';

function isPrintableAscii(byte) {
  return byte >= 33 && byte <= 126;
}

function isHexDigit(code) {
  return (
    (code >= 48 && code <= 57) || // 0-9
    (code >= 65 && code <= 70) || // A-F
    (code >= 97 && code <= 102) // a-f
  );
}

function hexValue(code) {
  if (code >= 48 && code <= 57) return code - 48;
  if (code >= 65 && code <= 70) return code - 55;
  return code - 87;
}

/**
 * Encode a string or Uint8Array into quoted-printable text.
 *
 * We operate on bytes rather than code points because quoted-printable
 * is defined in terms of octets. A JavaScript string is first encoded as
 * UTF-8 so that non-ASCII characters produce the expected =XX sequences.
 *
 * @param {string|Uint8Array} input
 * @returns {string} the quoted-printable representation
 */
export function encode(input) {
  const bytes =
    typeof input === 'string' ? new TextEncoder().encode(input) : input;

  const out = [];
  let lineLength = 0;

  // Soft line breaks are inserted before the 76-character limit so that
  // transport layers which add a trailing CRLF do not push us over 76.
  const MAX_LINE = 74;

  for (let i = 0; i < bytes.length; i++) {
    const byte = bytes[i];
    const isLast = i === bytes.length - 1;

    let token;
    if (byte === 10) {
      // Newline: reset the line and emit it literally.
      out.push('\n');
      lineLength = 0;
      continue;
    } else if (byte === 13) {
      // Carriage return is not printable; encode it. A following LF is
      // handled by the LF branch above, preserving CRLF input.
      token = '=0D';
    } else if (byte === 9 || byte === 32) {
      // Tab or space: safe in the middle of a line, but must be encoded
      // when it is the final byte before a newline or EOF.
      const next = i + 1 < bytes.length ? bytes[i + 1] : -1;
      const atLineEnd = isLast || next === 10;
      token = atLineEnd ? '=' + HEX[(byte >> 4) & 0xf] + HEX[byte & 0xf] : String.fromCharCode(byte);
    } else if (isPrintableAscii(byte) && byte !== 61) {
      token = String.fromCharCode(byte);
    } else {
      token = '=' + HEX[(byte >> 4) & 0xf] + HEX[byte & 0xf];
    }

    // If adding this token would exceed the line, insert a soft break.
    // The soft break itself ('=') occupies one column on the current line,
    // so the check accounts for it.
    if (lineLength + token.length + 1 > MAX_LINE) {
      out.push('=\n');
      lineLength = 0;
    }

    out.push(token);
    lineLength += token.length;
  }

  return out.join('');
}

/**
 * Decode quoted-printable text back into a Uint8Array.
 *
 * We return bytes instead of a string because quoted-printable is an
 * octet encoding: the caller decides how to interpret the result. Use
 * decodeToString for the common UTF-8 case.
 *
 * @param {string} input
 * @returns {Uint8Array}
 */
export function decode(input) {
  const out = [];

  for (let i = 0; i < input.length; i++) {
    const ch = input[i];

    if (ch !== '=') {
      out.push(ch.charCodeAt(0) & 0xff);
      continue;
    }

    // '=' at the very end of the input is malformed.
    if (i + 1 >= input.length) {
      throw new DecodeError('truncated escape sequence at end of input');
    }

    const next = input[i + 1];

    if (next === '\n') {
      // Soft line break: consume the '=' and the newline.
      i += 1;
      continue;
    }

    if (next === '\r' && i + 2 < input.length && input[i + 2] === '\n') {
      // Soft line break in CRLF form.
      i += 2;
      continue;
    }

    if (i + 2 >= input.length) {
      throw new DecodeError('truncated escape sequence at end of input');
    }

    const hi = input.charCodeAt(i + 1);
    const lo = input.charCodeAt(i + 2);

    if (!isHexDigit(hi) || !isHexDigit(lo)) {
      throw new DecodeError(
        `invalid escape sequence "=${input[i + 1]}${input[i + 2]}"`
      );
    }

    out.push((hexValue(hi) << 4) | hexValue(lo));
    i += 2;
  }

  return Uint8Array.from(out);
}

/**
 * Convenience wrapper that decodes quoted-printable text and interprets
 * the resulting bytes as UTF-8.
 *
 * @param {string} input
 * @returns {string}
 */
export function decodeToString(input) {
  return new TextDecoder().decode(decode(input));
}
