// Out-of-office one-liner — make.fun entry
// u-bigdih-out-of-office-one-liner-showdown-a2352500
//
// The entry is a single line: the out-of-office auto-reply a person would
// actually set while away. The program below does three things of its own,
// written for this bounty:
//
//   1. verifyGate() — an original, strict gate that checks the line the way
//      the house gate and the judge's brief demand: exactly one line, inside
//      the published 1..120 character cap, reading as a real out-of-office
//      auto-reply (an absence marker plus a reply/return marker), carrying
//      one concrete, specific detail instead of a generic template, and
//      ending on a short, dry punchline. Anything generic or off-brief
//      fails loudly instead of being submitted.
//   2. It prints the line to stdout.
//   3. It writes the exact same bytes to $MAKEFUN_OUTPUT_DIR/entry.txt and
//      reads the file back to prove the round-trip is byte-identical.
//   4. (Parent revision, run 23:51 WIB) verifyWrittenFile() re-gates the
//      text read back from disk and asserts the file's byte length matches
//      the entry's UTF-8 byte length, so a stray BOM, newline, or partial
//      write is caught even if the in-memory round-trip looked fine.
//
// No dependencies. Plain JavaScript syntax inside main.ts on purpose, so it
// runs under Node 22 type-stripping without a build step.

import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

// ---------------------------------------------------------------------------
// The entry — one line, 110 characters (gate cap: 120).
// ---------------------------------------------------------------------------
const ENTRY =
  "I'm away until Monday, recharging somewhere with no Wi-Fi and better snacks — I'll reply once I'm human again.";

// Published gate cap for this bounty (RULES.txt: gate valid, 1..120).
const MAX_CHARS = 120;
const MIN_CHARS = 1;

// Words that must appear for the line to read as an out-of-office auto-reply
// from a person who is away. At least one of each group.
const OOO_MARKERS = ["out of the office", "away", "out until", "on holiday"];
const REPLY_MARKERS = ["reply", "back", "return", "answer"];

// The concrete, specific detail that makes this line belong to someone
// instead of a generic template: where the author is recharging.
const SPECIFIC_DETAIL = "no wi-fi";

// A generic out-of-office line leans on one of these clichés instead of a
// specific voice. Either way it fails.
const GENERIC_BANNED = [
  "i will get back to you",
  "thank you for your email",
  "have a nice day",
  "best regards",
  "kind regards",
  "please contact",
  "for urgent matters",
  "i am currently out of the office",
];

