export interface DecodedMorphology {
  rawCode: string;
  language: 'Hebrew' | 'Aramaic' | 'Greek';
  partOfSpeech: string;
  tense?: string;
  voice?: string;
  mood?: string;
  person?: string;
  gender?: string;
  number?: string;
  caseLabel?: string;
  stem?: string;
  state?: string;
  summary: string;
}

const GREEK_POS: Record<string, string> = {
  N: 'Noun',
  V: 'Verb',
  A: 'Adjective',
  R: 'Pronoun',
  P: 'Personal Pronoun',
  D: 'Demonstrative Pronoun',
  K: 'Correlative Pronoun',
  I: 'Interrogative Pronoun',
  X: 'Indefinite Pronoun',
  Q: 'Correlative / Interrogative',
  F: 'Reflexive Pronoun',
  S: 'Possessive Pronoun',
  C: 'Reciprocal Pronoun',
  T: 'Definite Article',
  ADV: 'Adverb',
  CONJ: 'Conjunction',
  COND: 'Conditional Particle',
  PRT: 'Particle',
  PREP: 'Preposition',
  INJ: 'Interjection',
  ARAM: 'Aramaic Transliterated Word',
  HEB: 'Hebrew Transliterated Word',
};

const GREEK_CASE: Record<string, string> = {
  N: 'Nominative',
  G: 'Genitive',
  D: 'Dative',
  A: 'Accusative',
  V: 'Vocative',
};

const GREEK_NUMBER: Record<string, string> = { S: 'Singular', P: 'Plural' };
const GREEK_GENDER: Record<string, string> = { M: 'Masculine', F: 'Feminine', N: 'Neuter' };

const GREEK_TENSE: Record<string, string> = {
  P: 'Present',
  I: 'Imperfect',
  F: 'Future',
  A: 'Aorist',
  '2A': 'Second Aorist',
  X: 'Perfect',
  Y: 'Pluperfect',
};

const GREEK_VOICE: Record<string, string> = {
  A: 'Active',
  M: 'Middle',
  P: 'Passive',
  E: 'Middle or Passive',
  D: 'Middle Deponent',
  O: 'Passive Deponent',
  N: 'Middle/Passive Deponent',
};

const GREEK_MOOD: Record<string, string> = {
  I: 'Indicative',
  S: 'Subjunctive',
  O: 'Optative',
  M: 'Imperative',
  N: 'Infinitive',
  P: 'Participle',
};

const HEBREW_POS: Record<string, string> = {
  N: 'Noun',
  V: 'Verb',
  A: 'Adjective',
  P: 'Pronoun',
  R: 'Preposition',
  C: 'Conjunction',
  T: 'Particle',
  D: 'Adverb',
  S: 'Suffix',
};

const HEBREW_STEM: Record<string, string> = {
  q: 'Qal (Simple Active)',
  N: 'Niphal (Simple Passive/Reflexive)',
  p: 'Piel (Intensive Active)',
  P: 'Pual (Intensive Passive)',
  h: 'Hiphil (Causative Active)',
  H: 'Hophal (Causative Passive)',
  t: 'Hithpael (Reflexive/Reciprocal)',
  o: 'Polel',
  O: 'Polal',
  r: 'Hithpolel',
  m: 'Poel',
  M: 'Poal',
  l: 'Pilpel',
  L: 'Polpal',
  f: 'Hithpalpel',
  D: 'Nithpael',
  j: 'Pealal',
  i: 'Pilel',
  u: 'Hotpaal',
  c: 'Tiphil',
  v: 'Hishtaphel',
  w: 'Nithpalel',
  k: 'Palel',
  K: 'Pulal',
  z: 'Hithpoel',
  // Aramaic stems
  A: 'Peal',
  B: 'Peil',
  C: 'Hithpeel',
  E: 'Pael',
  F: 'Ithpaal',
  G: 'Haphel',
  I: 'Hophal (Aramaic)',
  J: 'Shaphel',
  Q: 'Saphel',
};

const HEBREW_CONJUGATION: Record<string, string> = {
  p: 'Perfect (Qatal)',
  q: 'Sequential Perfect (Weqatal)',
  i: 'Imperfect (Yiqtol)',
  w: 'Sequential Imperfect (Wayyiqtol)',
  h: 'Cohortative',
  j: 'Jussive',
  v: 'Imperative',
  r: 'Active Participle',
  s: 'Passive Participle',
  a: 'Infinitive Absolute',
  c: 'Infinitive Construct',
};

const HEBREW_GENDER: Record<string, string> = { m: 'Masculine', f: 'Feminine', b: 'Both (Masculine/Feminine)', c: 'Common' };
const HEBREW_NUMBER: Record<string, string> = { s: 'Singular', p: 'Plural', d: 'Dual' };
const HEBREW_STATE: Record<string, string> = { a: 'Absolute', c: 'Construct', d: 'Determined (Aramaic)' };

