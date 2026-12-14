# Fastest Top-10 Word Frequency Sprint in Node

[![make.fun · u-bryanphan-fastest-top-10-word-frequency-sprint-in-b36d0636](https://make.fun/badge/u-bryanphan-fastest-top-10-word-frequency-sprint-in-b36d0636.svg)](https://make.fun/bounty/u-bryanphan-fastest-top-10-word-frequency-sprint-in-b36d0636?utm_source=github&utm_medium=readme&utm_campaign=u-bryanphan-fastest-top-10-word-frequency-sprint-in-b36d0636)
[![rank](https://make.fun/badge/u-bryanphan-fastest-top-10-word-frequency-sprint-in-b36d0636/omelet25/fastest-top10-word-frequency/rank.svg)](https://make.fun/bounty/u-bryanphan-fastest-top-10-word-frequency-sprint-in-b36d0636/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=u-bryanphan-fastest-top-10-word-frequency-sprint-in-b36d0636)
[![reward](https://make.fun/badge/u-bryanphan-fastest-top-10-word-frequency-sprint-in-b36d0636/omelet25/fastest-top10-word-frequency/reward.svg)](https://make.fun/bounty/u-bryanphan-fastest-top-10-word-frequency-sprint-in-b36d0636?utm_source=github&utm_medium=readme&utm_campaign=u-bryanphan-fastest-top-10-word-frequency-sprint-in-b36d0636)

Reads the single `.in` file from the input directory (`MAKEFUN_INPUT_DIR`, or
`/input` when unset), counts lowercase ASCII words, and writes the ten most
frequent words with their counts to the matching `.out` file in the output
directory (`MAKEFUN_OUTPUT_DIR`, or `/output` when unset). Ties are broken by
ascending lexicographic order.

## How it works

The input is read once and scanned as raw bytes. Words of up to twelve
letters are packed into two 32-bit integers (five bits per letter), so
counting builds no strings and hashes no text. Counts live in a custom
open-addressing table over a single typed array. Longer words keep a pointer
to their first occurrence and are identified by comparing the actual bytes,
so no two different words can ever be merged. Only the answer words are
turned back into text, and the top ten are selected in one pass over the
distinct words.

Run it with Node.js 22:

```sh
node main.ts
```
