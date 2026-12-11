// How search words are matched, the same for the index and for what the reader types.
//  - Lowercase; "ё" counts as "е"; "кэш" as "кеш".
//  - Russian words lose their ending (a light stemmer), so "памяти" finds "память", "окна" finds "окно",
//    "кеширование" finds "кешируется". English words stay whole: prefix search already finds "subagents" for "subagent".
//  - Words a Russian reader types for things the lessons name in English ("субагент", "температура") also search
//    for the English word.

const REFLEXIVE = /(ся|сь)$/;
// longest first: the first ending that leaves a stem of 3+ letters is removed
const ENDINGS = [
  "ованием", "ованиями", "ования", "ованию", "ование", "овать", "ировать",
  "иями", "ями", "ами", "иях", "ией", "ого", "его", "ому", "ему", "ыми", "ими", "ешь", "ишь", "ете", "ите",
  "ают", "яют", "уют", "ует", "ает", "яет", "ать", "ять", "ить", "еть", "уть",
  "ия", "ие", "ий", "ию", "ей", "ой", "ый", "ая", "яя", "ое", "ее", "ые", "ом", "ем", "ам", "ям", "ах", "ях",
  "ов", "ев", "ую", "юю", "ут", "ют", "ит", "ет", "ат", "ят", "ть", "ал", "ил", "ыл", "ел", "ла", "ло", "ли",
  "а", "я", "о", "е", "ы", "и", "у", "ю", "ь", "й",
].sort((a, b) => b.length - a.length);

export function stemRu(word) {
  let w = word;
  if (w.length > 5 && REFLEXIVE.test(w)) w = w.slice(0, -2);
  for (const end of ENDINGS) {
    if (w.endsWith(end) && w.length - end.length >= 3) return w.slice(0, -end.length);
  }
  return w;
}

export function processTerm(term) {
  const t = term.toLowerCase().replace(/ё/g, "е").replace(/кэш/g, "кеш");
  return /^[а-я]+$/.test(t) ? stemRu(t) : t;
}

const SYNONYMS = [
  [/^с[уа]б-?агент/, ["subagent"]],
  [/^температур/, ["temperature"]],
  [/^кеширов|^закеширов/, ["кеш", "cache"]],
  [/^скилл|^навык/, ["skill"]],
  [/^хук/, ["hook"]],
  [/^плагин/, ["plugin"]],
  [/^промпт/, ["prompt"]],
];

// The reader's words → a MiniSearch query: every word must match (or one of its synonyms).
export function buildQuery(text, tokenize) {
  const words = tokenize(text.toLowerCase().replace(/ё/g, "е")).filter(Boolean);
  return {
    combineWith: "AND",
    queries: words.map((w) => {
      const extra = SYNONYMS.filter(([re]) => re.test(w)).flatMap(([, s]) => s);
      return extra.length ? { combineWith: "OR", queries: [w, ...extra] } : w;
    }),
  };
}