export function decodeMorphology(code: string, lang: 'hbo' | 'arc' | 'grc'): DecodedMorphology {
  const clean = (code || '').trim();
  if (lang === 'grc') {
    const [head, tail] = clean.split('-');
    const pos = GREEK_POS[head] || head || 'Unknown';
    const result: DecodedMorphology = {
      rawCode: clean,
      language: 'Greek',
      partOfSpeech: pos,
      summary: pos,
    };
    if (!tail) return result;

    if (head === 'V') {
      // e.g. V-PAI-3S, V-2AAI-3P, V-PAP-NSM
      let idx = 0;
      let tKey = tail[0];
      if (tail.startsWith('2')) {
        tKey = tail.slice(0, 2);
        idx = 2;
      } else {
        idx = 1;
      }
      const vKey = tail[idx];
      const mKey = tail[idx + 1];
      const rest = tail.slice(idx + 2);
      result.tense = GREEK_TENSE[tKey] || tKey;
      result.voice = GREEK_VOICE[vKey] || vKey;
      result.mood = GREEK_MOOD[mKey] || mKey;

      if (mKey === 'P' && rest.length >= 3) {
        result.caseLabel = GREEK_CASE[rest[0]];
        result.number = GREEK_NUMBER[rest[1]];
        result.gender = GREEK_GENDER[rest[2]];
      } else if (rest.length >= 2) {
        if (/[123]/.test(rest[0])) {
          result.person = `${rest[0]}${rest[0] === '1' ? 'st' : rest[0] === '2' ? 'nd' : 'rd'} Person`;
          result.number = GREEK_NUMBER[rest[1]];
        }
      }
      result.summary = [
        result.partOfSpeech,
        result.tense,
        result.voice,
        result.mood,
        result.person,
        result.caseLabel,
        result.number,
        result.gender,
      ]
        .filter(Boolean)
        .join(' · ');
      return result;
    }

    // Nominal / Pronominal / Article: e.g., N-NSF, T-GSM, P-1DS
    let t = tail;
    if (/[123]/.test(t[0])) {
      result.person = `${t[0]}${t[0] === '1' ? 'st' : t[0] === '2' ? 'nd' : 'rd'} Person`;
      t = t.slice(1);
    }
    if (t[0] && GREEK_CASE[t[0]]) result.caseLabel = GREEK_CASE[t[0]];
    if (t[1] && GREEK_NUMBER[t[1]]) result.number = GREEK_NUMBER[t[1]];
    if (t[2] && GREEK_GENDER[t[2]]) result.gender = GREEK_GENDER[t[2]];

    result.summary = [
      result.partOfSpeech,
      result.person,
      result.caseLabel,
      result.number,
      result.gender,
    ]
      .filter(Boolean)
      .join(' · ');
    return result;
  }

  // Hebrew or Aramaic (STEPBible / ETCBC / OSHB format: e.g. HR/Ncfsa, HVqp3ms)
  const language: 'Hebrew' | 'Aramaic' = lang === 'arc' || clean.startsWith('A') ? 'Aramaic' : 'Hebrew';
  const segments = clean.split('/');
  const mainSeg = segments[segments.length - 1].replace(/^[HA]/, '');
  const posChar = mainSeg[0] || '';
  const pos = HEBREW_POS[posChar] || 'Particle / Prefix';
  const result: DecodedMorphology = {
    rawCode: clean,
    language,
    partOfSpeech: pos,
    summary: pos,
  };

  if (posChar === 'V' && mainSeg.length >= 3) {
    result.stem = HEBREW_STEM[mainSeg[1]] || mainSeg[1];
    const conj = HEBREW_CONJUGATION[mainSeg[2]];
    result.tense = conj;
    const rest = mainSeg.slice(3);
    if (rest[0] && /[123]/.test(rest[0])) {
      result.person = `${rest[0]}${rest[0] === '1' ? 'st' : rest[0] === '2' ? 'nd' : 'rd'} Person`;
      if (rest[1]) result.gender = HEBREW_GENDER[rest[1]];
      if (rest[2]) result.number = HEBREW_NUMBER[rest[2]];
    } else if (rest.length >= 2) {
      if (rest[0]) result.gender = HEBREW_GENDER[rest[0]];
      if (rest[1]) result.number = HEBREW_NUMBER[rest[1]];
      if (rest[2]) result.state = HEBREW_STATE[rest[2]];
    }
  } else if ((posChar === 'N' || posChar === 'A') && mainSeg.length >= 3) {
    // e.g. Ncfsa -> pos=N, type=c, gender=f, num=s, state=a
    const gIdx = mainSeg.length >= 4 ? 2 : 1;
    result.gender = HEBREW_GENDER[mainSeg[gIdx]];
    result.number = HEBREW_NUMBER[mainSeg[gIdx + 1]];
    result.state = HEBREW_STATE[mainSeg[gIdx + 2]];
  }

  result.summary = [
    segments.length > 1 ? 'Prefixed + ' + result.partOfSpeech : result.partOfSpeech,
    result.stem,
    result.tense,
    result.person,
    result.gender,
    result.number,
    result.state ? `${result.state} State` : undefined,
  ]
    .filter(Boolean)
    .join(' · ');

  return result;
}
