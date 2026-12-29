/* ---- Weights. Every number that shapes the order is here. ---- */

export const WEIGHTS = {
  /** How a typed word meets a word of the index. */
  word: {
    whole: 1,
    /** The last word, still being typed. */
    halfTyped: 0.95,
    /** An earlier word cut short: "inter brok". */
    cutShort: 0.86,
    /** In the middle of a word: "soft" in Microsoft. */
    inside: 0.5,
    /** Taken off for each typing slip. */
    slip: 0.2,
    /** Kept when the index word is a translation or an everyday word for the row's own. */
    sameMeaning: 0.85,
    /** A joining word or a legal form: under a half-typed word, so "banco sa" is Santander before "Bradesco Sa". */
    small: 0.94,
  },
  /** Where in the name the words sit, when they are not the whole of it. */
  shape: {
    /** All of it but its legal form or joining words: "apple" for Apple Inc. */
    withoutForm: 0.93,
    /** Every word of it is there but the end of the last. */
    begun: 0.84,
    start: 0.8,
    inside: 0.62,
    /** Kept when the words come in another order, or not side by side: "energy t" is Energy Transfer before TC Energy. */
    otherOrder: 0.94,
  },
  /** Fields: alone, and when they only complete what another field matched. */
  field: {
    code: { alone: 1, beside: 0.9 },
    otherCode: { alone: 0.88, beside: 0.9 },
    name: { alone: 1, beside: 0.95 },
    alias: { alone: 0.97, beside: 0.95 },
    /** A name our own vocabulary lends the row, under one that the index itself gives. */
    lent: { alone: 0.95, beside: 0.95 },
    /** What a fund is about, or the index it follows: its subject, not its name. */
    subject: { alone: 0.88, beside: 0.95 },
    adjective: { alone: 0.72, beside: 0.9 },
    place: { alone: 0.6, beside: 0.97 },
    venue: { alone: 0.4, beside: 0.85 },
  },
  /** Another name only counts in full; half of one says less than half of the row's own name. */
  partOfAlias: 0.83,
  /** A code only counts from its start; half of one says less than half of a name. */
  codeStart: 0.72,
  /** How steeply a weaker match costs. */
  sureness: 2.6,
  /** What the least wanted row keeps. */
  leastWanted: 0.16,
  /** The rank at which nobody wants a row any more. */
  lastRank: 9000,
  /** What a row is taken to rank when the index sends none: a company with several listings, one in its own market, any other. */
  guessedRank: { severalListings: 300, plainCode: 900, other: 1500 },
  reading: {
    /** Without the joining words and legal forms: a row that has them too is the surer one. */
    withoutForms: 0.75,
    /** Without the words that add nothing ("gold price today"). */
    withoutFiller: 0.75,
    /** Two typed words read as one ("sales force"). */
    joined: 0.97,
    /** The second word says what about it ("apple dividend"). */
    topic: 0.93,
    /** … and the kind has no such tab. */
    topicWithoutTab: 0.7,
    /** … or another row answers to both words by itself, which is this sure. */
    topicBesideAnswer: 0.55,
    answer: 0.6,
    /** A word named another kind ("gold etf", and the row is not a fund). */
    otherKind: 0.5,
    /** Nothing matched it all: the closest without some words. */
    closest: 0.6,
  },
  /** The other side of a pair, under the one whose page opens. */
  pairOther: 0.93,
  /** Slips for each letter typed, up to which a word inside a name is believed with nothing else to go by. */
  slipsInside: 1 / 7,
  /** A slip next to a row that matched well without one. */
  slipBesideGood: 0.3,
  goodMatch: 0.6,
  /** From here up a match is a whole name, or its first word in full. */
  wholeName: 0.8,
  /** Rows under this share of the best score are not worth showing; when every row is a slip, only the nearest are. */
  noise: 0.07,
  noiseAmongSlips: 0.5,
  /** The most a row opened lately gains, the newest first. */
  habit: 0.14,
} as const
