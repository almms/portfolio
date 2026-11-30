type Rule = { re: RegExp; cls: string };

const RUST: Rule[] = [
  { re: /\/\/[^\n]*/g, cls: "tok-cmt" },
  { re: /\/\*[\s\S]*?\*\//g, cls: "tok-cmt" },
  { re: /"(?:\\.|[^"\\])*"/g, cls: "tok-str" },
  { re: /\b(?:pub|fn|enum|struct|impl|let|mut|return|match|if|else|use|mod|const|true|false|Self|self|as|where|for|in|crate|type)\b/g, cls: "tok-kw" },
  { re: /\b(?:Some|None|Ok|Err|Option|Result|String|Vec|[A-Z][A-Za-z0-9]*)\b/g, cls: "tok-type" },
];

const BASH: Rule[] = [
  { re: /#[^\n]*/g, cls: "tok-cmt" },
  { re: /"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'/g, cls: "tok-str" },
  { re: /\b(?:npm|npx|cargo|run|if|then|fi|export|cd)\b/g, cls: "tok-kw" },
];

const TS: Rule[] = [
  { re: /\/\/[^\n]*/g, cls: "tok-cmt" },
  { re: /"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|`(?:\\.|[^`\\])*`/g, cls: "tok-str" },
  { re: /\b(?:async|function|return|await|const|let|export|import|from|type)\b/g, cls: "tok-kw" },
];

const JSON_RULES: Rule[] = [
  { re: /"(?:\\.|[^"\\])*"/g, cls: "tok-str" },
];

const LANGS: Record<string, Rule[]> = {
  rust: RUST,
  rs: RUST,
  bash: BASH,
  sh: BASH,
  shell: BASH,
  ts: TS,
  tsx: TS,
  js: TS,
  javascript: TS,
  typescript: TS,
  json: JSON_RULES,
};

export function highlight(lang: string, src: string): DocumentFragment {
  const rules = LANGS[lang.toLowerCase()] ?? [];
  const frag = document.createDocumentFragment();
  if (!rules.length) {
    frag.append(src);
    return frag;
  }
  let i = 0;
  while (i < src.length) {
    let best: { start: number; end: number; cls: string } | undefined;
    for (const rule of rules) {
      rule.re.lastIndex = i;
      const match = rule.re.exec(src);
      if (!match || match.index < i) continue;
      const end = match.index + match[0].length;
      if (!best || match.index < best.start || (match.index === best.start && end > best.end)) {
        best = { start: match.index, end, cls: rule.cls };
      }
    }
    if (!best) {
      frag.append(src.slice(i));
      break;
    }
    if (best.start > i) frag.append(src.slice(i, best.start));
    const span = document.createElement("span");
    span.className = best.cls;
    span.textContent = src.slice(best.start, best.end);
    frag.append(span);
    i = best.end;
  }
  return frag;
}
