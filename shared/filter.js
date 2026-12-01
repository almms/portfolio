import profanity from "allprofanity";
import { englishDataset, englishRecommendedTransformers, RegExpMatcher } from "obscenity";
import brainrot from "./brainrot.json" with { type: "json" };

const matcher = new RegExpMatcher({
  ...englishDataset.build(),
  ...englishRecommendedTransformers,
});

export const NAME_MAX = 24;
export const BODY_MAX = 280;

const slang = brainrot
  .map((word) => word.replace(/[^a-z0-9]+/g, ""))
  .filter((word) => word.length >= 4);

export function fingerprint(text) {
  return text.trim().toLowerCase().replace(/\s+/g, " ");
}

function slangHit(text) {
  const compact = fingerprint(text).replace(/[^a-z0-9]+/g, "");
  let hits = 0;
  for (const word of slang) {
    if (word.length >= 5) {
      if (compact.includes(word)) hits += 1;
    } else if (new RegExp(`(?:^|[^a-z0-9])${word}(?:$|[^a-z0-9])`).test(compact) || compact.includes(word)) {
      hits += 1;
    }
    if (hits >= 2) return true;
    if (word.length >= 5 && compact.includes(word) && (word === "diddy" || word === "skibidi" || word === "mewing" || word === "gyatt")) {
      return true;
    }
  }
  return hits >= 2 || (hits >= 1 && /sigma|ohio|blud|diddy|skibidi|rizz|gyatt/.test(compact));
}

const KEYS = ["qwertyuiop", "asdfghjkl", "zxcvbnm", "poiuytrewq", "lkjhgfdsa", "mnbvcxz", "1234567890", "0987654321"];
const MARK = /[\u0300-\u036f\u0483-\u0489\u1ab0-\u1aff\u1dc0-\u1dff\u20d0-\u20ff\ufe20-\ufe2f]/;
const INVIS = /[\u200b-\u200f\u202a-\u202e\u2060-\u206f\ufeff\u00ad]/;
const BOX = /[\u2190-\u21ff\u2500-\u257f\u2580-\u259f\u25a0-\u25ff\u2800-\u28ff\u3000-\u303f]/;
const ART = /[\\|/_=+\-*#@~^`\[\]{}<>\uFF00-\uFFEF]/g;

function letters(text) {
  return [...text].filter((ch) => /\p{L}/u.test(ch));
}

function mashed(text) {
  const compact = text.toLowerCase().replace(/[^a-z0-9]/g, "");
  if (compact.length >= 8) {
    const vowels = compact.replace(/[^aeiouy]/g, "").length;
    if (vowels / compact.length < 0.12) return true;
  }
  for (const row of KEYS) {
    for (let i = 0; i <= row.length - 5; i++) {
      if (compact.includes(row.slice(i, i + 5))) return true;
    }
  }
  const uniq = new Set(compact).size;
  if (compact.length >= 10 && uniq / compact.length < 0.36) return true;
  const words = text.toLowerCase().match(/[a-z]{3,}/g) ?? [];
  if (words.length >= 4 && new Set(words).size === 1) return true;
  return false;
}

function shouting(text) {
  const chars = letters(text);
  if (chars.length < 10) return false;
  const upper = chars.filter((ch) => ch === ch.toUpperCase() && ch !== ch.toLowerCase()).length;
  return upper / chars.length >= 0.72;
}

function asciiJunk(text) {
  const marks = (text.match(new RegExp(MARK, "g")) ?? []).length;
  if (marks >= 8 || (text.length >= 12 && marks / text.length > 0.25)) return true;
  if (INVIS.test(text) || BOX.test(text)) return true;
  if (/[\u{1F1E6}-\u{1F1FF}]{4,}/u.test(text)) return true;
  const emoji = text.match(/\p{Extended_Pictographic}/gu) ?? [];
  if (emoji.length >= 6) return true;
  const body = text.replace(/\s/g, "");
  if (body.length < 8) return false;
  const symbols = body.match(/[^\p{L}\p{N}]/gu) ?? [];
  const art = body.match(ART) ?? [];
  if (art.length >= 8 && art.length / body.length >= 0.28) return true;
  if (symbols.length / body.length >= 0.4) return true;
  const lines = text.split(/\n/).filter((line) => line.trim());
  if (lines.length >= 3 && lines.filter((line) => (line.match(ART) ?? []).length >= 2).length >= 3) return true;
  return false;
}

function gunk(name, body) {
  const n = name.trim();
  const b = body.trim();
  if (INVIS.test(n) || MARK.test(n)) return true;
  if (/(.)\1{5,}/.test(n) || /(.)\1{5,}/.test(b)) return true;
  if (shouting(b) || mashed(b) || asciiJunk(b)) return true;
  if (mashed(n) || shouting(n)) return true;
  const scripts = new Set();
  for (const ch of b) {
    if (/\p{Script=Latin}/u.test(ch)) scripts.add("latin");
    else if (/\p{Script=Cyrillic}/u.test(ch)) scripts.add("cyrl");
    else if (/\p{Script=Greek}/u.test(ch)) scripts.add("grek");
  }
  if (scripts.size >= 2 && b.length >= 8) return true;
  return false;
}

function hasLink(text) {
  return (
    /https?:\/\//i.test(text) ||
    /\bwww\./i.test(text) ||
    /\bt\.me\//i.test(text) ||
    /\bdiscord\.gg\//i.test(text) ||
    /\b(?:[a-z0-9-]+\.)+[a-z]{2,}\b/i.test(text)
  );
}

export function inspect(name, body, flags = {}) {
  const n = name.trim();
  const b = body.replaceAll("\uFFFC", "").trim();
  if (n.length < 2 || n.length > NAME_MAX) return "name";
  if (!/^[\p{L}\p{N} _.-]+$/u.test(n)) return "name";
  if (hasLink(n) || hasLink(b)) return "spam";
  if (b.length > BODY_MAX) return "length";
  if (!flags.allowEmpty && b.length < 2) return "length";
  if (!b) {
    if (matcher.hasMatch(n) || profanity.check(n) || slangHit(n)) return "blocked";
    return null;
  }
  if (
    /buy now|crypto pump|free followers|make money fast|viagra|loan approved|onlyfans|send nudes|kill yourself|\bkys\b|hang yourself|you should die|i hope you die|molest|\bpedo\b|\bloli\b|child porn/i.test(
      b,
    )
  )
    return "spam";
  if (gunk(n, b)) return "spam";
  const text = `${n} ${b}`;
  const compact = fingerprint(text).replace(/[^a-z0-9]+/g, "");
  const folded = compact.replace(/0/g, "o").replace(/1/g, "i").replace(/3/g, "e").replace(/4/g, "a").replace(/5/g, "s").replace(/qq/g, "gg");
  if (
    matcher.hasMatch(text) ||
    matcher.hasMatch(compact) ||
    matcher.hasMatch(folded) ||
    profanity.check(text) ||
    profanity.check(compact) ||
    profanity.check(folded) ||
    slangHit(text)
  ) {
    return "blocked";
  }
  return null;
}
