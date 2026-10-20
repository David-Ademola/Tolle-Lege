/**
 * Names and abbreviations a citation may use, mapped to the Douay-Rheims
 * book names in the lookup table. Modern names map to their DR counterparts
 * (Isaiah -> Isaias, 1 Kings -> 3 Kings, Revelation -> Apocalypse, ...).
 * Matching is case-sensitive, so prose like "is 3:4" is not a citation.
 */
const SINGLE: [dr: string, names: string[]][] = [
  ['Genesis', ['Genesis', 'Gen', 'Gn', 'Ge']],
  ['Exodus', ['Exodus', 'Exod', 'Exo', 'Ex']],
  ['Leviticus', ['Leviticus', 'Lev', 'Lv']],
  ['Numbers', ['Numbers', 'Num', 'Nm', 'Nb']],
  ['Deuteronomy', ['Deuteronomy', 'Deut', 'Deu', 'Dt']],
  ['Josue', ['Joshua', 'Josue', 'Josh', 'Jos']],
  ['Judges', ['Judges', 'Judg', 'Jdg', 'Jgs']],
  ['Ruth', ['Ruth', 'Ru', 'Rt']],
  ['1 Esdras', ['Ezra', 'Ezr']],
  ['2 Esdras', ['Nehemiah', 'Nehemias', 'Neh']],
  ['Tobias', ['Tobit', 'Tobias', 'Tob', 'Tb']],
  ['Judith', ['Judith', 'Jdt', 'Jdth']],
  ['Esther', ['Esther', 'Esth', 'Est']],
  ['Job', ['Job', 'Jb']],
  ['Psalms', ['Psalms', 'Psalm', 'Psal', 'Psa', 'Pss', 'Ps']],
  ['Proverbs', ['Proverbs', 'Prov', 'Prv', 'Pr']],
  ['Ecclesiastes', ['Ecclesiastes', 'Eccles', 'Eccle', 'Eccl', 'Ecc', 'Qoheleth', 'Qoh', 'Qo']],
  ['Canticles', ['Song of Songs', 'Song of Solomon', 'Canticle of Canticles', 'Canticles', 'Cant', 'Song', 'Sg']],
  ['Wisdom', ['Wisdom', 'Wisd', 'Wis', 'Ws']],
  ['Ecclesiasticus', ['Sirach', 'Ecclesiasticus', 'Ecclus', 'Eccli', 'Sir']],
  ['Isaias', ['Isaiah', 'Isaias', 'Isa', 'Is']],
  ['Jeremias', ['Jeremiah', 'Jeremias', 'Jer', 'Jr']],
  ['Lamentations', ['Lamentations', 'Lam', 'La']],
  ['Baruch', ['Baruch', 'Bar']],
  ['Ezechiel', ['Ezekiel', 'Ezechiel', 'Ezech', 'Ezek', 'Eze', 'Ez']],
  ['Daniel', ['Daniel', 'Dan', 'Dn']],
  ['Osee', ['Hosea', 'Osee', 'Hos', 'Os']],
  ['Joel', ['Joel', 'Jl']],
  ['Amos', ['Amos', 'Am']],
  ['Abdias', ['Obadiah', 'Abdias', 'Obad', 'Abd', 'Ob']],
  ['Jonas', ['Jonah', 'Jonas', 'Jon']],
  ['Micheas', ['Micah', 'Micheas', 'Mich', 'Mic', 'Mi']],
  ['Nahum', ['Nahum', 'Nah', 'Na']],
  ['Habacuc', ['Habakkuk', 'Habacuc', 'Hab', 'Hb']],
  ['Sophonias', ['Zephaniah', 'Sophonias', 'Zeph', 'Soph', 'Zep']],
  ['Aggeus', ['Haggai', 'Aggeus', 'Aggaeus', 'Agg', 'Hag', 'Hg']],
  ['Zacharias', ['Zechariah', 'Zacharias', 'Zech', 'Zach', 'Zec']],
  ['Malachias', ['Malachi', 'Malachias', 'Mal']],
  ['Matthew', ['Matthew', 'Matt', 'Mat', 'Mt']],
  ['Mark', ['Mark', 'Mrk', 'Mk']],
  ['Luke', ['Luke', 'Luk', 'Lk']],
  ['John', ['John', 'Joh', 'Jhn', 'Jn']],
  ['Acts', ['Acts', 'Act']],
  ['Romans', ['Romans', 'Rom', 'Rm']],
  ['Galatians', ['Galatians', 'Gal']],
  ['Ephesians', ['Ephesians', 'Ephes', 'Eph']],
  ['Philippians', ['Philippians', 'Philip', 'Phil', 'Php']],
  ['Colossians', ['Colossians', 'Col']],
  ['Titus', ['Titus', 'Tit', 'Ti']],
  ['Philemon', ['Philemon', 'Philem', 'Phlm', 'Phm']],
  ['Hebrews', ['Hebrews', 'Heb']],
  ['James', ['James', 'Jas', 'Jam']],
  ['Jude', ['Jude']],
  ['Apocalypse', ['Revelation', 'Revelations', 'Apocalypse', 'Apoc', 'Rev', 'Apo', 'Rv']],
];

