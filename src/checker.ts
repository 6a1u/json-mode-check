export type ParseResult = {
  ok: boolean;
  index: number;
  message: string;
};

function byteOffset(text: string, charIndex: number): number {
  return Buffer.byteLength(text.slice(0, charIndex), 'utf8');
}

class JsonParser {
  text: string;
  pos: number;

  constructor(text: string) {
    this.text = text;
    this.pos = 0;
  }

  fail(message: string): ParseResult {
    return { ok: false, index: byteOffset(this.text, this.pos), message };
  }

  skipWhitespace(): void {
    while (this.pos < this.text.length) {
      const code = this.text.charCodeAt(this.pos);
      if (code === 32 || code === 9 || code === 10 || code === 13) {
        this.pos += 1;
      } else {
        break;
      }
    }
  }

  parse(): ParseResult {
    this.skipWhitespace();
    if (this.pos >= this.text.length) return this.fail('empty input');
    const value = this.parseValue();
    if (!value.ok) return value;
    this.skipWhitespace();
    if (this.pos < this.text.length) return this.fail('trailing data after JSON value');
    return { ok: true, index: byteOffset(this.text, this.pos), message: 'valid JSON' };
  }

  parseValue(): ParseResult {
    this.skipWhitespace();
    if (this.pos >= this.text.length) return this.fail('expected a JSON value');
    const code = this.text.charCodeAt(this.pos);
    if (code === 34) return this.parseString();
    if (code === 123) return this.parseObject();
    if (code === 91) return this.parseArray();
    if (code === 45 || (code >= 48 && code <= 57)) return this.parseNumber();
    if (this.text.startsWith('true', this.pos)) {
      this.pos += 4;
      return { ok: true, index: byteOffset(this.text, this.pos), message: 'true' };
    }
    if (this.text.startsWith('false', this.pos)) {
      this.pos += 5;
      return { ok: true, index: byteOffset(this.text, this.pos), message: 'false' };
    }
    if (this.text.startsWith('null', this.pos)) {
      this.pos += 4;
      return { ok: true, index: byteOffset(this.text, this.pos), message: 'null' };
    }
    return this.fail('expected a JSON value');
  }

  parseString(): ParseResult {
    this.pos += 1;
    while (this.pos < this.text.length) {
      const code = this.text.charCodeAt(this.pos);
      if (code === 34) {
        this.pos += 1;
        return { ok: true, index: byteOffset(this.text, this.pos), message: 'string' };
      }
      if (code === 92) {
        this.pos += 1;
        if (this.pos >= this.text.length) return this.fail('unterminated escape sequence');
        const escCode = this.text.charCodeAt(this.pos);
        if (escCode === 117) {
          for (let i = 0; i < 4; i += 1) {
            this.pos += 1;
            if (this.pos >= this.text.length) return this.fail('short unicode escape');
            const hex = this.text.charCodeAt(this.pos);
            const isHex = (hex >= 48 && hex <= 57) || (hex >= 65 && hex <= 70) || (hex >= 97 && hex <= 102);
            if (!isHex) return this.fail('invalid unicode escape');
          }
          this.pos += 1;
          continue;
        }
        const simple = [34, 92, 47, 98, 102, 110, 114, 116];
        if (simple.includes(escCode)) {
          this.pos += 1;
          continue;
        }
        return this.fail('invalid escape sequence');
      }
      if (code < 32) return this.fail('unescaped control character in string');
      this.pos += 1;
    }
    return this.fail('unterminated string');
  }

