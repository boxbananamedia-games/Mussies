// Seeded PRNG. Every random number in the simulation comes from here, so that
// a chronicle is reproducible from its seed alone. See BRIEF section 2.5 and
// the Phase 0 settled decisions.
//
// The important part is fork(). Systems must not share a stream, because then
// the numbers a system draws depend on how many numbers some unrelated system
// drew first, and adding one die roll anywhere reshuffles the whole town. Each
// system takes a named substream instead: rng.fork("genetics") always yields
// the same sequence for a given world seed, whatever else ran.

// cyrb128: string to four 32-bit seeds.
function hashSeed(str) {
  let h1 = 1779033703;
  let h2 = 3144134277;
  let h3 = 1013904242;
  let h4 = 2773480762;
  for (let i = 0; i < str.length; i += 1) {
    const k = str.charCodeAt(i);
    h1 = h2 ^ Math.imul(h1 ^ k, 597399067);
    h2 = h3 ^ Math.imul(h2 ^ k, 2869860233);
    h3 = h4 ^ Math.imul(h3 ^ k, 951274213);
    h4 = h1 ^ Math.imul(h4 ^ k, 2716044179);
  }
  h1 = Math.imul(h3 ^ (h1 >>> 18), 597399067);
  h2 = Math.imul(h4 ^ (h2 >>> 22), 2869860233);
  h3 = Math.imul(h1 ^ (h3 >>> 17), 951274213);
  h4 = Math.imul(h2 ^ (h4 >>> 19), 2716044179);
  return [
    (h1 ^ h2 ^ h3 ^ h4) >>> 0,
    (h2 ^ h1) >>> 0,
    (h3 ^ h1) >>> 0,
    (h4 ^ h1) >>> 0,
  ];
}

// sfc32: small, fast, good enough, and 128 bits of state so substreams do not
// collide in practice.
function sfc32(a, b, c, d) {
  return function next() {
    a |= 0;
    b |= 0;
    c |= 0;
    d |= 0;
    const t = (((a + b) | 0) + d) | 0;
    d = (d + 1) | 0;
    a = b ^ (b >>> 9);
    b = (c + (c << 3)) | 0;
    c = (c << 21) | (c >>> 11);
    c = (c + t) | 0;
    return (t >>> 0) / 4294967296;
  };
}

/**
 * Create a random stream from a seed string.
 * @param {string} seed
 */
export function makeRng(seed) {
  const key = String(seed);
  const [a, b, c, d] = hashSeed(key);
  const next = sfc32(a, b, c, d);

  return {
    seed: key,

    /** Raw float in [0, 1). */
    float: next,

    /** Float in [min, max). */
    range(min, max) {
      return min + next() * (max - min);
    },

    /** Integer in [0, n). */
    int(n) {
      return Math.floor(next() * n);
    },

    /** Integer in [min, max], inclusive both ends. */
    intBetween(min, max) {
      return min + Math.floor(next() * (max - min + 1));
    },

    /** True with probability p. */
    chance(p) {
      return next() < p;
    },

    /** Uniform pick from a non-empty array. */
    pick(arr) {
      if (arr.length === 0) throw new RangeError("rng.pick: empty array");
      return arr[Math.floor(next() * arr.length)];
    },

    /** One of two alleles, for diploid inheritance. */
    coin() {
      return next() < 0.5 ? 0 : 1;
    },

    /**
     * A named, independent substream. Deterministic in the parent seed and the
     * label, and unaffected by how many numbers the parent has drawn.
     */
    fork(label) {
      return makeRng(`${key}/${label}`);
    },
  };
}

export { hashSeed };