/** Books cited with a number in front ("1 Cor", "II Kings"), keyed by that number. */
const NUMBERED: [dr: Record<number, string>, names: string[]][] = [
  [{ 1: '1 Kings', 2: '2 Kings' }, ['Samuel', 'Sam', 'Sm']],
  [{ 1: '3 Kings', 2: '4 Kings', 3: '3 Kings', 4: '4 Kings' }, ['Kings', 'Kgs', 'Ki']],
  [{ 1: '1 Kings', 2: '2 Kings', 3: '3 Kings', 4: '4 Kings' }, ['Regum', 'Reg']],
  [{ 1: '1 Paralipomenon', 2: '2 Paralipomenon' }, ['Chronicles', 'Chron', 'Chr', 'Paralipomenon', 'Paral', 'Par']],
  [{ 1: '1 Esdras', 2: '2 Esdras' }, ['Esdras', 'Esd']],
  [{ 1: '1 Machabees', 2: '2 Machabees' }, ['Maccabees', 'Machabees', 'Macc', 'Mach', 'Mac', 'Mc']],
  [{ 1: '1 Corinthians', 2: '2 Corinthians' }, ['Corinthians', 'Cor', 'Co']],
  [{ 1: '1 Thessalonians', 2: '2 Thessalonians' }, ['Thessalonians', 'Thess', 'Thes', 'Th']],
  [{ 1: '1 Timothy', 2: '2 Timothy' }, ['Timothy', 'Tim', 'Tm']],
  [{ 1: '1 Peter', 2: '2 Peter' }, ['Peter', 'Pet', 'Pt']],
  [{ 1: '1 John', 2: '2 John', 3: '3 John' }, ['John', 'Jn', 'Jo', 'Joh']],
];

const singleNames = new Map(SINGLE.flatMap(([dr, names]) => names.map((n) => [n, dr] as const)));
const numberedNames = new Map(NUMBERED.flatMap(([dr, names]) => names.map((n) => [n, dr] as const)));

const PREFIXES: Record<string, number> = { I: 1, II: 2, III: 3, IV: 4, First: 1, Second: 2, Third: 3, Fourth: 4 };

/** The number a book prefix stands for: "1", "1st", "I", "First". */
function prefixNumber(prefix: string): number {
  return PREFIXES[prefix] ?? parseInt(prefix, 10);
}

/** The DR book a matched name refers to, or null (e.g. "3 Cor"). */
export function douayRheimsBook(name: string, prefix: string | undefined): string | null {
  const key = name.replace(/\s+/g, ' ');
  if (prefix === undefined) return singleNames.get(key) ?? null;
  return numberedNames.get(key)?.[prefixNumber(prefix)] ?? null;
}

/** A regex alternation of names, longest first so "Phil" doesn't stop "Philemon". */
function alternation(names: Iterable<string>): string {
  return [...names]
    .sort((a, b) => b.length - a.length)
    .map((n) => n.replace(/ /g, '\\s+'))
    .join('|');
}

/** Groups: 1 numbered-book prefix, 2 numbered-book name, 3 single-book name. */
export const BOOK_PATTERN = String.raw`(?:([1-4](?:st|nd|rd|th)?|IV|I{1,3}|First|Second|Third|Fourth)\s?(${alternation(
  numberedNames.keys(),
)})|(${alternation(singleNames.keys())}))`;
