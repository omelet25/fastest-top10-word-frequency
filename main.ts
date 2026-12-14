// Fastest Top-10 Word Frequency Sprint in Node.
//
// The input is read once and scanned as raw bytes.  A word of up to
// twelve letters is packed into two 32-bit integers, five bits per
// letter (values 1..26), so counting builds no strings and hashes no
// text.  Counts live in a custom open-addressing table backed by one
// Int32Array with four words per slot: packed first half, packed
// second half, count, and metadata.  Metadata is the length for a
// short word; for a longer word it is the negated first-occurrence
// offset, and identity is then decided by comparing the actual
// bytes, so collisions of any hash can never merge different words.
// Only the (at most) ten answer words become text again at the end.
//
// The counting loop is deliberately flat: no nested closures capture
// its variables and no helper is called per word, because each run
// is a single cold process and interpreter overhead is real time.

const fs = require('node:fs');

const inputDir = process.env.MAKEFUN_INPUT_DIR || '/input';
const outputDir = process.env.MAKEFUN_OUTPUT_DIR || '/output';

const names = fs.readdirSync(inputDir);
let inputName = '';
for (let i = 0; i < names.length; i++) {
  if (names[i].endsWith('.in')) {
    inputName = names[i];
    break;
  }
}
const raw = fs.readFileSync(inputDir + '/' + inputName);
const buf = new Uint8Array(raw.buffer, raw.byteOffset, raw.length);
const n = buf.length;

// Initial capacity follows the input size; the table doubles when
// three quarters full, which the disclosed distributions need at
// most twice.
let cap = 1024;
while (cap < 65536 && cap * 12 < n) cap <<= 1;
let mask = cap - 1;
let growAt = (cap * 3) >> 2;
let tab = new Int32Array(cap * 4);
let occupied = new Int32Array(cap);
let distinct = 0;

// Double the table and rehash every occupied slot into it.  Called
// rarely (at most a few times per run), so it lives outside the
// counting loop and hands the new state back as a small array.
function grownTable(oldTab, oldOccupied, count, oldCap) {
  const newCap = oldCap << 1;
  const newMask = newCap - 1;
  const newTab = new Int32Array(newCap * 4);
  const newOccupied = new Int32Array(newCap);
  for (let j = 0; j < count; j++) {
    const oldBase = oldOccupied[j] << 2;
    const ok1 = oldTab[oldBase];
    const ok2 = oldTab[oldBase + 1];
    let oh = Math.imul(ok1 ^ Math.imul(ok2, 0x85ebca6b), 0xc2b2ae35);
    oh ^= oh >>> 13;
    let os = oh & newMask;
    while (newTab[(os << 2) + 2] !== 0) os = (os + 1) & newMask;
    const nb = os << 2;
    newTab[nb] = ok1;
    newTab[nb + 1] = ok2;
    newTab[nb + 2] = oldTab[oldBase + 2];
    newTab[nb + 3] = oldTab[oldBase + 3];
    newOccupied[j] = os;
  }
  return [newTab, newOccupied, newCap];
}

