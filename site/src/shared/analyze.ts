import { stemmer } from 'stemmer';

// The single analysis module shared by the build script and the app (search-cards/AC-3).
// Type words are deliberately not stopwords (search-cards/AC-4).
export const STOPWORDS: ReadonlySet<string> = new Set((
  'a an the and or but nor of to in on at by for with from as into onto over under about than then so just also very too ' +
  'is are was were be been being am do does did doing has have had having can could would should will shall may might must ' +
  'i me my mine we us our you your yours he she it its they them their this that these those there here ' +
  'need needs needed want wants wanted looking look find finding help helps please get gets make makes some any ' +
  'what which who whom whose when where why how if not no yes all each every both'
).split(' '));

export type Term = { raw: string; stem: string };

const stripMarks = (t: string): string => (/^[\p{Script=Latin}\p{N}]+$/u.test(t) ? t.normalize('NFD').replace(/\p{M}/gu, '') : t);

/** Steps in order: NFKC; split camelCase and letter-digit boundaries; lowercase; split on non-letters/numbers, also
 *  emitting the joined form of a token that had `-`, `_`, `.` or `/`; remove Latin diacritics; drop tokens under 2
 *  characters (digits kept); drop stopwords. Queries pass `joined = false` so "code-review" and "code review" agree. Stemming is left to `stem` so the app can also match the raw form. */
export function terms(text: string, joined = true): Term[] {
  const spaced = text
    .normalize('NFKC')
    .replace(/(\p{Ll})(\p{Lu})/gu, '$1 $2')
    .replace(/(\p{Lu})(\p{Lu}\p{Ll})/gu, '$1 $2')
    .replace(/(\p{L})(\p{N})/gu, '$1 $2')
    .replace(/(\p{N})(\p{L})/gu, '$1 $2')
    .toLowerCase();
  const out: Term[] = [];
  for (const chunk of spaced.split(/[^\p{L}\p{N}\p{M}\-_./]+/u)) {
    if (!chunk) continue;
    const parts = chunk.split(/[-_./]+/u).filter(Boolean);
    const cands = parts.length > 1 && joined ? [...parts, parts.join('')] : parts;
    for (const c of cands) {
      const raw = stripMarks(c.replace(/[^\p{L}\p{N}\p{M}]/gu, ''));
      if (!raw || (raw.length < 2 && !/^\p{N}$/u.test(raw)) || STOPWORDS.has(raw)) continue;
      out.push({ raw, stem: stemmer(raw) });
    }
  }
  return out;
}

/** Stemmed tokens (the "analyze" export of the spec). */
export const analyze = (text: string): string[] => terms(text).map((t) => t.stem);

/** Index tokens: the normalised raw form and the stem of every token (search-cards/AC-7). */
export const indexTokens = (text: string): string[] => terms(text).flatMap((t) => (t.raw === t.stem ? [t.raw] : [t.raw, t.stem]));