  parseNumber(): ParseResult {
    const start = this.pos;
    if (this.text.charCodeAt(this.pos) === 45) this.pos += 1;
    if (this.pos >= this.text.length) return this.fail('expected digit after minus');
    const first = this.text.charCodeAt(this.pos);
    if (first === 48) {
      this.pos += 1;
      const next = this.text.charCodeAt(this.pos);
      if (next >= 48 && next <= 57) return this.fail('leading zero in number');
    } else if (first >= 49 && first <= 57) {
      while (this.pos < this.text.length) {
        const code = this.text.charCodeAt(this.pos);
        if (code < 48 || code > 57) break;
        this.pos += 1;
      }
    } else {
      return this.fail('expected digit');
    }
    if (this.text.charCodeAt(this.pos) === 46) {
      this.pos += 1;
      const digit = this.text.charCodeAt(this.pos);
      if (digit < 48 || digit > 57) return this.fail('expected digit after decimal point');
      while (this.pos < this.text.length) {
        const code = this.text.charCodeAt(this.pos);
        if (code < 48 || code > 57) break;
        this.pos += 1;
      }
    }
    const exp = this.text.charCodeAt(this.pos);
    if (exp === 101 || exp === 69) {
      this.pos += 1;
      const sign = this.text.charCodeAt(this.pos);
      if (sign === 43 || sign === 45) this.pos += 1;
      const digit = this.text.charCodeAt(this.pos);
      if (digit < 48 || digit > 57) return this.fail('expected digit in exponent');
      while (this.pos < this.text.length) {
        const code = this.text.charCodeAt(this.pos);
        if (code < 48 || code > 57) break;
        this.pos += 1;
      }
    }
    return { ok: true, index: byteOffset(this.text, this.pos), message: this.text.slice(start, this.pos) };
  }

  parseObject(): ParseResult {
    this.pos += 1;
    this.skipWhitespace();
    if (this.text.charCodeAt(this.pos) === 125) {
      this.pos += 1;
      return { ok: true, index: byteOffset(this.text, this.pos), message: 'object' };
    }
    while (true) {
      this.skipWhitespace();
      if (this.text.charCodeAt(this.pos) !== 34) return this.fail('expected object key string');
      const key = this.parseString();
      if (!key.ok) return key;
      this.skipWhitespace();
      if (this.text.charCodeAt(this.pos) !== 58) return this.fail('expected colon after object key');
      this.pos += 1;
      const value = this.parseValue();
      if (!value.ok) return value;
      this.skipWhitespace();
      const code = this.text.charCodeAt(this.pos);
      if (code === 125) {
        this.pos += 1;
        return { ok: true, index: byteOffset(this.text, this.pos), message: 'object' };
      }
      if (code !== 44) return this.fail('expected comma or closing brace');
      this.pos += 1;
    }
  }

  parseArray(): ParseResult {
    this.pos += 1;
    this.skipWhitespace();
    if (this.text.charCodeAt(this.pos) === 93) {
      this.pos += 1;
      return { ok: true, index: byteOffset(this.text, this.pos), message: 'array' };
    }
    while (true) {
      const value = this.parseValue();
      if (!value.ok) return value;
      this.skipWhitespace();
      const code = this.text.charCodeAt(this.pos);
      if (code === 93) {
        this.pos += 1;
        return { ok: true, index: byteOffset(this.text, this.pos), message: 'array' };
      }
      if (code !== 44) return this.fail('expected comma or closing bracket');
      this.pos += 1;
    }
  }
}

export function checkRecord(text: string): ParseResult {
  return new JsonParser(text).parse();
}

export function fixNewlinesInStrings(text: string): { text: string; count: number } {
  let out = '';
  let inString = false;
  let escaped = false;
  let count = 0;
  for (let i = 0; i < text.length; i += 1) {
    const code = text.charCodeAt(i);
    const ch = text[i];
    if (inString) {
      if (escaped) {
        out += ch;
        escaped = false;
        continue;
      }
      if (code === 92) {
        out += ch;
        escaped = true;
        continue;
      }
      if (code === 34) {
        out += ch;
        inString = false;
        continue;
      }
      if (code === 10) {
        out += String.fromCharCode(92, 110);
        count += 1;
        continue;
      }
      if (code === 13) {
        out += String.fromCharCode(92, 114);
        count += 1;
        continue;
      }
      out += ch;
      continue;
    }
    out += ch;
    if (code === 34) inString = true;
  }
  return { text: out, count };
}