let i = 0;
while (i < n) {
  // Skip separators: anything that is not a lowercase letter.
  let b = buf[i];
  while (b < 97 || b > 122) {
    i++;
    if (i >= n) break;
    b = buf[i];
  }
  if (i >= n) break;

  const start = i;
  let k1 = 0;
  let k2 = 0;
  let len = 0;
  // Pack the first twelve letters; past that, only the length and
  // the end position matter, so the tail scan is a plain skip.
  while (i < n && len < 12) {
    b = buf[i];
    if (b < 97 || b > 122) break;
    const v = b - 96;
    if (len < 6) k1 = (k1 << 5) | v;
    else k2 = (k2 << 5) | v;
    len++;
    i++;
  }
  while (i < n) {
    b = buf[i];
    if (b < 97 || b > 122) break;
    len++;
    i++;
  }

  let h = Math.imul(k1 ^ Math.imul(k2, 0x85ebca6b), 0xc2b2ae35);
  h ^= h >>> 13;
  let slot = h & mask;

  if (len <= 12) {
    for (;;) {
      const base = slot << 2;
      const cnt = tab[base + 2];
      if (cnt === 0) {
        if (distinct >= growAt) {
          const grown = grownTable(tab, occupied, distinct, cap);
          tab = grown[0];
          occupied = grown[1];
          cap = grown[2];
          mask = cap - 1;
          growAt = (cap * 3) >> 2;
          slot = h & mask;
          continue;
        }
        tab[base] = k1;
        tab[base + 1] = k2;
        tab[base + 2] = 1;
        tab[base + 3] = len;
        occupied[distinct++] = slot;
        break;
      }
      // The packed halves already determine the length, except that
      // a twelve-letter word and a longer word share both halves;
      // the metadata check separates exactly that case.
      if (tab[base] === k1 && tab[base + 1] === k2 &&
          (len !== 12 || tab[base + 3] === 12)) {
        tab[base + 2] = cnt + 1;
        break;
      }
      slot = (slot + 1) & mask;
    }
  } else {
    for (;;) {
      const base = slot << 2;
      const cnt = tab[base + 2];
      if (cnt === 0) {
        if (distinct >= growAt) {
          const grown = grownTable(tab, occupied, distinct, cap);
          tab = grown[0];
          occupied = grown[1];
          cap = grown[2];
          mask = cap - 1;
          growAt = (cap * 3) >> 2;
          slot = h & mask;
          continue;
        }
        tab[base] = k1;
        tab[base + 1] = k2;
        tab[base + 2] = 1;
        tab[base + 3] = -start - 1;
        occupied[distinct++] = slot;
        break;
      }
      if (tab[base] === k1 && tab[base + 1] === k2 && tab[base + 3] < 0) {
        const pos = -tab[base + 3] - 1;
        // The stored occurrence must end exactly where this word
        // ends and match it byte for byte past the packed prefix.
        // Comparing from the tail finds the difference sooner in
        // families of long words that share a long prefix.
        const endByte = pos + len < n ? buf[pos + len] : 0;
        if (pos + len <= n && (endByte < 97 || endByte > 122)) {
          let same = true;
          for (let p = len - 1; p >= 12; p--) {
            if (buf[pos + p] !== buf[start + p]) {
              same = false;
              break;
            }
          }
          if (same) {
            tab[base + 2] = cnt + 1;
            break;
          }
        }
      }
      slot = (slot + 1) & mask;
    }
  }
}

// Length of the word stored in a slot.
function slotLength(base) {
  const meta = tab[base + 3];
  if (meta > 0) return meta;
  let end = -meta - 1;
  while (end < n && buf[end] >= 97 && buf[end] <= 122) end++;
  return end + meta + 1;
}

// Letter value (1..26) at a position of the word in a slot.
function slotLetter(base, len, p) {
  if (p < 6) {
    const used = len < 6 ? len : 6;
    return (tab[base] >> (5 * (used - 1 - p))) & 31;
  }
  if (p < 12) {
    const used = len < 12 ? len : 12;
    return (tab[base + 1] >> (5 * (used - 1 - p))) & 31;
  }
  return buf[-tab[base + 3] - 1 + p] - 96;
}

// Lexicographic comparison of two slots: negative when a comes
// first, with a word that begins another coming first.
function compareSlots(a, b) {
  const baseA = a << 2;
  const baseB = b << 2;
  const lenA = slotLength(baseA);
  const lenB = slotLength(baseB);
  const shared = lenA < lenB ? lenA : lenB;
  for (let p = 0; p < shared; p++) {
    const d = slotLetter(baseA, lenA, p) - slotLetter(baseB, lenB, p);
    if (d !== 0) return d;
  }
  return lenA - lenB;
}

// One pass over the distinct words keeping the best ten in order:
// count descending, ties by ascending lexicographic order.  Most
// candidates are rejected by count alone; only ties compare words.
const top = [];
let lastCount = 0;
for (let j = 0; j < distinct; j++) {
  const slot = occupied[j];
  const cnt = tab[(slot << 2) + 2];
  if (top.length === 10) {
    if (cnt < lastCount) continue;
    if (cnt === lastCount && compareSlots(slot, top[9]) >= 0) continue;
  }
  let at = top.length < 10 ? top.length : 9;
  while (at > 0) {
    const other = top[at - 1];
    const otherCount = tab[(other << 2) + 2];
    if (otherCount > cnt) break;
    if (otherCount === cnt && compareSlots(other, slot) < 0) break;
    if (at < 10) top[at] = other;
    at--;
  }
  top[at] = slot;
  if (top.length > 10) top.length = 10;
  lastCount = tab[(top[top.length - 1] << 2) + 2];
}

let out = '';
for (let j = 0; j < top.length; j++) {
  const base = top[j] << 2;
  const meta = tab[base + 3];
  let word;
  if (meta > 0) {
    const chars = new Array(meta);
    for (let p = 0; p < meta; p++) {
      chars[p] = String.fromCharCode(96 + slotLetter(base, meta, p));
    }
    word = chars.join('');
  } else {
    const pos = -meta - 1;
    let end = pos;
    while (end < n && buf[end] >= 97 && buf[end] <= 122) end++;
    word = raw.toString('latin1', pos, end);
  }
  out += word + ' ' + tab[base + 2] + '\n';
}

const outputName = inputName.slice(0, inputName.length - 3) + '.out';
fs.writeFileSync(outputDir + '/' + outputName, out);
