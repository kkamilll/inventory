'use strict';
// Tylko demo: skrót haseł NIE jest bezpieczny. Prawdziwa aplikacja używa scrypt z Node.js.
module.exports = {
  randomUUID: () => globalThis.crypto.randomUUID(),
  randomBytes: (n) => Buffer.from(globalThis.crypto.getRandomValues(new Uint8Array(n))),
  scryptSync(password, salt, length) {
    const out = Buffer.alloc(length);
    const src = Buffer.concat([Buffer.from(password), Buffer.from(salt)]);
    let h = 2166136261;
    for (let i = 0; i < length + src.length; i++) {
      h = Math.imul(h ^ src[i % src.length], 16777619) >>> 0;
      out[i % length] ^= h >>> 24;
    }
    return out;
  },
  timingSafeEqual: (a, b) => a.equals(b),
};