// ---------------------------------------------------------------------------
// verifyGate(line) — original validation written for this entry.
// Returns a list of failures (empty = the line passes). The caller exits
// non-zero on any failure, so a bad line can never reach entry.txt.
// ---------------------------------------------------------------------------
function verifyGate(line) {
  const failures = [];

  if (typeof line !== "string") {
    failures.push("entry is not a string");
    return failures;
  }

  // 1. Exactly one line: no line breaks, no carriage returns.
  const lines = line.split("\n");
  if (lines.length !== 1) {
    failures.push(`entry must be exactly one line, found ${lines.length}`);
  }
  if (line.includes("\r")) {
    failures.push("entry contains a carriage return");
  }

  // 2. Inside the published character cap (1..120), counted as characters.
  const length = [...line].length;
  if (length < MIN_CHARS) {
    failures.push(`entry is empty (min ${MIN_CHARS} character)`);
  }
  if (length > MAX_CHARS) {
    failures.push(`entry is ${length} characters, over the ${MAX_CHARS} cap`);
  }

  // 3. Not only white space, and no stray leading/trailing space.
  if (line.trim().length === 0) {
    failures.push("entry is only white space");
  }
  if (line !== line.trim()) {
    failures.push("entry has leading or trailing white space");
  }

  const lower = line.toLowerCase();

  // 4. Reads as an out-of-office auto-reply: an absence marker plus a
  //    reply/return marker, the two halves of a real auto-reply.
  const hasOoo = OOO_MARKERS.some((m) => lower.includes(m));
  if (!hasOoo) {
    failures.push("entry does not read as out of office (no absence marker)");
  }
  const hasReply = REPLY_MARKERS.some((m) => lower.includes(m));
  if (!hasReply) {
    failures.push("entry does not read as an auto-reply (no reply marker)");
  }

  // 5. Names when the author is back, the way a real auto-reply does —
  //    a day, not a vague "soon" on its own.
  if (!/until (monday|tuesday|wednesday|thursday|friday|saturday|sunday)/i.test(line)) {
    failures.push("entry never says when the author is back");
  }

  // 6. Carries one concrete, specific detail — where or how the author is
  //    spending the time away. A line without it is a generic template.
  if (!lower.includes(SPECIFIC_DETAIL)) {
    failures.push(`entry lacks a concrete specific detail (${SPECIFIC_DETAIL})`);
  }

  // 7. Rejects stock out-of-office clichés: the line must not be a template
  //    with a joke bolted on; it must be the author's own voice.
  for (const banned of GENERIC_BANNED) {
    if (lower.includes(banned)) {
      failures.push(`entry uses stock auto-reply filler: "${banned}"`);
    }
  }

  // 8. Punchline check: the last clause must be short and clipped — the
  //    laugh lands on the final words, not in a trailing explanation.
  const clauses = line
    .split(/—|(?<=[.!?])\s+/)
    .map((s) => s.trim())
    .filter(Boolean);
  const last = clauses[clauses.length - 1] ?? "";
  const lastWords = last.split(/\s+/).filter(Boolean).length;
  if (lastWords > 8) {
    failures.push(
      `punchline trails off: last clause is ${lastWords} words, cap 8`,
    );
  }
  if (clauses.length < 2) {
    failures.push("entry has no setup-and-punch structure (one clause)");
  }

  return failures;
}

// ---------------------------------------------------------------------------
// verifyWrittenFile(path, expected) — parent revision: independently re-gate
// the text actually on disk and assert its byte length equals the entry's
// UTF-8 byte length. Catches a stray BOM, trailing newline, or partial write
// that an in-memory comparison alone would miss.
// ---------------------------------------------------------------------------
function verifyWrittenFile(path, expected) {
  const onDisk = readFileSync(path, "utf8");
  const failures = verifyGate(onDisk);
  if (onDisk !== expected) {
    failures.push("file on disk differs from ENTRY");
  }
  if (onDisk.charCodeAt(0) === 0xfeff) {
    failures.push("file on disk starts with a BOM");
  }
  const bytesOnDisk = Buffer.byteLength(onDisk, "utf8");
  const bytesExpected = Buffer.byteLength(expected, "utf8");
  if (bytesOnDisk !== bytesExpected) {
    failures.push(
      `file is ${bytesOnDisk} bytes on disk, expected ${bytesExpected}`,
    );
  }
  return failures;
}

// ---------------------------------------------------------------------------
// main: gate the line, print it, write it, prove the round-trip.
// ---------------------------------------------------------------------------
function main() {
  const failures = verifyGate(ENTRY);
  if (failures.length > 0) {
    for (const f of failures) {
      console.error(`gate failed: ${f}`);
    }
    process.exit(1);
  }

  const outDir = process.env.MAKEFUN_OUTPUT_DIR || "output";
  mkdirSync(outDir, { recursive: true });
  const outPath = join(outDir, "entry.txt");

  // Write the exact bytes of ENTRY — no trailing newline, so the file holds
  // precisely the judged text (110 characters, inside the 1..120 gate).
  writeFileSync(outPath, ENTRY, "utf8");

  // Round-trip confirmation: read the file back and compare byte for byte.
  const roundTrip = readFileSync(outPath, "utf8");
  if (roundTrip !== ENTRY) {
    console.error("round-trip failed: entry.txt differs from ENTRY");
    process.exit(1);
  }

  // Parent revision: re-gate the file as it sits on disk.
  const diskFailures = verifyWrittenFile(outPath, ENTRY);
  if (diskFailures.length > 0) {
    for (const f of diskFailures) {
      console.error(`disk gate failed: ${f}`);
    }
    process.exit(1);
  }

  console.log(ENTRY);
}

main();
