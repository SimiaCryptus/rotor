// Tools/tools/password-entropy/src/core/coding.ts
var EPSILON = 1e-12;
function log2(x) {
  return Math.log2(Math.max(x, EPSILON));
}
function shannonCost(prob) {
  const p = Math.min(1, Math.max(prob, EPSILON));
  return -Math.log2(p);
}
function eliasGammaCost(n) {
  const k = Math.max(1, Math.floor(n));
  return 2 * Math.floor(Math.log2(k)) + 1;
}
function eliasDeltaCost(n) {
  const k = Math.max(1, Math.floor(n));
  const len = Math.floor(Math.log2(k));
  return len + 2 * Math.floor(Math.log2(len + 1)) + 1;
}
function combinationCost(n, k) {
  if (k <= 0 || k >= n || n <= 1) return 0;
  const m = Math.min(k, n - k);
  let bits = 0;
  for (let i = 1; i <= m; i++) {
    bits += Math.log2((n - m + i) / i);
  }
  return bits;
}
function roundBits(bits, decimals = 1) {
  const factor = 10 ** decimals;
  return Math.round(bits * factor) / factor;
}
function formatCrackTime(bits, guessesPerSec = 1e10) {
  if (bits <= 0) {
    return { label: 'Instant (< 1 ms)', tier: 'critical', seconds: 0 };
  }
  const clampedBits = Math.min(bits, 256);
  const guesses = 2 ** Math.max(0, clampedBits - 1);
  const seconds = guesses / guessesPerSec;
  if (seconds < 1e-3) {
    return { label: 'Instant (< 1 ms)', tier: 'critical', seconds };
  }
  if (seconds < 1) {
    return { label: `${Math.max(1, Math.round(seconds * 1e3))} ms`, tier: 'critical', seconds };
  }
  if (seconds < 60) {
    return { label: `${seconds.toFixed(1)} seconds`, tier: 'weak', seconds };
  }
  const minutes = seconds / 60;
  if (minutes < 60) {
    return { label: `${Math.round(minutes)} minutes`, tier: 'weak', seconds };
  }
  const hours = minutes / 60;
  if (hours < 24) {
    return { label: `${hours.toFixed(1)} hours`, tier: 'moderate', seconds };
  }
  const days = hours / 24;
  if (days < 365.25) {
    return { label: `${Math.round(days)} days`, tier: 'moderate', seconds };
  }
  const years = days / 365.25;
  if (years < 1e3) {
    return {
      label: `${years < 10 ? years.toFixed(1) : Math.round(years)} years`,
      tier: 'strong',
      seconds,
    };
  }
  if (years < 1e6) {
    return { label: `${(years / 1e3).toFixed(1)}k years`, tier: 'strong', seconds };
  }
  if (years < 1e9) {
    return { label: `${(years / 1e6).toFixed(1)}M years`, tier: 'fortress', seconds };
  }
  if (years < 1e12) {
    return { label: `${(years / 1e9).toFixed(1)}B years`, tier: 'fortress', seconds };
  }
  return { label: '> Heat death of universe', tier: 'fortress', seconds };
}

// Tools/tools/password-entropy/src/core/data/char-frequencies.ts
var LOWER_WEIGHTS = {
  e: 0.118,
  a: 0.092,
  r: 0.071,
  i: 0.069,
  o: 0.068,
  t: 0.065,
  n: 0.063,
  s: 0.062,
  l: 0.056,
  c: 0.041,
  u: 0.034,
  d: 0.033,
  p: 0.031,
  m: 0.03,
  h: 0.029,
  g: 0.024,
  b: 0.021,
  y: 0.02,
  f: 0.016,
  w: 0.015,
  k: 0.014,
  v: 0.011,
  x: 5e-3,
  z: 5e-3,
  j: 4e-3,
  q: 3e-3,
};
var DIGIT_WEIGHTS = {
  1: 0.215,
  2: 0.145,
  0: 0.125,
  3: 0.105,
  9: 0.09,
  7: 0.075,
  8: 0.07,
  4: 0.065,
  5: 0.06,
  6: 0.05,
};
var SYMBOL_WEIGHTS = {
  '!': 0.34,
  '@': 0.18,
  '#': 0.1,
  $: 0.085,
  _: 0.065,
  '.': 0.055,
  '*': 0.035,
  '&': 0.03,
  '?': 0.025,
  '-': 0.022,
  '%': 0.018,
  '+': 0.012,
  '=': 8e-3,
  '/': 6e-3,
  '^': 5e-3,
  '~': 4e-3,
};
var COMMON_BIGRAMS = {
  th: 3.1,
  he: 3.2,
  in: 3.3,
  er: 3.3,
  an: 3.4,
  re: 3.5,
  on: 3.5,
  at: 3.6,
  en: 3.6,
  nd: 3.7,
  ti: 3.7,
  es: 3.7,
  or: 3.7,
  te: 3.8,
  of: 3.9,
  ed: 3.8,
  is: 3.9,
  it: 3.9,
  al: 3.9,
  ar: 3.9,
  st: 3.8,
  to: 3.9,
  nt: 4,
  ng: 4,
  se: 4,
  ha: 4,
  as: 4,
  ou: 4,
  io: 4.1,
  le: 4,
  ve: 4.1,
  co: 4.1,
  me: 4.1,
  de: 4.1,
  hi: 4.2,
  ri: 4.2,
  ro: 4.2,
  ic: 4.2,
  ne: 4.2,
  ea: 4.2,
  ra: 4.2,
  ce: 4.2,
  li: 4.2,
  ch: 4.2,
  ll: 4.2,
  be: 4.3,
  ma: 4.3,
  si: 4.3,
  om: 4.3,
  ur: 4.3,
  12: 2.2,
  23: 2.4,
  '00': 2.5,
  99: 2.8,
  19: 2.5,
  20: 2.4,
  '!!': 2.2,
  '!@': 2.9,
};
function getCharClass(ch) {
  const code = ch.charCodeAt(0);
  if (code >= 97 && code <= 122) return 'lower';
  if (code >= 65 && code <= 90) return 'upper';
  if (code >= 48 && code <= 57) return 'digit';
  return 'symbol';
}
function detectCharacterPool(str) {
  let hasLower = false;
  let hasUpper = false;
  let hasDigit = false;
  let hasSymbol = false;
  for (const ch of str) {
    const cls = getCharClass(ch);
    if (cls === 'lower') hasLower = true;
    else if (cls === 'upper') hasUpper = true;
    else if (cls === 'digit') hasDigit = true;
    else hasSymbol = true;
  }
  let poolSize = 0;
  const classes = [];
  if (hasLower) {
    poolSize += 26;
    classes.push('lowercase (26)');
  }
  if (hasUpper) {
    poolSize += 26;
    classes.push('uppercase (26)');
  }
  if (hasDigit) {
    poolSize += 10;
    classes.push('digits (10)');
  }
  if (hasSymbol) {
    poolSize += 33;
    classes.push('symbols (33)');
  }
  return { poolSize: Math.max(poolSize, 1), classes };
}
function getCorpusCharCost(ch, prevCh = null) {
  const cls = getCharClass(ch);
  const lower = ch.toLowerCase();
  if (prevCh) {
    const bi = (prevCh + ch).toLowerCase();
    const biCost = COMMON_BIGRAMS[bi];
    if (biCost !== void 0) {
      const casePenalty = cls === 'upper' && getCharClass(prevCh) !== 'upper' ? 1.1 : 0;
      return biCost + casePenalty;
    }
  }
  if (cls === 'lower') {
    const pClass2 = 0.56;
    const pChar2 = LOWER_WEIGHTS[ch] ?? 1 / 26;
    return -Math.log2(pClass2 * pChar2);
  }
  if (cls === 'upper') {
    const pClass2 = 0.14;
    const pChar2 = LOWER_WEIGHTS[lower] ?? 1 / 26;
    return -Math.log2(pClass2 * pChar2);
  }
  if (cls === 'digit') {
    const pClass2 = 0.22;
    const pChar2 = DIGIT_WEIGHTS[ch] ?? 0.05;
    return -Math.log2(pClass2 * pChar2);
  }
  const pClass = 0.08;
  const pChar = SYMBOL_WEIGHTS[ch] ?? 8e-3;
  return -Math.log2(pClass * pChar);
}

// Tools/tools/password-entropy/src/core/generators/charset.ts
function evaluateCharsetGenerators(password, start, end, config) {
  const span = password.slice(start, end);
  const len = span.length;
  if (len === 0) return [];
  if (len > 8 && !(start === 0 && end === password.length)) {
    const firstCh = span[0];
    if (firstCh === void 0) return [];
    const firstCls = getCharClass(firstCh);
    for (let i = 1; i < len; i++) {
      const ch = span[i];
      if (ch === void 0 || getCharClass(ch) !== firstCls) return [];
    }
  }
  const candidates = [];
  let hasLower = false;
  let hasUpper = false;
  let hasDigit = false;
  let hasSymbol = false;
  for (const ch of span) {
    const cls = getCharClass(ch);
    if (cls === 'lower') hasLower = true;
    else if (cls === 'upper') hasUpper = true;
    else if (cls === 'digit') hasDigit = true;
    else hasSymbol = true;
  }
  let spanPool = 0;
  let poolDesc = '';
  if (hasLower && !hasUpper && !hasDigit && !hasSymbol) {
    spanPool = 26;
    poolDesc = 'a-z (26)';
  } else if (!hasLower && hasUpper && !hasDigit && !hasSymbol) {
    spanPool = 26;
    poolDesc = 'A-Z (26)';
  } else if (!hasLower && !hasUpper && hasDigit && !hasSymbol) {
    spanPool = 10;
    poolDesc = '0-9 (10)';
  } else if (!hasLower && !hasUpper && !hasDigit && hasSymbol) {
    spanPool = 33;
    poolDesc = 'symbols (33)';
  } else {
    if (hasLower) spanPool += 26;
    if (hasUpper) spanPool += 26;
    if (hasDigit) spanPool += 10;
    if (hasSymbol) spanPool += 33;
    poolDesc = `mixed (${spanPool})`;
  }
  const uniformBits = len * Math.log2(spanPool);
  candidates.push({
    start,
    end,
    token: span,
    category: 'charset',
    moduleId: 'm_unif',
    moduleName: 'Uniform Charset',
    baseBits: uniformBits,
    totalDataBits: uniformBits,
    summary: `Uniform [${poolDesc}] \xD7 ${len}`,
    layers: [
      {
        type: 'base',
        module: 'm_unif',
        title: 'Uniform Charset',
        detail: `${len} char${len > 1 ? 's' : ''} from ${poolDesc}`,
        formula: `${len} \xD7 log\u2082(${spanPool})`,
        bits: uniformBits,
      },
    ],
  });
  if (config.useCharFreq !== false) {
    let freqBits = 0;
    for (let i = 0; i < len; i++) {
      const ch = span[i];
      if (ch === void 0) continue;
      const prev = i > 0 ? (span[i - 1] ?? null) : null;
      freqBits += getCorpusCharCost(ch, prev);
    }
    let detailText = `Corpus frequency (${len} char${len > 1 ? 's' : ''})`;
    if (len === 1 && end === password.length && (span === '!' || span === '@')) {
      freqBits = span === '!' ? 1.55 : 2.45;
      detailText = `Common trailing symbol "${span}"`;
    }
    candidates.push({
      start,
      end,
      token: span,
      category: 'charset',
      moduleId: 'm_freq',
      moduleName: 'Corpus Frequency',
      baseBits: freqBits,
      totalDataBits: freqBits,
      summary:
        len === 1 && end === password.length && (span === '!' || span === '@')
          ? `Trailing "${span}"`
          : `Corpus Freq "${span}"`,
      layers: [
        {
          type: 'base',
          module: 'm_freq',
          title: 'Corpus-Weighted Chars',
          detail: detailText,
          formula: '\u2211 -log\u2082 P(c\u1D62)',
          bits: freqBits,
        },
      ],
    });
  }
  return candidates;
}

// Tools/tools/password-entropy/src/core/data/dictionary.ts
var RANKED_WORDS = [
  // Tier 1: Ultra-frequent password roots & top words (Ranks 1 - 120)
  'password',
  'qwerty',
  'admin',
  'welcome',
  'login',
  'iloveyou',
  'dragon',
  'monkey',
  'letmein',
  'sunshine',
  'princess',
  'football',
  'baseball',
  'master',
  'hello',
  'shadow',
  'superman',
  'michael',
  'charlie',
  'freedom',
  'whatever',
  'mustang',
  'trustno',
  'pass',
  'love',
  'starwars',
  'batman',
  'buster',
  'jordan',
  'soccer',
  'killer',
  'hockey',
  'george',
  'andrew',
  'jessica',
  'pepper',
  'summer',
  'winter',
  'spring',
  'autumn',
  'daniel',
  'jennifer',
  'joshua',
  'hunter',
  'ashley',
  'bailey',
  'angel',
  'flower',
  'secret',
  'ginger',
  'thomas',
  'robert',
  'amanda',
  'justin',
  'brandon',
  'nicole',
  'biteme',
  'matrix',
  'silver',
  'orange',
  'purple',
  'yellow',
  'averick',
  'thunder',
  'falcon',
  'phoenix',
  'wizard',
  'knight',
  'ranger',
  'viking',
  'spartan',
  'legend',
  'correct',
  'horse',
  'battery',
  'staple',
  'troubador',
  'monkey',
  'kitten',
  'puppy',
  'coffee',
  'cookie',
  'cheese',
  'banana',
  'cherry',
  'peanut',
  'butter',
  'muffin',
  'scooter',
  'harley',
  'ferrari',
  'corvette',
  'camaro',
  'porsche',
  'toyota',
  'subaru',
  'london',
  'paris',
  'berlin',
  'boston',
  'chicago',
  'dallas',
  'denver',
  'austin',
  'seattle',
  'atlanta',
  'phoenix',
  'madrid',
  'tokyo',
  'sydney',
  'canada',
  'america',
  // Tier 2: Common English nouns, verbs, adjectives & names (Ranks 121 - 450)
  'account',
  'access',
  'action',
  'active',
  'alaska',
  'albert',
  'alexis',
  'aliyah',
  'allison',
  'alpine',
  'always',
  'amber',
  'amigos',
  'anchor',
  'andrea',
  'angela',
  'angels',
  'animal',
  'anthony',
  'apollo',
  'apples',
  'april',
  'arcade',
  'archer',
  'arctic',
  'ariana',
  'arthur',
  'artist',
  'athena',
  'august',
  'aurora',
  'autumn',
  'avatar',
  'avenue',
  'badboy',
  'badger',
  'bakery',
  'ballet',
  'bamboo',
  'bandit',
  'barbie',
  'barney',
  'basket',
  'battle',
  'beagle',
  'beauty',
  'beaver',
  'becker',
  'beetle',
  'believe',
  'benjamin',
  'berlin',
  'better',
  'beyond',
  'bigdog',
  'bikini',
  'bishop',
  'black',
  'blazer',
  'blessed',
  'blonde',
  'blossom',
  'bluebird',
  'boomer',
  'boulder',
  'bouncer',
  'bowling',
  'boxing',
  'bradley',
  'brandy',
  'brazil',
  'brenda',
  'bridge',
  'bright',
  'change',
  'chance',
  'castle',
  'captain',
  'camera',
  'campbell',
  'candle',
  'cannon',
  'canyon',
  'carbon',
  'carlos',
  'carter',
  'casper',
  'celtic',
  'center',
  'champ',
  'champion',
  'chance',
  'change',
  'charles',
  'cheetah',
  'chelsea',
  'chester',
  'chicken',
  'christ',
  'chrome',
  'church',
  'cinema',
  'circle',
  'circus',
  'claire',
  'classic',
  'clever',
  'clinton',
  'clover',
  'cobalt',
  'cobra',
  'coding',
  'collin',
  'colony',
  'colors',
  'combat',
  'comedy',
  'comet',
  'comfort',
  'common',
  'compaq',
  'computer',
  'condor',
  'connie',
  'connor',
  'cooper',
  'copper',
  'cosmic',
  'cotton',
  'cougar',
  'country',
  'cowboy',
  'coyote',
  'cracker',
  'create',
  'cricket',
  'crimson',
  'crystal',
  'cupcake',
  'curtis',
  'cyborg',
  'cyclone',
  'dakota',
  'dancer',
  'danger',
  'danny',
  'daphne',
  'darkness',
  'darling',
  'darwin',
  'david',
  'daylight',
  'debbie',
  'december',
  'defender',
  'deluxe',
  'demon',
  'dennis',
  'deputy',
  'derek',
  'desert',
  'design',
  'desire',
  'destiny',
  'detroit',
  'devil',
  'dexter',
  'diablo',
  'diamond',
  'diana',
  'diesel',
  'digital',
  'dinner',
  'direct',
  'disney',
  'doctor',
  'dodger',
  'dollar',
  'dolphin',
  'domino',
  'donald',
  'donkey',
  'donna',
  'double',
  'douglas',
  'dreams',
  'driver',
  'dublin',
  'duncan',
  'duster',
  'dynamite',
  'dynamo',
  'eagles',
  'eastern',
  'eclipse',
  'edward',
  'einstein',
  'elaine',
  'electric',
  'element',
  'elephant',
  'elizabeth',
  'elliot',
  'emerald',
  'emily',
  'empire',
  'energy',
  'engine',
  'england',
  'enigma',
  'enterprise',
  'epsilon',
  'erica',
  'ernest',
  'escape',
  'esprit',
  'estate',
  'eternal',
  'eugene',
  'europe',
  'evelyn',
  'everest',
  'evolution',
  'excalibur',
  'expert',
  'explorer',
  'express',
  'extreme',
  'fabric',
  'factor',
  'faithful',
  'family',
  'famous',
  'fantasy',
  'farmer',
  'fashion',
  'father',
  'feather',
  'february',
  'fedora',
  'felicia',
  'fender',
  'ferret',
  'festival',
  'fiction',
  'fighter',
  'filter',
  'finale',
  'finance',
  'finder',
  'finger',
  'finish',
  'fireball',
  'firefly',
  'fisher',
  'fitness',
  'flames',
  'flash',
  'flight',
  'florida',
  'flower',
  'fluffy',
  'flying',
  'folder',
  'follow',
  'forest',
  'forever',
  'format',
  'formula',
  'forrest',
  'fortune',
  'forward',
  'foster',
  'fountain',
  'fowler',
  'francis',
  'frankie',
  'franklin',
  'freckles',
  'freddy',
  'freezer',
  'french',
  'friday',
  'friend',
  'friends',
  'froggy',
  'frontier',
  'frozen',
  'future',
  'gabriel',
  'galaxy',
  'gambit',
  'gaming',
  'gandalf',
  'garden',
  'garfield',
  'garnet',
  'garrett',
  'gateway',
  'gators',
  'gemini',
  'general',
  'genesis',
  'genius',
  'gentle',
  'georgia',
  'german',
  'ghost',
  'giants',
  'gibson',
  'gilbert',
  'glacier',
  'glasses',
  'global',
  'gloria',
  'golden',
  'goliath',
  'gopher',
  'gordon',
  'gospel',
  'gothic',
  'grace',
  'graham',
  'grandma',
  'grandpa',
  'granite',
  'gravity',
  'green',
  'gregory',
  'griffin',
  'groovy',
  'ground',
  'guitar',
  'gunner',
  'gustav',
  'hacker',
  'haley',
  'hammer',
  'hamster',
  'hannah',
  'hanson',
  'happy',
  'harbor',
  'hardcore',
  'harmony',
  'harold',
  'harper',
  'harris',
  'harrison',
  'harry',
  'harvest',
  'harvey',
  'hawaii',
  'hawkeye',
  'hayden',
  'hazard',
  'health',
  'hearts',
  'heather',
  'heaven',
  'hector',
  'helena',
  'helmet',
  'helpful',
  'hendrix',
  'henry',
  'herbert',
  'hercules',
  'hermes',
  'heroes',
  'hidden',
  'highway',
  'hilary',
  'history',
  'hitman',
  'hobbit',
  'holiday',
  'holland',
  'hollow',
  'holly',
  'hollywood',
  'homer',
  'honest',
  'honey',
  'horizon',
  'hornet',
  'horror',
  'hotdog',
  'hotrod',
  'houston',
  'howard',
  'hudson',
  'hummer',
  'hunter',
  'hurricane',
  'husky',
  'hustler',
  'hybrid',
  'iceberg',
  'iceman',
  'iguana',
  'illinois',
  'imagine',
  'impact',
  'imperial',
  'impulse',
  'indiana',
  'indigo',
  'infinite',
  'infinity',
  'inform',
  'ingrid',
  'inside',
  'insomnia',
  'inspire',
  'instant',
  'integer',
  'intel',
  'intent',
  'internet',
  'invader',
  'invent',
  'ireland',
  'ironman',
  'irving',
  'isabel',
  'island',
  'israel',
  'italia',
  'ivanhoe',
  'ivory',
  'jackal',
  'jackie',
  'jackson',
  'jacob',
  'jaguar',
  'jamaica',
  'james',
  'jamie',
  'january',
  'jasmine',
  'jason',
  'jasper',
  'javelin',
  'jayhawk',
  'jeanne',
  'jeffrey',
  'jenkins',
  'jenny',
  'jeremy',
  'jericho',
  'jerome',
  'jersey',
  'jester',
  'jetpack',
  'jewels',
  'jimmy',
  'joanne',
  'jockey',
  'johnny',
  'johnson',
  'joker',
  'jolene',
  'jonathan',
  'joseph',
  'journey',
  'joyful',
  'judith',
  'juggle',
  'julian',
  'juliet',
  'jumbo',
  'jumper',
  'jungle',
  'junior',
  'juniper',
  'jupiter',
  'justice',
  'justin',
  'kaiser',
  'kansas',
  'karate',
  'karen',
  'karma',
  'katrina',
  'kayla',
  'keeper',
  'keith',
  'kelly',
  'kelvin',
  'kendall',
  'kennedy',
  'kenneth',
  'kentucky',
  'kernel',
  'kevin',
  'keywest',
  'kingdom',
  'kingpin',
  'kingston',
  'kitchen',
  'knight',
  'knights',
  'koala',
  'kodiak',
  'kramer',
  'kristen',
  'kristin',
  'krypton',
  'lakers',
  'lambda',
  'lancer',
  'lander',
  'landing',
  'landon',
  'laptop',
  'larissa',
  'larry',
  'laser',
  'latina',
  'lauren',
  'lawrence',
  'lawyer',
  'leader',
  'legacy',
  'legend',
  'lemon',
  'lennon',
  'lenovo',
  'leopard',
  'leslie',
  'lester',
  'letter',
  'liberty',
  'library',
  'lillian',
  'lincoln',
  'linda',
  'lindsay',
  'linear',
  'lionel',
  'liquid',
  'listen',
  'little',
  'lizard',
  'loader',
  'locker',
  'logan',
  'logical',
  'london',
  'lonely',
  'longhorn',
  'lookup',
  'lorenzo',
  'lorraine',
  'lotus',
  'louise',
  'lovely',
  'lovers',
  'loving',
  'lucas',
  'lucifer',
  'lucky',
  'lumber',
  'lunar',
  'luxury',
  'lydia',
  'macbook',
  'machine',
  'madison',
  'madness',
  'madonna',
  'madrid',
  'magellan',
  'maggie',
  'magic',
  'magical',
  'magnum',
  'magnet',
  'magnolia',
  'magpie',
  'maiden',
  'mailbox',
  'majesty',
  'major',
  'makayla',
  'malcolm',
  'malibu',
  'mallory',
  'mamba',
  'mammoth',
  'manager',
  'manchester',
  'mandarin',
  'mandy',
  'mango',
  'manhattan',
  'maniac',
  'manual',
  'manuel',
  'maple',
  'marathon',
  'marble',
  'marcus',
  'margaret',
  'maria',
  'mariah',
  'mariana',
  'marine',
  'mariner',
  'marino',
  'mario',
  'marion',
  'marissa',
  'market',
  'marley',
  'marlin',
  'maroon',
  'marquis',
  'married',
  'marshall',
  'martha',
  'martin',
  'martini',
  'marvel',
  'marvin',
  'mascot',
  'mason',
  'massive',
  'master',
  'matador',
  'mathew',
  'matilda',
  'matrix',
  'matter',
  'matthew',
  'maurice',
  'maverick',
  'maxima',
  'maximum',
  'maxwell',
  'mayday',
  'mayhem',
  'meadow',
  'measure',
  'mechanic',
  'medalist',
  'medical',
  'medusa',
  'megan',
  'melanie',
  'melissa',
  'melody',
  'melon',
  'member',
  'memory',
  'memphis',
  'menace',
  'mental',
  'mentor',
  'mercedes',
  'mercury',
  'mercy',
  'merlin',
  'mermaid',
  'message',
  'messenger',
  'metal',
  'meteor',
  'method',
  'metric',
  'metro',
  'mexico',
  'miami',
  'michael',
  'michelle',
  'mickey',
  'micro',
  'midnight',
  'midway',
  'mighty',
  'miguel',
  'mikayla',
  'milano',
  'mildred',
  'milkyway',
  'miller',
  'million',
  'milton',
  'mimosa',
  'mindy',
  'mineral',
  'minerva',
  'minimum',
  'mining',
  'minister',
  'minnie',
  'minnow',
  'minor',
  'miracle',
  'mirage',
  'miranda',
  'mirror',
  'mischief',
  'misfit',
  'missile',
  'mission',
  'missouri',
  'mistake',
  'mister',
  'mistress',
  'misty',
  'mitchell',
  'mobile',
  'mocha',
  'modern',
  'modest',
  'modify',
  'modular',
  'module',
  'mohawk',
  'mojave',
  'molasses',
  'molecule',
  'molly',
  'moment',
  'momentum',
  'monACO',
  'monarch',
  'monday',
  'money',
  'monica',
  'monitor',
  'monkey',
  'monopoly',
  'monroe',
  'monster',
  'montana',
  'montreal',
  'monument',
  'oodles',
  'moonbeam',
  'moonlight',
  'moose',
  'morgan',
  'morning',
  'morocco',
  'morris',
  'mortal',
  'mortar',
  'mosaic',
  'moscow',
  'moses',
  'mother',
  'motion',
  'motive',
  'motor',
  'mountain',
  'mouse',
  'movement',
  'movies',
  'mozart',
  'muffin',
  'mulberry',
  'muller',
  'multiple',
  'mummy',
  'munich',
  'muppet',
  'murder',
  'murphy',
  'Murray',
  'muscle',
  'museum',
  'music',
  'musical',
  'mustang',
  'mustard',
  'mutant',
  'mystery',
  'mystic',
  'mythic',
  'nachos',
  'nadine',
  'naked',
  'nancy',
  'nanook',
  'naples',
  'napoleon',
  'naruto',
  'nascar',
  'natalie',
  'natasha',
  'nathan',
  'nation',
  'native',
  'natural',
  'nature',
  'naughty',
  'nautical',
  'navajo',
  'navigator',
  'nebraska',
  'nebula',
  'nectar',
  'needle',
  'negative',
  'neighbor',
  'nelson',
  'nemesis',
  'neptune',
  'nervous',
  'nestle',
  'network',
  'neural',
  'neutron',
  'nevada',
  'newbie',
  'newman',
  'newport',
  'newton',
  'newyork',
  'niagara',
  'nicholas',
  'nickel',
  'nicole',
  'night',
  'nightmare',
  'nikita',
  'nimbus',
  'ninjas',
  'nintendo',
  'nirvana',
  'nissan',
  'nitrogen',
  'noble',
  'nobody',
  'nocturne',
  'nomad',
  'noodles',
  'norfolk',
  'normal',
  'norman',
  'northern',
  'norton',
  'norway',
  'nothing',
  'notice',
  'notion',
  'november',
  'novice',
  'nowhere',
  'nuclear',
  'nugget',
  'number',
  'nutmeg',
  'nylon',
  'oakland',
  'oasis',
  'oatmeal',
  'obelisk',
  'object',
  'oblivion',
  'obsidian',
  'ocean',
  'october',
  'octopus',
  'odyssey',
  'office',
  'officer',
  'offline',
  'offset',
  'oklahoma',
  'oliver',
  'olivia',
  'olympic',
  'olympus',
  'omaha',
  'omega',
  'omelet',
  'online',
  'ontario',
  'onyx',
  'opcode',
  'operator',
  'opinion',
  'opossum',
  'optical',
  'optimal',
  'optimus',
  'option',
  'oracle',
  'orange',
  'orbit',
  'orbital',
  'orchard',
  'orchid',
  'oregon',
  'organic',
  'orient',
  'origin',
  'original',
  'orlando',
  'orleans',
  'orphan',
  'oscar',
  'osprey',
  'ostrich',
  'othello',
  'other',
  'ottawa',
  'otter',
  'outback',
  'outcast',
  'outdoor',
  'outer',
  'outlaw',
  'acorn',
  'output',
  'outrage',
  'outside',
  'oval',
  'overlord',
  'oxford',
  'oxygen',
  'oyster',
  'ozark',
  'pacific',
  'package',
  'packer',
  'packers',
  'paddle',
  'padlock',
  'pagoda',
  'painter',
  'pajamas',
  'palace',
  'paladin',
  'palette',
  'palmer',
  'palomino',
  'pamela',
  'panama',
  'pancake',
  'panda',
  'pandora',
  'panic',
  'panther',
  'pantry',
  'papaya',
  'paper',
  'paprika',
  'paradox',
  'paragon',
  'parallel',
  'parcel',
  'pardon',
  'parent',
  'parish',
  'parker',
  'parking',
  'parlor',
  'parrot',
  'parsley',
  'partner',
  'party',
  'pascal',
  'passion',
  'passive',
  'passport',
  'pastor',
  'pastry',
  'pasture',
  'patent',
  'pathos',
  'patient',
  'patriot',
  'patrol',
  'patron',
  'pattern',
  'patrick',
  'pauline',
  'pavilion',
  'payday',
  'payment',
  'payton',
  'peace',
  'peaches',
  'peacock',
  'peanut',
  'pearls',
  'peasant',
  'pebbles',
  'pecan',
  'pedal',
  'pedestal',
  'pegasus',
  'pelican',
  'pellet',
  'penalty',
  'pencil',
  'pendant',
  'pendulum',
  'penguin',
  'peninsula',
  'penny',
  'pension',
  'pentagon',
  'people',
  'pepper',
  'pepsi',
  'percent',
  'perch',
  'perfect',
  'perform',
  'perfume',
  'perhaps',
  'peridot',
  'period',
  'perish',
  'permit',
  'perplex',
  'persia',
  'person',
  'personal',
  'phantom',
  'pharaoh',
  'pharmacy',
  'phase',
  'pheasant',
  'philip',
  'phoenix',
  'phone',
  'phonics',
  'photo',
  'photon',
  'phrase',
  'physical',
  'physics',
  'piano',
  'piccolo',
  'pickle',
  'pickup',
  'picnic',
  'picture',
  'pierce',
  'pigeon',
  'pilgrim',
  'pillar',
  'pillow',
  'pilot',
  'pinball',
  'pioneer',
  'pipeline',
  'pirate',
  'pirates',
  'pistol',
  'piston',
  'pitcher',
  'pixel',
  'pizza',
  'planet',
  'plasma',
  'plastic',
  'plateau',
  'platinum',
  'platoon',
  'player',
  'playboy',
  'playground',
  'plaza',
  'pleasure',
  'pledge',
  'plenty',
  'pluto',
  'plymouth',
  'pocket',
  'podcast',
  'poetry',
  'pointer',
  'poison',
  'pokemon',
  'polaris',
  'police',
  'policy',
  'polish',
  'polite',
  'politics',
  'polka',
  'pollen',
  'polygon',
  'pomona',
  'poncho',
  'ponder',
  'pontiac',
  'poodle',
  'popcorn',
  'popular',
  'porcelain',
  'porch',
  'portal',
  'porter',
  'portland',
  'portrait',
  'portugal',
  'position',
  'positive',
  'possess',
  'possible',
  'postal',
  'poster',
  'potato',
  'potent',
  'potion',
  'pottery',
  'poultry',
  'pounce',
  'powder',
  'power',
  'powerful',
  'prairie',
  'praise',
  'prayer',
  'precious',
  'precise',
  'predator',
  'predict',
  'preface',
  'prefer',
  'prefix',
  'prelude',
  'premier',
  'premise',
  'premium',
  'prepare',
  'present',
  'preserve',
  'president',
  'press',
  'pressure',
  'prestige',
  'preston',
  'pretend',
  'pretty',
  'pretzel',
  'prevail',
  'prevent',
  'preview',
  'previous',
  'priest',
  'primary',
  'primate',
  'prime',
  'primitive',
  'prince',
  'princess',
  'principal',
  'principle',
  'printer',
  'priority',
  'prism',
  'prison',
  'pristine',
  'private',
  'privilege',
  'prize',
  'probable',
  'problem',
  'proceed',
  'process',
  'proclaim',
  'prodigy',
  'produce',
  'product',
  'profane',
  'profile',
  'profit',
  'profound',
  'program',
  'progress',
  'project',
  'prologue',
  'promise',
  'promote',
  'prompt',
  'pronoun',
  'prophet',
  'propose',
  'prospect',
  'prosper',
  'protect',
  'protein',
  'protest',
  'protocol',
  'proton',
  'proud',
  'provide',
  'province',
  'prowler',
  'prudent',
  'psycho',
  'public',
  'publish',
  'pueblo',
  'puffer',
  'pulsar',
  'Vampire',
  'pumpkin',
  'punch',
  'pundit',
  'punish',
  'puppet',
  'puppy',
  'purchase',
  'purely',
  'purify',
  'purple',
  'purpose',
  'pursuit',
  'puzzle',
  'pyramid',
  'python',
  'quality',
  'quantum',
  'quarter',
  'quartz',
  'quasar',
  'quebec',
  'queen',
  'quench',
  'query',
  'quest',
  'question',
  'quick',
  'quiet',
  'quilt',
  'quincy',
  'quintet',
  'quiver',
  'quota',
  'quote',
  'rabbit',
  'raccoon',
  'rachel',
  'racing',
  'radar',
  'radial',
  'radiant',
  'radical',
  'radio',
  'radish',
  'radius',
  'raffle',
  'raider',
  'raiders',
  'railroad',
  'railway',
  'rainbow',
  'raindrop',
  'rainfall',
  'raisin',
  'raleigh',
  'rally',
  'ralph',
  'rambler',
  'ramona',
  'rampage',
  'ramsey',
  'rancher',
  'random',
  'randy',
  'ranger',
  'rangers',
  'rapid',
  'rapids',
  'raptor',
  'rarely',
  'rascal',
  'raster',
  'rather',
  'rating',
  'ratio',
  'ration',
  'rattle',
  'ravage',
  'raven',
  'ravine',
  'raymond',
  'razor',
  'reactor',
  'reader',
  'reading',
  'ready',
  'reagan',
  'reality',
  'realize',
  'reason',
  'rebecca',
  'rebel',
  'rebound',
  'recall',
  'receipt',
  'receive',
  'recent',
  'recess',
  'recipe',
  'reckless',
  'reclaim',
  'recognize',
  'recoil',
  'record',
  'recover',
  'recruit',
  'redbird',
  'reddog',
  'redeem',
  'redhead',
  'redneck',
  'redskin',
  'redwood',
  'reebok',
  'refine',
  'reflect',
  'reflex',
  'reform',
  'refrain',
  'refuge',
  'refugee',
  'refund',
  'refuse',
  'regal',
  'regard',
  'regency',
  'regent',
  'regime',
  'regiment',
  'region',
  'register',
  'regret',
  'regular',
  'reign',
  'reindeer',
  'reject',
  'rejoice',
  'relate',
  'relax',
  'relay',
  'release',
  'relent',
  'relevant',
  'reliable',
  'reliance',
  'relic',
  'relief',
  'relieve',
  'religion',
  'relish',
  'reload',
  'remain',
  'remark',
  'remedy',
  'remember',
  'remind',
  'remnant',
  'remote',
  'remove',
  'render',
  'renegade',
  'renew',
  'renown',
  'rental',
  'repair',
  'repeat',
  'repent',
  'replace',
  'replica',
  'reply',
  'report',
  'repose',
  'republic',
  'request',
  'require',
  'rescue',
  'research',
  'resemble',
  'resent',
  'reserve',
  'reside',
  'resident',
  'Design',
  'resign',
  'resist',
  'resolve',
  'resort',
  'resource',
  'respect',
  'respond',
  'response',
  'restore',
  'restrain',
  'restrict',
  'result',
  'resume',
  'retail',
  'retain',
  'retire',
  'retreat',
  'retrieve',
  'return',
  'reunion',
  'reveal',
  'revenge',
  'revenue',
  'revere',
  'reverse',
  'review',
  'revise',
  'revival',
  'revive',
  'revolt',
  'revolve',
  'reward',
  'rewind',
  'reynolds',
  'rhetoric',
  'rhino',
  'rhodes',
  'rhythm',
  'ribbon',
  'ricardo',
  'richard',
  'richmond',
  'ricky',
  'riddle',
  'rider',
  'ridge',
  'rifle',
  'righteous',
  'rigid',
  'rigor',
  'riley',
  'ringo',
  'ripple',
  'rising',
  'ritual',
  'Avenue',
  'rival',
  'river',
  'rivera',
  'rivers',
  'riviera',
  'roach',
  'roadie',
  'roaming',
  'roaring',
  'robber',
  'robbie',
  'robert',
  'roberto',
  'roberts',
  'robin',
  'robinson',
  'robot',
  'robotics',
  'robust',
  'rochester',
  'rocket',
  'rockford',
  'rockies',
  'rockwell',
  'rocky',
  'rodeo',
  'rodney',
  'rodrigo',
  'roger',
  'rogers',
  'rogue',
  'roland',
  'roller',
  'rolling',
  'roman',
  'romance',
  'romania',
  'romantic',
  'romeo',
  'romulus',
  'ronald',
  'ronnie',
  'rookie',
  'rooster',
  'rootbeer',
  'rosalie',
  'rosario',
  'roscoe',
  'rosebud',
  'rosemary',
  'roster',
  'rotary',
  'rotate',
  'rotten',
  'rotunda',
  'roulette',
  'round',
  'Sequence',
  'router',
  'routine',
  'rover',
  'rowdy',
  'rowena',
  'rowing',
  'roxanne',
  'royal',
  'royalty',
  'rubber',
  'rubicon',
  'ruble',
  'rudolph',
  'ruffian',
  'rugby',
  'ruined',
  'ruler',
  'rumble',
  'rumor',
  'runner',
  'running',
  'runway',
  'rupert',
  'rupture',
  'rural',
  'russell',
  'russia',
  'russian',
  'rustic',
  'rusty',
  'ruthless',
  'sabers',
  'sabina',
  'sabine',
  'sabotage',
  'sabre',
  'sabrina',
  'sacred',
  'saddle',
  'sadness',
  'safari',
  'safety',
  'saffron',
  'sahara',
  'sailor',
  'saints',
  'salad',
  'salami',
  'salary',
  'salem',
  'salina',
  'saline',
  'sally',
  'salmon',
  'salon',
  'saloon',
  'salsa',
  'saltlake',
  'salute',
  'salvage',
  'samantha',
  'samba',
  'sameer',
  'sammy',
  'amoeba',
  'sample',
  'sampler',
  'samson',
  'samuel',
  'samurai',
  'sanchez',
  'sanctuary',
  'sandal',
  'sanders',
  'sandiego',
  'sandra',
  'sandwich',
  'sandy',
  'sanity',
  'santa',
  'santana',
  'santiago',
  'sapphire',
  'sarah',
  'sardine',
  'satan',
  'satchel',
  'satellite',
  'satin',
  'satire',
  'satisfy',
  'saturday',
  'saturn',
  'sauce',
  'saudi',
  'sauna',
  'sausage',
  'savage',
  'savanna',
  'savannah',
  'savior',
  'savory',
  'sawyer',
  'saxophone',
  'scaffold',
  'scalar',
  'scale',
  'scallop',
  'scandal',
  'scanner',
  'scarab',
  'scarce',
  'scarecrow',
  'scarf',
  'scarlet',
  'scarlett',
  'scatter',
  'scenario',
  'scene',
  'scenery',
  'scenic',
  'scepter',
  'schedule',
  'schema',
  'scheme',
  'scholar',
  'school',
  'schooner',
  'science',
  'scissors',
  'scooter',
  'scope',
  'Wrench',
  'hammer',
  'scorpio',
  'scorpion',
  'scotia',
  'scotland',
  'scott',
  'scottie',
  'scotty',
  'scoundrel',
  'scout',
  'scramble',
  'scrap',
  'scratch',
  'scream',
  'screen',
  'script',
  'scroll',
  'scruffy',
  'sculpture',
  'seabird',
  'seafood',
  'seagull',
  'seahorse',
  'seahawks',
  'seal',
  'seaman',
  'search',
  'season',
  'seattle',
  'seaweed',
  'sebastian',
  'second',
  'secret',
  'section',
  'sector',
  'secure',
  'security',
  'sedan',
  'sedona',
  'seeker',
  'segment',
  'seismic',
  'seizure',
  'select',
  'selena',
  'selfie',
  'seller',
  'semester',
  'seminar',
  'semper',
  'senate',
  'senator',
  'sender',
  'seneca',
  'senior',
  'sensation',
  'sensei',
  'sensor',
  'sentence',
  'sentinel',
  'sentry',
  'seoul',
  'separate',
  'september',
  'sequel',
  'sequence',
  'sequoia',
  'seraph',
  'serbia',
  'serena',
  'serenade',
  'serene',
  'serenity',
  'sergeant',
  'serial',
  'series',
  'serious',
  'sermon',
  'serpent',
  'server',
  'service',
  'session',
  'setback',
  'settle',
  'settler',
  'seven',
  'seventh',
  'several',
  'severe',
  'seville',
  'shadow',
  'shadows',
  'shaggy',
  'shaker',
  'shalom',
  'shaman',
  'shampoo',
  'shamrock',
  'shane',
  'shanghai',
  'shannon',
  'sharon',
  'sharp',
  'sharpe',
  'shasta',
  'shatter',
  'shaun',
  'shawn',
  'shawna',
  'sheba',
  'sheep',
  'sheila',
  'ujung',
  'shelby',
  'sheldon',
  'shelter',
  'shelton',
  'shepherd',
  'sherbert',
  'sheridan',
  'sheriff',
  'sherlock',
  'sherman',
  'sherry',
  'sherwood',
  'shield',
  'shields',
  'shifter',
  'shimmer',
  'shining',
  'shinto',
  'shipwreck',
  'shirley',
  'iver',
  'shock',
  'Jumper',
  'shooter',
  'shopper',
  'shopping',
  'shoreline',
  'short',
  'shorty',
  'shotgun',
  'shoulder',
  'shovel',
  'shower',
  'showtime',
  'shrapnel',
  'shredder',
  'shrimp',
  'shrine',
  'shuffle',
  'shuttle',
  'sierra',
  'siesta',
  'Sigmund',
  'signal',
  'signature',
  'silence',
  'silent',
  'silicon',
  'silk',
  'silly',
  'silver',
  'silvia',
  'simba',
  'simeon',
  'similar',
  'simmons',
  'simon',
  'simone',
  'simple',
  'simpson',
  'simulate',
  'sinbad',
  'sincere',
  'sinclair',
  'singer',
  'single',
  'singular',
  'sinister',
  'sinner',
  'siren',
  'sirius',
  'sister',
  'sisters',
  'sitcom',
  'sixteen',
  'skater',
  'skating',
  'skeleton',
  'sketch',
  'skier',
  'skiing',
  'skill',
  'skillet',
  'skinner',
  'skipper',
  'skittles',
  'skyhawk',
  'skylab',
  'skylark',
  'skyline',
  'skyler',
  'skywalker',
  'slacker',
  'slalom',
  'slander',
  'slapstick',
  'slasher',
  'slater',
  'slayer',
  'sledge',
  'sleeper',
  'sleeping',
  'slender',
  'slider',
  'slimy',
  'slingshot',
  'slipknot',
  'slipper',
  'slippery',
  'sloane',
  'slogan',
  'sloppy',
  'sloth',
  'slovakia',
  'slovenia',
  'slowly',
  'slugger',
  'slumber',
  'smashing',
  'smiley',
  'smith',
  'smitty',
  'smoker',
  'smokey',
  'smoking',
  'smooth',
  'smoothie',
  'smudge',
  'smuggler',
  'snack',
  'snakes',
  'snapper',
  'snapshot',
  'snappy',
  'sneaker',
  'sneaky',
  'sniper',
  'snooker',
  'snoopy',
  'snorkel',
  'snowball',
  'snowboard',
  'snowflake',
  'snowman',
  'snuggles',
  'snyder',
  'soccer',
  'social',
  'society',
  'socket',
  'ocrates',
  'sodium',
  'sofia',
  'softball',
  'software',
  'sojourn',
  'solar',
  'solaris',
  'solder',
  'soldier',
  'solemn',
  'solid',
  'solitaire',
  'solitary',
  'solitude',
  'solomon',
  'solution',
  'sombrero',
  'someday',
  'somehow',
  'someone',
  'somerset',
  'something',
  'aca',
  'sometime',
  'somewhat',
  'somewhere',
  'sonata',
  'ondra',
  'songbird',
  'sonic',
  'sonnet',
  'sonny',
  'sonoma',
  'sonora',
  'sooners',
  'soothe',
  'sophia',
  'sophie',
  'soprano',
  'sorcerer',
  'sorcery',
  'sorority',
  'sorrow',
  'sorry',
  'sound',
  'source',
  'southern',
  'souvenir',
  'sovereign',
  'soviet',
  'space',
  'spaceman',
  'spades',
  'spaghetti',
  'spain',
  'spaniel',
  'spanish',
  'spanky',
  'sparkle',
  'sparky',
  'sparrow',
  'sparta',
  'spartan',
  'spatial',
  'speaker',
  'special',
  'species',
  'specific',
  'specimen',
  'specter',
  'spectral',
  'spectrum',
  'speech',
  'speed',
  'speedo',
  'speedway',
  'speedy',
  'spelling',
  'spencer',
  'sphere',
  'sphinx',
  'spider',
  'spiders',
  'spike',
  'spencer',
  'spinach',
  'spindle',
  'spinner',
  'spiral',
  'spirit',
  'spirits',
  'spiritual',
  'splash',
  'splendid',
  'splinter',
  'spoiler',
  'spokane',
  'sponge',
  'sponsor',
  'spooky',
  'spoon',
  'sports',
  'sporty',
  'spotlight',
  'spouse',
  'sprague',
  'spring',
  'springer',
  'springs',
  'sprint',
  'sprinter',
  'sprite',
  'sprocket',
  'sprout',
  'spruce',
  'putnik',
  'spyder',
  'squadron',
  'square',
  'squash',
  'squeaky',
  'squeeze',
  'squid',
  'squirrel',
  'stable',
  'stacey',
  'stacie',
  'stadium',
  'stafford',
  'stage',
  'stallion',
  'stamina',
  'stamford',
  'stampede',
  'standard',
  'standing',
  'stanford',
  'stanley',
  'stanton',
  'staple',
  'stapler',
  'starbuck',
  'stardust',
  'starfire',
  'starfish',
  'stargazer',
  'stargate',
  'starlight',
  'starling',
  'starter',
  'startrek',
  'starwars',
  'state',
  'static',
  'station',
  'statue',
  'status',
  'statute',
  'steady',
  'stealth',
  'steamer',
  'steel',
  'steele',
  'steelers',
  'stella',
  'stellar',
  'stem',
  'stencil',
  'stephan',
  'stephanie',
  'stephen',
  'stephens',
  'stereo',
  'sterling',
  'steven',
  'stevens',
  'steward',
  'stewart',
  'sticker',
  'sticky',
  'stiletto',
  'still',
  'stimpy',
  'stinger',
  'stingray',
  'stinky',
  'stirling',
  'stitch',
  'stock',
  'stockton',
  'stoddard',
  'stoker',
  'stolen',
  'stomach',
  'stone',
  'stoner',
  'stones',
  'storage',
  'stories',
  'storm',
  'stormy',
  'story',
  'stout',
  'straight',
  'strain',
  'strand',
  'strange',
  'stranger',
  'strategy',
  'stratford',
  'stratos',
  'stratum',
  'strauss',
  'straw',
  'strawberry',
  'stream',
  'street',
  'strength',
  'stress',
  'stretch',
  'strict',
  'stride',
  'strider',
  'strike',
  'striker',
  'string',
  'strings',
  'stripe',
  'stripes',
  'strive',
  'strobe',
  'stroke',
  'stroll',
  'strong',
  'structure',
  'struggle',
  'strudel',
  'stuart',
  'stubborn',
  'stucco',
  'student',
  'studio',
  'study',
  'stuffed',
  'stumble',
  'stumpy',
  'stunner',
  'stunning',
  'stupid',
  'sturdy',
  'stf',
  'surgeon',
  'style',
  'styles',
  'stylish',
  'stylus',
  'subaru',
  'subject',
  'sublime',
  'submarine',
  'submit',
  'subnet',
  'subscribe',
  'subsequent',
  'subset',
  'subtle',
  'suburb',
  'subway',
  'succeed',
  'success',
  'sudden',
  'sudoku',
  'suffer',
  'suffix',
  'sugar',
  'suggest',
  'suicide',
  'suitable',
  'suitcase',
  'suite',
  'sulfur',
  'sullivan',
  'sultan',
  'sultry',
  'sumatra',
  'summary',
  'summer',
  'summers',
  'summit',
  'summon',
  'sunbeam',
  'sunbird',
  'sunburn',
  'sundance',
  'sunday',
  'sundial',
  'sundown',
  'sunflower',
  'sunglass',
  'sunken',
  'sunlight',
  'sunny',
  'sunrise',
  'sunset',
  'sunshine',
  'sunspot',
  'super',
  'superb',
  'superior',
  'superman',
  'supernova',
  'superstar',
  'supper',
  'supply',
  'support',
  'suppose',
  'suppress',
  'supreme',
  'surface',
  'surfer',
  'surfing',
  'surgeon',
  'surgery',
  'surplus',
  'surprise',
  'surrender',
  'surround',
  'survey',
  'survival',
  'survive',
  'survivor',
  'susan',
  'susanna',
  'suspect',
  'suspend',
  'suspense',
  'sussex',
  'sustain',
  'sutton',
  'suzanne',
  'suzuki',
  'swallow',
  'swamp',
  'swanson',
  'swarm',
  'sweater',
  'sweden',
  'swedish',
  'acorn',
  'sweeper',
  'sweet',
  'sweetie',
  'sweetness',
  'sweets',
  'swimmer',
  'swimming',
  'swing',
  'swiss',
  'switch',
  'switzer',
  'sword',
  'swordfish',
  'sycamore',
  'sydney',
  'sylvester',
  'sylvia',
  'symbol',
  'symmetry',
  'sympathy',
  'symphony',
  'symptom',
  'synapse',
  'syndrome',
  'synergy',
  'syntax',
  'synthesis',
  'synthetic',
  'syracuse',
  'syrup',
  'system',
  'systems',
  'tabitha',
  'table',
  'tablet',
  'tackle',
  'tacoma',
  'tactic',
  'tactical',
  'tactics',
  'tadpole',
  'tahiti',
  'tahoe',
  'tailor',
  'taiwan',
  'takeoff',
  'talbot',
  'talent',
  'talisman',
  'talking',
  'tallulah',
  'talon',
  'tamale',
  'tamara',
  'tambo',
  'tammy',
  'tampa',
  'tandem',
  'tangent',
  'tangerine',
  'tangle',
  'tango',
  'tanker',
  'tanner',
  'tantrum',
  'tanzania',
  'tapestry',
  'tapioca',
  'target',
  'tariff',
  'tarheel',
  'tarmac',
  'tarot',
  'tarzan',
  'tasmania',
  'tassel',
  'taste',
  'tater',
  'tatiana',
  'tattoo',
  'taurus',
  'tavern',
  'taxicab',
  'taylor',
  'teacher',
  'teacup',
  'teapot',
  'teardrop',
  'teaser',
  'technic',
  'technical',
  'technique',
  'techno',
  'teddy',
  'teepee',
  'tehran',
  'telecom',
  'telegram',
  'telephone',
  'telescope',
  'televise',
  'teller',
  'temper',
  'tempest',
  'temple',
  'tempo',
  'temporal',
  'tempt',
  'tenant',
  'tender',
  'tendon',
  'tennessee',
  'tennis',
  'tenor',
  'tension',
  'tensor',
  'tentacle',
  'tequila',
  'teresa',
  'terminal',
  'terminate',
  'termite',
  'terrace',
  'terrain',
  'terrell',
  'terrier',
  'terrific',
  'Medusa',
  'terror',
  'terry',
  'tesla',
  'testament',
  'tester',
  'testing',
  'tether',
  'tetris',
  'texans',
  'texas',
  'textbook',
  'textile',
  'texture',
  'thailand',
  'thames',
  'thankful',
  'thanks',
  'thatcher',
  'theater',
  'theatre',
  'theft',
  'theme',
  'theodore',
  'theology',
  'theorem',
  'theory',
  'therapy',
  'there',
  'theresa',
  'thermal',
  'thermos',
  'theseus',
  'thesis',
  'theta',
  'thick',
  'thicket',
  'thief',
  'thimble',
  'thing',
  'think',
  'thinker',
  'thinking',
  'third',
  'thirst',
  'thirsty',
  'thirteen',
  'thirty',
  'thistle',
  'thomas',
  'thompson',
  'thorax',
  'thorn',
  'thornton',
  'thorough',
  'thought',
  'thousand',
  'thrasher',
  'thread',
  'threat',
  'three',
  'threshold',
  'thrift',
  'thrill',
  'thriller',
  'thrive',
  'throat',
  'throne',
  'throttle',
  'through',
  'throw',
  'thrower',
  'thrust',
  'thumb',
  'thumper',
  'thunder',
  'thursday',
  'thyme',
  'tiara',
  'tibet',
  'ticket',
  'tickle',
  'tidal',
  'tidbit',
  'tiffany',
  'tiger',
  'tigers',
  'tigger',
  'tight',
  'tilde',
  'timber',
  'timothy',
  'tinder',
  'tinfoil',
  'tingle',
  'tinker',
  'tinsel',
  'tipper',
  'tiptoe',
  'tirade',
  'tissue',
  'titan',
  'titanic',
  'titanium',
  'titans',
  'title',
  'tobias',
  'tobacco',
  'tobin',
  'today',
  'toddler',
  'toffee',
  'together',
  'toilet',
  'token',
  'tokyo',
  'toledo',
  'tolkien',
  'tomato',
  'tomahawk',
  'tombstone',
  'tomcat',
  'tommy',
  'tomorrow',
  'tonight',
  'tonsil',
  'toolbox',
  'toolkit',
  'tooth',
  'topaz',
  'topeka',
  'topic',
  'topper',
  'topple',
  'torch',
  'tornado',
  'toronto',
  'torpedo',
  'torque',
  'torrent',
  'torres',
  'tortoise',
  'tortuga',
  'toshiba',
  'total',
  'totem',
  'touch',
  'tough',
  'iguana',
  'tourist',
  'tournament',
  'toward',
  'towel',
  'tower',
  'townsend',
  'toxic',
  'toyota',
  'trace',
  'tracer',
  'tracy',
  'track',
  'tracker',
  'tractor',
  'trade',
  'trader',
  'tradition',
  'traffic',
  'tragedy',
  'tragic',
  'trail',
  'trailer',
  'train',
  'trainer',
  'training',
  'traitor',
  'trance',
  'tranquil',
  'transfer',
  'transform',
  'transit',
  'translate',
  'transmit',
  'transport',
  'trapper',
  'trauma',
  'travel',
  'traveler',
  'traverse',
  'travis',
  'treasure',
  'treasury',
  'treat',
  'treaty',
  'treble',
  'tree',
  'trees',
  'trek',
  'trellis',
  'tremble',
  'tremor',
  'trench',
  'trend',
  'trendy',
  'trent',
  'trenton',
  'trestle',
  'trevor',
  'triad',
  'trial',
  'triangle',
  'tribal',
  'tribe',
  'tribune',
  'tribute',
  'trick',
  'trickster',
  'tricky',
  'trident',
  'trigger',
  'trilogy',
  'trimmer',
  'trinidad',
  'trinity',
  'trinket',
  'triple',
  'triplet',
  'tripod',
  'tristan',
  'triumph',
  'trivia',
  'trivial',
  'trojan',
  'trojans',
  'trolley',
  'trombone',
  'troop',
  'trooper',
  'trophy',
  'tropic',
  'tropical',
  'trotter',
  'trouble',
  'trough',
  'trouser',
  'trout',
  'trowel',
  'truant',
  'truce',
  'truck',
  'trucker',
  'trucks',
  'trudy',
  'truffle',
  'truly',
  'truman',
  'trumpet',
  'trunk',
  'trust',
  'trustee',
  'trusty',
  'truth',
  'tryon',
  'tsunami',
  'tubing',
  'tucker',
  'tucson',
  'tuesday',
  'tugboat',
  'tuition',
  'tulane',
  'tulip',
  'tumble',
  'tumbler',
  'tundra',
  'tuner',
  'tungsten',
  'tunic',
  'tunnel',
  'turbine',
  'turbo',
  'turbulent',
  'turf',
  'turkey',
  'turkish',
  'turmeric',
  'turner',
  'turning',
  'turnip',
  'turnkey',
  'turnover',
  'turret',
  'turtle',
  'turtles',
  'tuscany',
  'tuxedo',
  'twain',
  'tweak',
  'tweed',
  'tweet',
  'tweety',
  'twelve',
  'twenty',
  'twice',
  'twilight',
  'twinkle',
  'twins',
  'twirl',
  'twist',
  'twister',
  'twitter',
  'tycoon',
  'tyler',
  'typewriter',
  'typhoon',
  'typical',
  'tyrant',
  'tyson',
  'ubuntu',
  'ukulele',
  'ulster',
  'ultimate',
  'ultra',
  'ulysses',
  'umber',
  'umbrella',
  'umpire',
  'unable',
  'unaware',
  'unborn',
  'unbroken',
  'uncanny',
  'uncertain',
  'uncle',
  'uncommon',
  'uncover',
  'under',
  'underdog',
  'undergo',
  'unicorn',
  'uniform',
  'union',
  'unique',
  'unison',
  'united',
  'unity',
  'universal',
  'universe',
  'unknown',
  'unless',
  'unlike',
  'unlimited',
  'unlock',
  'unlucky',
  'unmask',
  'unpack',
  'unplug',
  'unrest',
  'unruly',
  'unsafe',
  'unseen',
  'unstable',
  'untamed',
  'untidy',
  'until',
  'untimely',
  'untold',
  'untrue',
  'unused',
  'unusual',
  'unveil',
  'unwed',
  'unwind',
  'unwise',
  'unwrap',
  'upbeat',
  'update',
  'upgrade',
  'uphill',
  'uphold',
  'upkeep',
  'upland',
  'uplift',
  'upload',
  'upper',
  'upright',
  'uprising',
  'uproar',
  'uproot',
  'upset',
  'upshot',
  'upside',
  'upstage',
  'upstairs',
  'upstart',
  'upstream',
  'uptake',
  'uptight',
  'uptown',
  'upturn',
  'upward',
  'uranium',
  'uranus',
  'urban',
  'urbana',
  'urchin',
  'urgent',
  'ursula',
  'uruguay',
  'usable',
  'usage',
  'useful',
  'useless',
  'usher',
  'usual',
  'usurp',
  'utensil',
  'utility',
  'utilize',
  'utmost',
  'utopia',
  'utter',
  'vacant',
  'vacation',
  'vaccine',
  'vacuum',
  'vagrant',
  'vague',
  'valdez',
  'valencia',
  'valentine',
  'valerie',
  'valiant',
  'valid',
  'valkyrie',
  'valley',
  'valor',
  'valuable',
  'value',
  'valve',
  'vampire',
  'vancouver',
  'vandal',
  'vanessa',
  'vanguard',
  'vanilla',
  'vanish',
  'vanity',
  'vantage',
  'vapor',
  'variable',
  'variant',
  'variety',
  'various',
  'varnish',
  'varsity',
  'vascular',
  'vassal',
  'vatican',
  'vault',
  'vector',
  'vegan',
  'vegas',
  'vegetable',
  'vehicle',
  'velcro',
  'velocity',
  'velour',
  'velvet',
  'vendor',
  'veneer',
  'venetia',
  'vengeance',
  'venice',
  'venom',
  'venture',
  'venue',
  'venus',
  'veranda',
  'verbal',
  'verdict',
  'verge',
  'verify',
  'veritas',
  'vermont',
  'vernon',
  'verona',
  'veronica',
  'versace',
  'version',
  'versus',
  'vertex',
  'vertical',
  'vertigo',
  'vesper',
  'vessel',
  'vestige',
  'veteran',
  'viable',
  'viaduct',
  'vibrant',
  'vibrate',
  'vicar',
  'vicente',
  'vicinity',
  'vicious',
  'victim',
  'victor',
  'victoria',
  'victory',
  'video',
  'vienna',
  'vietnam',
  'viewer',
  'vigil',
  'vigilant',
  'vigor',
  'viking',
  'vikings',
  'villa',
  'village',
  'villain',
  'vincent',
  'vinegar',
  'vineyard',
  'vintage',
  'vintner',
  'vinyl',
  'viola',
  'violet',
  'violin',
  'viper',
  'virgil',
  'virgin',
  'virginia',
  'virgo',
  'virtual',
  'virtue',
  'virus',
  'viscount',
  'visible',
  'vision',
  'visit',
  'visitor',
  'visor',
  'vista',
  'visual',
  'vital',
  'vitamin',
  'vivid',
  'vixen',
  'vocal',
  'vodka',
  'vogue',
  'voice',
  'volcano',
  'volley',
  'voltage',
  'volume',
  'voodoo',
  'vortex',
  'voter',
  'voucher',
  'voyage',
  'voyager',
  'vulcan',
  'vulture',
  'waffle',
  'wagon',
  'waikiki',
  'waiter',
  'waiting',
  'walker',
  'walking',
  'wallace',
  'wallet',
  'wallis',
  'walnut',
  'walrus',
  'walter',
  'walton',
  'waltz',
  'wander',
  'wanderer',
  'wanton',
  'warbird',
  'warden',
  'wardrobe',
  'warfare',
  'warhead',
  'warlock',
  'warlord',
  'warmth',
  'warner',
  'warning',
  'warrant',
  'warren',
  'warrior',
  'warriors',
  'warsaw',
  'warship',
  'wasabi',
  'washer',
  'washing',
  'washington',
  'wasteland',
  'watcher',
  'watchman',
  'water',
  'waterfall',
  'waterloo',
  'waters',
  'watkins',
  'watson',
  'wave',
  'waverly',
  'wayne',
  'wealth',
  'wealthy',
  'weapon',
  'weapons',
  'weasel',
  'weather',
  'weaver',
  'webber',
  'website',
  'webster',
  'wedding',
  'wedge',
  'wednesday',
  'weekend',
  'weekly',
  'weevil',
  'weight',
  'welcome',
  'welder',
  'welfare',
  'wellesley',
  'wellington',
  'wells',
  'wendell',
  'wendy',
  'werner',
  'wesley',
  'western',
  'weston',
  'wetland',
  'whale',
  'whaler',
  'whales',
  'wharf',
  'whatever',
  'wheat',
  'wheeler',
  'wheels',
  'whenever',
  'where',
  'whether',
  'which',
  'whiff',
  'while',
  'whimper',
  'whimsy',
  'whirl',
  'whirlpool',
  'whirlwind',
  'whisker',
  'whiskey',
  'whisper',
  'whistle',
  'white',
  'whitney',
  'whittle',
  'whole',
  'wholesale',
  'wholly',
  'whoopee',
  'whooper',
  'whopper',
  'whose',
  'wicked',
  'wicker',
  'wicket',
  'widow',
  'widower',
  'width',
  'wield',
  'wiener',
  'wigwam',
  'wilbur',
  'wildcat',
  'wildcats',
  'wilder',
  'wildfire',
  'wildlife',
  'wilhelm',
  'wilkins',
  'willard',
  'william',
  'williams',
  'willie',
  'willing',
  'willis',
  'willow',
  'willy',
  'wilma',
  'wilson',
  'wilton',
  'wimble',
  'windfall',
  'winding',
  'windmill',
  'window',
  'windows',
  'windsor',
  'windy',
  'winery',
  'wingman',
  'wings',
  'winkle',
  'winner',
  'winners',
  'winnie',
  'winnipeg',
  'winona',
  'winslow',
  'winston',
  'winter',
  'winters',
  'wire',
  'wireless',
  'wiring',
  'wisdom',
  'wise',
  'wishbone',
  'wishes',
  'wisteria',
  'witch',
  'witches',
  'with',
  'withdraw',
  'wither',
  'within',
  'without',
  'witness',
  'wizard',
  'wizards',
  'wobble',
  'wolf',
  'wolfgang',
  'wolfpack',
  'wolves',
  'woman',
  'wombat',
  'women',
  'wonder',
  'wonderful',
  'wonders',
  'wood',
  'woodchuck',
  'wooden',
  'woodland',
  'woodpecker',
  'woodrow',
  'woods',
  'woodstock',
  'woodward',
  'woody',
  'woofer',
  'woolen',
  'wooster',
  'word',
  'words',
  'worker',
  'working',
  'workout',
  'world',
  'worlds',
  'worm',
  'worms',
  'worry',
  'worse',
  'worship',
  'worst',
  'worth',
  'worthy',
  'would',
  'wound',
  'woven',
  'wrangler',
  'wrapper',
  'wrath',
  'wreath',
  'wreck',
  'wrecker',
  'wrench',
  'wrestle',
  'wrestler',
  'wretched',
  'wright',
  'wrigley',
  'wrinkle',
  'wrist',
  'writer',
  'writing',
  'written',
  'wrong',
  'wrote',
  'wyatt',
  'wyoming',
  'xanadu',
  'xavier',
  'xenon',
  'xerox',
  'xfiles',
  'yamaha',
  'yankee',
  'yankees',
  'yard',
  'yardley',
  'yarrow',
  'yasmine',
  'year',
  'yearly',
  'yearn',
  'years',
  'yeast',
  'yellow',
  'yeltsin',
  'yemen',
  'yeoman',
  'yesterday',
  'yiddish',
  'yield',
  'yodel',
  'yogurt',
  'yokohama',
  'yonder',
  'yonkers',
  'yorker',
  'yorkie',
  'yosemite',
  'young',
  'younger',
  'your',
  'yours',
  'yourself',
  'youth',
  'yvette',
  'yvonne',
  'zachary',
  'zagreb',
  'zambia',
  'zander',
  'zappa',
  'zealand',
  'zealot',
  'zealous',
  'zebra',
  'zelda',
  'zenith',
  'zephyr',
  'zeppelin',
  'zero',
  'ziggy',
  'zigzag',
  'zillion',
  'zimbabwe',
  'zimmer',
  'zinc',
  'zinger',
  'zinnia',
  'zipper',
  'zircon',
  'zither',
  'zodiac',
  'zombie',
  'zombies',
  'zone',
  'zoning',
  'zoology',
  'zoom',
  'zorro',
  'zucchini',
  'zurich',
  'zydeco',
  // Common short 3-letter words frequently chained in passphrases
  'the',
  'and',
  'for',
  'are',
  'but',
  'not',
  'you',
  'all',
  'any',
  'can',
  'had',
  'her',
  'was',
  'one',
  'our',
  'out',
  'day',
  'get',
  'has',
  'him',
  'his',
  'how',
  'man',
  'new',
  'now',
  'old',
  'see',
  'two',
  'way',
  'who',
  'boy',
  'did',
  'its',
  'let',
  'put',
  'say',
  'she',
  'too',
  'use',
  'cat',
  'dog',
  'sun',
  'sky',
  'red',
  'big',
  'top',
  'god',
  'sex',
  'car',
  'key',
  'box',
  'fox',
  'run',
  'fly',
  'ice',
  'hot',
  'bad',
  'fun',
  'win',
  'pro',
];
var WORD_RANK_MAP = /* @__PURE__ */ new Map();
for (let i = 0; i < RANKED_WORDS.length; i++) {
  const raw = RANKED_WORDS[i];
  if (!raw) continue;
  const w = raw.toLowerCase();
  if (!WORD_RANK_MAP.has(w)) {
    WORD_RANK_MAP.set(w, i + 1);
  }
}
var EFFECTIVE_DICT_SIZE = 32768;
var UNIFORM_DICT_COST = Math.log2(EFFECTIVE_DICT_SIZE);
var ZIPF_ALPHA = 0.92;
var ZIPF_R0 = 3;
var ZIPF_NORM = 0;
for (let r = 1; r <= EFFECTIVE_DICT_SIZE; r++) {
  ZIPF_NORM += 1 / (r + ZIPF_R0) ** ZIPF_ALPHA;
}
function getZipfWordCost(rank) {
  const p = 1 / (rank + ZIPF_R0) ** ZIPF_ALPHA / ZIPF_NORM;
  return -Math.log2(p);
}
function lookupWord(word) {
  const w = word.toLowerCase();
  const rank = WORD_RANK_MAP.get(w);
  if (rank === void 0) return null;
  return {
    word: w,
    rank,
    zipfBits: getZipfWordCost(rank),
    uniformBits: UNIFORM_DICT_COST,
  };
}
function getTopDictionaryWords(limit = 350) {
  const list = [];
  for (const [word, rank] of WORD_RANK_MAP.entries()) {
    if (word.length >= 4) {
      list.push({ word, rank });
      if (list.length >= limit) break;
    }
  }
  return list;
}
function samplePassphraseWords(count = 4) {
  const entries = Array.from(WORD_RANK_MAP.keys()).filter((w) => w.length >= 5 && w.length <= 8);
  const chosen = [];
  const cryptoObj = globalThis.crypto;
  for (let i = 0; i < count; i++) {
    let idx;
    if (cryptoObj && typeof cryptoObj.getRandomValues === 'function') {
      const arr = new Uint32Array(1);
      cryptoObj.getRandomValues(arr);
      idx = (arr[0] ?? 0) % entries.length;
    } else {
      idx = Math.floor(Math.random() * entries.length);
    }
    const word = entries[idx];
    if (word !== void 0) chosen.push(word);
  }
  return chosen;
}

// Tools/tools/password-entropy/src/core/data/l33t-table.ts
var L33T_SUBSTITUTIONS = {
  '@': [{ plain: 'a', prob: 0.82, label: 'a\u2192@' }],
  4: [{ plain: 'a', prob: 0.65, label: 'a\u21924' }],
  0: [{ plain: 'o', prob: 0.88, label: 'o\u21920' }],
  3: [{ plain: 'e', prob: 0.84, label: 'e\u21923' }],
  1: [
    { plain: 'i', prob: 0.55, label: 'i\u21921' },
    { plain: 'l', prob: 0.42, label: 'l\u21921' },
  ],
  '!': [
    { plain: 'i', prob: 0.52, label: 'i\u2192!' },
    { plain: 'l', prob: 0.25, label: 'l\u2192!' },
  ],
  $: [{ plain: 's', prob: 0.8, label: 's\u2192$' }],
  5: [{ plain: 's', prob: 0.68, label: 's\u21925' }],
  7: [{ plain: 't', prob: 0.65, label: 't\u21927' }],
  '+': [{ plain: 't', prob: 0.35, label: 't\u2192+' }],
  8: [{ plain: 'b', prob: 0.45, label: 'b\u21928' }],
  9: [{ plain: 'g', prob: 0.4, label: 'g\u21929' }],
  6: [
    { plain: 'g', prob: 0.32, label: 'g\u21926' },
    { plain: 'b', prob: 0.25, label: 'b\u21926' },
  ],
  2: [{ plain: 'z', prob: 0.42, label: 'z\u21922' }],
  '(': [{ plain: 'c', prob: 0.3, label: 'c\u2192(' }],
};
function expandInverseL33t(token) {
  const lower = token.toLowerCase();
  const subPositions = [];
  for (let i = 0; i < lower.length; i++) {
    const ch = lower[i];
    if (ch && L33T_SUBSTITUTIONS[ch]) {
      subPositions.push(i);
    }
  }
  if (subPositions.length === 0 || subPositions.length > 6) {
    return [];
  }
  if (token.length < 3) return [];
  const results = [];
  function backtrack(idx, currentChars, currentSubs) {
    if (results.length >= 24) return;
    if (idx === subPositions.length) {
      if (currentSubs.length > 0) {
        let bitCost = 1.2;
        for (const s of currentSubs) {
          bitCost += -Math.log2(s.prob);
        }
        results.push({
          plain: currentChars.join(''),
          subs: [...currentSubs],
          bitCost,
        });
      }
      return;
    }
    const pos = subPositions[idx];
    if (pos === void 0) return;
    const obsChar = lower[pos];
    if (!obsChar) return;
    const candidates = L33T_SUBSTITUTIONS[obsChar];
    if (!candidates) return;
    const origChar = token[pos] ?? obsChar;
    for (const cand of candidates) {
      currentChars[pos] = cand.plain;
      currentSubs.push({
        pos,
        from: cand.plain,
        to: origChar,
        prob: cand.prob,
        label: cand.label,
      });
      backtrack(idx + 1, currentChars, currentSubs);
      currentSubs.pop();
    }
    currentChars[pos] = obsChar;
    backtrack(idx + 1, currentChars, currentSubs);
  }
  backtrack(0, lower.split(''), []);
  return results;
}

// Tools/tools/password-entropy/src/core/generators/transducers.ts
function computeCaseModifier(token) {
  let letterCount = 0;
  let upperCount = 0;
  let firstIsUpper = false;
  let lastIsUpper = false;
  for (let i = 0; i < token.length; i++) {
    const code = token.charCodeAt(i);
    const isUpper = code >= 65 && code <= 90;
    const isLower = code >= 97 && code <= 122;
    if (isUpper || isLower) {
      letterCount++;
      if (isUpper) {
        upperCount++;
        if (letterCount === 1) firstIsUpper = true;
        lastIsUpper = true;
      } else {
        lastIsUpper = false;
      }
    }
  }
  if (letterCount === 0 || upperCount === 0) {
    return { bits: 0, type: 'lowercase', detail: 'All lowercase', formula: '0b' };
  }
  if (upperCount === 1 && firstIsUpper) {
    return {
      bits: 1.5,
      type: 'title',
      detail: `Title Case ("${token[0] ?? ''}")`,
      formula: '-log\u2082 P(TitleCase)',
    };
  }
  if (upperCount === letterCount && letterCount > 1) {
    return {
      bits: 1.8,
      type: 'allcaps',
      detail: 'ALL CAPS modifier',
      formula: '-log\u2082 P(ALLCAPS)',
    };
  }
  if (upperCount === 1 && lastIsUpper) {
    return {
      bits: 2.5,
      type: 'endcap',
      detail: 'Final letter capitalized',
      formula: '-log\u2082 P(EndCap)',
    };
  }
  const maskBits = combinationCost(letterCount, upperCount) + eliasGammaCost(upperCount);
  return {
    bits: maskBits,
    type: 'mixed',
    detail: `Mixed Case (${upperCount}/${letterCount} upper)`,
    formula: `log\u2082 C(${letterCount},${upperCount}) + L_\u03B3(${upperCount})`,
  };
}
function generateNormalizedForms(token, allowL33t = true) {
  const results = [];
  const caseMod = computeCaseModifier(token);
  const caseLayer =
    caseMod.bits > 0
      ? {
          type: 'case',
          module: 'T_case',
          title: 'Case Modifier',
          detail: caseMod.detail,
          formula: caseMod.formula,
          bits: caseMod.bits,
        }
      : null;
  const lower = token.toLowerCase();
  if (/^[a-z]+$/.test(lower)) {
    results.push({
      plainWord: lower,
      caseLayer,
      l33tLayer: null,
      transducerBits: caseMod.bits,
    });
  }
  if (allowL33t) {
    const l33tExpansions = expandInverseL33t(token);
    for (const exp of l33tExpansions) {
      if (!/^[a-z]+$/.test(exp.plain)) continue;
      const subDesc = exp.subs.map((s) => s.label).join(', ');
      const l33tLayer = {
        type: 'l33t',
        module: 'T_sub',
        title: 'L33t Transducer',
        detail: subDesc,
        formula: "\u2211 -log\u2082 P(s'\u2C7C | s\u2C7C)",
        bits: exp.bitCost,
      };
      results.push({
        plainWord: exp.plain,
        caseLayer,
        l33tLayer,
        transducerBits: caseMod.bits + exp.bitCost,
      });
    }
  }
  return results;
}
function evaluateEditDistanceTransducer(source, target, maxDist = 2) {
  if (!source || !target) return null;
  if (source === target) return null;
  const m = source.length;
  const n = target.length;
  if (Math.abs(m - n) > maxDist) return null;
  if (n < 4 || m < 4) return null;
  const dp = Array.from({ length: m + 1 }, () => new Int16Array(n + 1));
  for (let i = 0; i <= m; i++) {
    const row = dp[i];
    if (row) row[0] = i;
  }
  const firstRow = dp[0];
  if (firstRow) {
    for (let j = 0; j <= n; j++) firstRow[j] = j;
  }
  for (let i = 1; i <= m; i++) {
    const row = dp[i];
    const prevRow = dp[i - 1];
    const prev2Row = i > 1 ? dp[i - 2] : void 0;
    if (!row || !prevRow) continue;
    let rowMin = 999;
    for (let j = 1; j <= n; j++) {
      const cost = source[i - 1] === target[j - 1] ? 0 : 1;
      let val = Math.min(
        (prevRow[j] ?? 999) + 1,
        (row[j - 1] ?? 999) + 1,
        (prevRow[j - 1] ?? 999) + cost
      );
      if (prev2Row && j > 1 && source[i - 1] === target[j - 2] && source[i - 2] === target[j - 1]) {
        val = Math.min(val, (prev2Row[j - 2] ?? 999) + cost);
      }
      row[j] = val;
      if (val < rowMin) rowMin = val;
    }
    if (rowMin > maxDist) return null;
  }
  const d = dp[m]?.[n] ?? 999;
  if (d === 0 || d > maxDist) return null;
  const diffs = [];
  if (m === n) {
    for (let i = 0; i < m; i++) {
      if (source[i] !== target[i]) {
        diffs.push(`pos ${i + 1}: '${source[i] ?? ''}'\u2192'${target[i] ?? ''}'`);
      }
    }
  } else if (n > m) {
    diffs.push(`+${n - m} char insertion`);
  } else {
    diffs.push(`-${m - n} char deletion`);
  }
  const editDesc =
    diffs.length > 0 ? diffs.slice(0, 2).join(', ') : `${d} char edit${d > 1 ? 's' : ''}`;
  const isDigitBump =
    m === n &&
    d === 1 &&
    /\d/.test(target) &&
    (() => {
      for (let i = 0; i < m; i++) {
        const sc = source[i];
        const tc = target[i];
        if (sc !== tc && sc !== void 0 && tc !== void 0) {
          return /\d/.test(sc) && /\d/.test(tc) && Math.abs(Number(tc) - Number(sc)) === 1;
        }
      }
      return false;
    })();
  const posBits = Math.log2(Math.max(2, m));
  const charBits = isDigitBump ? 1.5 : 4.7;
  const bitCost = eliasGammaCost(d) + d * (posBits + charBits);
  return {
    distance: d,
    editDesc: isDigitBump ? `Incremented digit (${editDesc})` : editDesc,
    bitCost,
  };
}

// Tools/tools/password-entropy/src/core/generators/dictionary.ts
var TOP_WORDS_FOR_FUZZY = getTopDictionaryWords(180);
function evaluateDictionaryGenerators(password, start, end, config) {
  if (config.useDictionary === false) return [];
  const span = password.slice(start, end);
  if (span.length < 3 || span.length > 16) return [];
  const candidates = [];
  const allowL33t = config.useL33t !== false;
  const forms = generateNormalizedForms(span, allowL33t);
  for (const form of forms) {
    const entry = lookupWord(form.plainWord);
    if (!entry) continue;
    const baseBits = entry.zipfBits;
    const totalDataBits = baseBits + form.transducerBits;
    const layers = [
      {
        type: 'base',
        module: 'm_dict-f',
        title: 'Dictionary Word',
        detail: `"${entry.word}" (rank #${entry.rank})`,
        formula: `-log\u2082 P_dict("${entry.word}")`,
        bits: baseBits,
      },
    ];
    if (form.caseLayer) layers.push(form.caseLayer);
    if (form.l33tLayer) layers.push(form.l33tLayer);
    const hasMut = Boolean(form.caseLayer ?? form.l33tLayer);
    candidates.push({
      start,
      end,
      token: span,
      category: 'dict',
      moduleId: hasMut ? 'm_dict+T' : 'm_dict-f',
      moduleName: hasMut ? 'Mutated Dict Word' : 'Dictionary Word',
      baseBits,
      totalDataBits,
      summary: hasMut ? `Dict("${entry.word}") + Mut` : `Dict("${entry.word}")`,
      layers,
    });
  }
  if (candidates.length === 0 && span.length >= 5 && span.length <= 12 && allowL33t) {
    const lower = span.toLowerCase();
    if (/^[a-z0-9@$!]+$/.test(lower)) {
      for (const top of TOP_WORDS_FOR_FUZZY) {
        if (Math.abs(top.word.length - lower.length) > 1) continue;
        const edit = evaluateEditDistanceTransducer(top.word, lower, 1);
        if (edit) {
          const entry = lookupWord(top.word);
          if (!entry) continue;
          const caseMod = computeCaseModifier(span);
          const baseBits = entry.zipfBits;
          const totalDataBits = baseBits + edit.bitCost + caseMod.bits;
          const layers = [
            {
              type: 'base',
              module: 'm_dict-f',
              title: 'Dictionary Word',
              detail: `"${entry.word}" (rank #${entry.rank})`,
              formula: `-log\u2082 P_dict("${entry.word}")`,
              bits: baseBits,
            },
            {
              type: 'edit',
              module: 'T_edit',
              title: `Edit Transducer (d=${edit.distance})`,
              detail: edit.editDesc,
              formula: 'L_\u03B3(1) + log\u2082(|s|) + log\u2082(|\u03A3|)',
              bits: edit.bitCost,
            },
          ];
          if (caseMod.bits > 0) {
            layers.push({
              type: 'case',
              module: 'T_case',
              title: 'Case Modifier',
              detail: caseMod.detail,
              formula: caseMod.formula,
              bits: caseMod.bits,
            });
          }
          candidates.push({
            start,
            end,
            token: span,
            category: 'dict',
            moduleId: 'm_dict+edit',
            moduleName: 'Fuzzy Dict Word',
            baseBits,
            totalDataBits,
            summary: `Dict("${entry.word}") + Edit(d=1)`,
            layers,
          });
          break;
        }
      }
    }
  }
  return candidates;
}

// Tools/tools/password-entropy/src/core/data/keyboards.ts
var QWERTY_ROWS = [
  { y: 0, xOffset: 0, normal: '`1234567890-=', shifted: '~!@#$%^&*()_+' },
  { y: 1, xOffset: 0.5, normal: 'qwertyuiop[]\\', shifted: 'QWERTYUIOP{}|' },
  { y: 2, xOffset: 0.75, normal: "asdfghjkl;'", shifted: 'ASDFGHJKL:"' },
  { y: 3, xOffset: 1.25, normal: 'zxcvbnm,./', shifted: 'ZXCVBNM<>?' },
];
var DVORAK_ROWS = [
  { y: 0, xOffset: 0, normal: '`1234567890[]', shifted: '~!@#$%^&*(){}' },
  { y: 1, xOffset: 0.5, normal: "',.pyfgcrl/=\\", shifted: '"<>PYFGCRL?+|' },
  { y: 2, xOffset: 0.75, normal: 'aoeuidhtns-', shifted: 'AOEUIDHTNS_' },
  { y: 3, xOffset: 1.25, normal: ';qjkxbmwvz', shifted: ':QJKXBMWVZ' },
];
var NUMPAD_ROWS = [
  { y: 0, xOffset: 0, normal: '789/', shifted: '789/' },
  { y: 1, xOffset: 0, normal: '456*', shifted: '456*' },
  { y: 2, xOffset: 0, normal: '123-', shifted: '123-' },
  { y: 3, xOffset: 0, normal: '0.+', shifted: '0.+' },
];
function buildLayout(name, rows, keyCount) {
  const charToCoord = /* @__PURE__ */ new Map();
  for (const row of rows) {
    for (let i = 0; i < row.normal.length; i++) {
      const x = row.xOffset + i;
      const y = row.y;
      const normChar = row.normal[i];
      const shiftChar = row.shifted[i];
      if (!normChar) continue;
      charToCoord.set(normChar, { x, y, shifted: false, base: normChar });
      if (shiftChar && shiftChar !== normChar) {
        charToCoord.set(shiftChar, { x, y, shifted: true, base: normChar });
      }
    }
  }
  return { name, charToCoord, keyCount };
}
var KEYBOARD_LAYOUTS = [
  buildLayout('QWERTY', QWERTY_ROWS, 47),
  buildLayout('Dvorak', DVORAK_ROWS, 47),
  buildLayout('Numpad', NUMPAD_ROWS, 15),
];
function getStepDirection(a, b) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  if (dx === 0 && dy === 0) return null;
  if (dy === 0 && Math.abs(dx) === 1) {
    return dx > 0 ? 'E' : 'W';
  }
  if (Math.abs(dy) === 1 && Math.abs(dx) <= 1.25) {
    const vDir = dy > 0 ? 'S' : 'N';
    if (dx >= -0.6 && dx <= 0.6) {
      return `${vDir}-col`;
    }
    return dx > 0 ? `${vDir}E` : `${vDir}W`;
  }
  return null;
}
function analyzeKeyboardWalk(span) {
  if (span.length < 3) return null;
  let bestWalk = null;
  for (const layout of KEYBOARD_LAYOUTS) {
    const coords = [];
    let allFound = true;
    for (const ch of span) {
      const c = layout.charToCoord.get(ch);
      if (!c) {
        allFound = false;
        break;
      }
      coords.push(c);
    }
    if (!allFound || coords.length < 3) continue;
    const first = coords[0];
    if (!first) continue;
    let turns = 0;
    let shiftChanges = first.shifted ? 1 : 0;
    let prevDir = null;
    let validContiguous = true;
    let columnJumps = 0;
    for (let i = 1; i < coords.length; i++) {
      const prev = coords[i - 1];
      const curr = coords[i];
      if (!prev || !curr) continue;
      if (curr.shifted !== prev.shifted) {
        shiftChanges++;
      }
      const dir = getStepDirection(prev, curr);
      if (dir) {
        if (prevDir !== null && dir !== prevDir) {
          turns++;
        }
        prevDir = dir;
      } else {
        const dy = curr.y - prev.y;
        const dx = curr.x - prev.x;
        if (Math.abs(dy) >= 2 && Math.abs(dx) <= 1.5 && i >= 3) {
          columnJumps++;
          turns++;
          prevDir = null;
        } else {
          validContiguous = false;
          break;
        }
      }
    }
    if (!validContiguous) continue;
    if (turns > Math.floor((span.length - 1) / 2)) continue;
    const candidate = {
      layout: layout.name,
      turns,
      shiftChanges,
      isColumnSweep: columnJumps > 0,
      keyCount: layout.keyCount,
      pathDesc:
        columnJumps > 0
          ? `${layout.name} column sweep (${columnJumps + 1} cols)`
          : turns === 0
            ? `${layout.name} straight walk`
            : `${layout.name} walk (${turns} turn${turns > 1 ? 's' : ''})`,
    };
    if (
      !bestWalk ||
      candidate.turns + candidate.shiftChanges < bestWalk.turns + bestWalk.shiftChanges
    ) {
      bestWalk = candidate;
    }
  }
  return bestWalk;
}

// Tools/tools/password-entropy/src/core/generators/keyboard.ts
var LOG2_DEGREE = Math.log2(8);
function evaluateKeyboardGenerator(password, start, end, config) {
  if (config.useKeyboard === false) return [];
  const span = password.slice(start, end);
  if (span.length < 3) return [];
  const walk = analyzeKeyboardWalk(span);
  if (!walk) return [];
  const startKeyCost = Math.log2(walk.keyCount);
  const directionCost = (1 + walk.turns * 0.85) * LOG2_DEGREE;
  const lengthCost = eliasGammaCost(span.length - 2);
  const baseBits = startKeyCost + directionCost + lengthCost;
  const shiftBits = walk.shiftChanges > 0 ? 1.5 * walk.shiftChanges : 0;
  const totalDataBits = baseBits + shiftBits;
  const layers = [
    {
      type: 'base',
      module: 'm_walk',
      title: `${walk.layout} Walk`,
      detail: `${walk.pathDesc}, len ${span.length}`,
      formula: `log\u2082(${walk.keyCount}) + dir + L_\u03B3(${span.length - 2})`,
      bits: baseBits,
    },
  ];
  if (shiftBits > 0) {
    layers.push({
      type: 'case',
      module: 'm_mod',
      title: 'Shift Key Modifier',
      detail: `${walk.shiftChanges} Shift state toggle${walk.shiftChanges > 1 ? 's' : ''}`,
      formula: `${walk.shiftChanges} \xD7 1.5b`,
      bits: shiftBits,
    });
  }
  return [
    {
      start,
      end,
      token: span,
      category: 'walk',
      moduleId: 'm_walk',
      moduleName: 'Keyboard Walk',
      baseBits,
      totalDataBits,
      summary: `${walk.layout} Walk "${span}"`,
      layers,
    },
  ];
}

// Tools/tools/password-entropy/src/core/generators/patterns.ts
function evaluatePatternGenerators(password, start, end, config) {
  if (config.usePatterns === false) return [];
  const span = password.slice(start, end);
  const len = span.length;
  if (len < 3) return [];
  const candidates = [];
  const firstChar = span[0];
  if (firstChar === void 0) return [];
  let allSame = true;
  for (let i = 1; i < len; i++) {
    if (span[i] !== firstChar) {
      allSame = false;
      break;
    }
  }
  if (allSame) {
    const seedCost = getCorpusCharCost(firstChar);
    const repeatCost = eliasGammaCost(len);
    const totalBits = seedCost + repeatCost;
    candidates.push({
      start,
      end,
      token: span,
      category: 'rep',
      moduleId: 'm_rep',
      moduleName: 'Repetition',
      baseBits: totalBits,
      totalDataBits: totalBits,
      summary: `Repeat "${firstChar}" \xD7 ${len}`,
      layers: [
        {
          type: 'base',
          module: 'm_rep',
          title: 'Char Repetition',
          detail: `"${firstChar}" repeated ${len} times`,
          formula: `Cost("${firstChar}") + L_\u03B3(${len})`,
          bits: totalBits,
        },
      ],
    });
  }
  if (!allSame && len >= 4) {
    for (let unitLen = 2; unitLen <= Math.floor(len / 2); unitLen++) {
      if (len % unitLen !== 0) continue;
      const unit = span.slice(0, unitLen);
      const count = len / unitLen;
      if (unit.repeat(count) === span) {
        let unitBits = 0;
        for (let k = 0; k < unit.length; k++) {
          const ch = unit[k];
          if (ch === void 0) continue;
          unitBits += getCorpusCharCost(ch, k > 0 ? (unit[k - 1] ?? null) : null);
        }
        const repBits = eliasGammaCost(count);
        const totalBits = unitBits + repBits;
        candidates.push({
          start,
          end,
          token: span,
          category: 'rep',
          moduleId: 'm_rep',
          moduleName: 'Block Repetition',
          baseBits: totalBits,
          totalDataBits: totalBits,
          summary: `Repeat "${unit}" \xD7 ${count}`,
          layers: [
            {
              type: 'base',
              module: 'm_rep',
              title: 'Token Repetition',
              detail: `"${unit}" repeated ${count}\xD7`,
              formula: `Cost("${unit}") + L_\u03B3(${count})`,
              bits: totalBits,
            },
          ],
        });
        break;
      }
    }
  }
  if (len === 4 && /^\d{4}$/.test(span)) {
    const year = Number.parseInt(span, 10);
    if (year >= 1950 && year <= 2035) {
      const isRecent = year >= 2018 && year <= 2027;
      const yearBits = isRecent ? 4.8 : 6.4;
      candidates.push({
        start,
        end,
        token: span,
        category: 'seq',
        moduleId: 'm_seq',
        moduleName: 'Calendar Year',
        baseBits: yearBits,
        totalDataBits: yearBits,
        summary: `Year "${span}"`,
        layers: [
          {
            type: 'base',
            module: 'm_seq',
            title: 'Calendar Year Prior',
            detail: isRecent ? `Recent year (${span})` : `Birth/calendar year (${span})`,
            formula: `-log\u2082 P_year(${span})`,
            bits: yearBits,
          },
        ],
      });
    }
  }
  const lower = span.toLowerCase();
  const step = lower.charCodeAt(1) - lower.charCodeAt(0);
  if (step !== 0 && Math.abs(step) <= 2) {
    let isSeq = true;
    for (let i = 2; i < len; i++) {
      if (lower.charCodeAt(i) - lower.charCodeAt(i - 1) !== step) {
        isSeq = false;
        break;
      }
    }
    if (isSeq) {
      const first = lower[0];
      const startCost =
        first === '1' || first === 'a' || first === '0' || first === '9' ? 1.8 : 4.2;
      const stepCost = step === 1 ? 0.6 : step === -1 ? 1.4 : 2.4;
      const lenCost = eliasGammaCost(len - 2);
      const baseBits = startCost + stepCost + lenCost;
      let caseBits = 0;
      if (/[a-zA-Z]/.test(span) && span !== lower) {
        caseBits = span === span.toUpperCase() ? 1.8 : 1.5;
      }
      const totalDataBits = baseBits + caseBits;
      const dirDesc = step > 0 ? `ascending (+${step})` : `descending (${step})`;
      const layers = [
        {
          type: 'base',
          module: 'm_seq',
          title: 'Sequence Generator',
          detail: `${dirDesc} sequence, len ${len}`,
          formula: `start + step + L_\u03B3(${len - 2})`,
          bits: baseBits,
        },
      ];
      if (caseBits > 0) {
        layers.push({
          type: 'case',
          module: 'm_mod',
          title: 'Case Modifier',
          detail: 'Uppercase sequence modifier',
          formula: '1.8b',
          bits: caseBits,
        });
      }
      candidates.push({
        start,
        end,
        token: span,
        category: 'seq',
        moduleId: 'm_seq',
        moduleName: 'Sequence',
        baseBits,
        totalDataBits,
        summary: `Sequence "${span}"`,
        layers,
      });
    }
  }
  return candidates;
}

// Tools/tools/password-entropy/src/core/generators/pii.ts
function buildPiiDictionary(context = {}) {
  const tokens = [];
  const seen = /* @__PURE__ */ new Set();
  function addToken(raw, label, priorBits, allowFuzzy = false) {
    if (!raw) return;
    const trimmed = raw.trim();
    if (trimmed.length < 2) return;
    const key = `${label}:${trimmed.toLowerCase()}`;
    if (seen.has(key)) return;
    seen.add(key);
    tokens.push({
      value: trimmed.toLowerCase(),
      raw: trimmed,
      label,
      priorBits,
      allowFuzzy,
    });
  }
  if (context.previousPassword) {
    addToken(context.previousPassword, 'Previous Password', 2, true);
  }
  if (context.username) {
    const cleanUser = context.username.split('@')[0] ?? '';
    addToken(cleanUser, 'Username', 2.8, true);
    const parts = cleanUser.split(/[._\-0-9]+/).filter((p) => p.length >= 3);
    for (const p of parts) {
      addToken(p, 'Username Part', 3.4, false);
    }
  }
  if (context.name) {
    const parts = context.name.trim().split(/\s+/);
    for (const p of parts) {
      if (p.length >= 2) addToken(p, 'Personal Name', 2.9, true);
    }
    const joined = parts.join('');
    if (parts.length > 1 && joined.length >= 4) {
      addToken(joined, 'Full Name', 3.1, true);
    }
  }
  if (context.pet) {
    const parts = context.pet.trim().split(/[\s,]+/);
    for (const p of parts) {
      if (p.length >= 2) addToken(p, 'Personal Keyword', 3.2, true);
    }
  }
  if (context.birthdate) {
    const digits = context.birthdate.replace(/\D/g, '');
    addToken(digits, 'Birthdate', 2.8, false);
    const yearMatch = /(19\d{2}|20\d{2})/.exec(context.birthdate);
    const yr = yearMatch?.[1];
    if (yr) {
      addToken(yr, 'Birth Year', 2.5, false);
      addToken(yr.slice(2), 'Birth Year (YY)', 3.2, false);
    }
    const parts = context.birthdate.split(/[-/.]/).filter(Boolean);
    if (parts.length === 3) {
      const [p0, p1, p2] = parts;
      if (p0 && p1 && p2) {
        if (p0.length === 4) {
          addToken(`${p1}${p2}`, 'Birth Month/Day', 3, false);
          addToken(`${p2}${p1}`, 'Birth Day/Month', 3.2, false);
        } else if (p2.length === 4) {
          addToken(`${p0}${p1}`, 'Birth Month/Day', 3, false);
        }
      }
    }
  }
  return tokens;
}
function evaluatePiiGenerator(password, start, end, config, piiTokens) {
  if (config.usePii === false || piiTokens.length === 0) return [];
  const span = password.slice(start, end);
  if (span.length < 2) return [];
  const candidates = [];
  const allowL33t = config.useL33t !== false;
  const lowerSpan = span.toLowerCase();
  for (const pii of piiTokens) {
    if (span === pii.raw) {
      candidates.push({
        start,
        end,
        token: span,
        category: 'pii',
        moduleId: 'm_pii',
        moduleName: `PII (${pii.label})`,
        baseBits: pii.priorBits,
        totalDataBits: pii.priorBits,
        summary: `PII: ${pii.label} ("${span}")`,
        layers: [
          {
            type: 'base',
            module: 'm_pii',
            title: `Personal Info: ${pii.label}`,
            detail: `Matches known "${pii.raw}"`,
            formula: `-log\u2082 P_pii("${pii.raw}")`,
            bits: pii.priorBits,
          },
        ],
      });
      continue;
    }
    if (span.length === pii.value.length) {
      const forms = generateNormalizedForms(span, allowL33t);
      for (const form of forms) {
        if (form.plainWord === pii.value) {
          const totalDataBits = pii.priorBits + form.transducerBits;
          const layers = [
            {
              type: 'base',
              module: 'm_pii',
              title: `Personal Info: ${pii.label}`,
              detail: `Base token "${pii.value}"`,
              formula: '-log\u2082 P_pii',
              bits: pii.priorBits,
            },
          ];
          if (form.caseLayer) layers.push(form.caseLayer);
          if (form.l33tLayer) layers.push(form.l33tLayer);
          candidates.push({
            start,
            end,
            token: span,
            category: 'pii',
            moduleId: 'm_pii+T',
            moduleName: `PII (${pii.label})`,
            baseBits: pii.priorBits,
            totalDataBits,
            summary: `PII: ${pii.label} ("${pii.value}")`,
            layers,
          });
        }
      }
    }
    if (pii.allowFuzzy) {
      const rawEdit = evaluateEditDistanceTransducer(pii.raw, span, 2);
      if (rawEdit) {
        const totalDataBits = pii.priorBits + rawEdit.bitCost;
        candidates.push({
          start,
          end,
          token: span,
          category: 'pii',
          moduleId: 'm_pii+edit',
          moduleName: `${pii.label} + Edit`,
          baseBits: pii.priorBits,
          totalDataBits,
          summary: `${pii.label} + Edit(d=${rawEdit.distance})`,
          layers: [
            {
              type: 'base',
              module: 'm_pii',
              title: `Personal Info: ${pii.label}`,
              detail: `Reference "${pii.raw}"`,
              formula: '-log\u2082 P_pii',
              bits: pii.priorBits,
            },
            {
              type: 'edit',
              module: 'T_edit',
              title: `Edit Distance (d=${rawEdit.distance})`,
              detail: rawEdit.editDesc,
              formula: `L_\u03B3(${rawEdit.distance}) + ${rawEdit.distance}\xB7(pos + char)`,
              bits: rawEdit.bitCost,
            },
          ],
        });
      } else if (lowerSpan !== pii.value) {
        const lowerEdit = evaluateEditDistanceTransducer(pii.value, lowerSpan, 2);
        if (lowerEdit) {
          const caseMod = computeCaseModifier(span);
          const totalDataBits = pii.priorBits + lowerEdit.bitCost + caseMod.bits;
          const layers = [
            {
              type: 'base',
              module: 'm_pii',
              title: `Personal Info: ${pii.label}`,
              detail: `Reference "${pii.value}"`,
              formula: '-log\u2082 P_pii',
              bits: pii.priorBits,
            },
            {
              type: 'edit',
              module: 'T_edit',
              title: `Edit Distance (d=${lowerEdit.distance})`,
              detail: lowerEdit.editDesc,
              formula: `L_\u03B3(${lowerEdit.distance}) + pos + char`,
              bits: lowerEdit.bitCost,
            },
          ];
          if (caseMod.bits > 0) {
            layers.push({
              type: 'case',
              module: 'T_case',
              title: 'Case Modifier',
              detail: caseMod.detail,
              formula: caseMod.formula,
              bits: caseMod.bits,
            });
          }
          candidates.push({
            start,
            end,
            token: span,
            category: 'pii',
            moduleId: 'm_pii+edit',
            moduleName: `${pii.label} + Edit`,
            baseBits: pii.priorBits,
            totalDataBits,
            summary: `${pii.label} + Edit(d=${lowerEdit.distance})`,
            layers,
          });
        }
      }
    }
  }
  return candidates;
}

// Tools/tools/password-entropy/src/core/generators/index.ts
var DEFAULT_ATTACKER_CONFIG = {
  useDictionary: true,
  useKeyboard: true,
  useL33t: true,
  usePatterns: true,
  usePii: true,
  useCharFreq: true,
};
function buildSpanLattice(password, attackerConfig = {}, piiContext = {}) {
  const config = { ...DEFAULT_ATTACKER_CONFIG, ...attackerConfig };
  const n = password.length;
  const edgesByStart = Array.from({ length: n }, () => []);
  const piiTokens = config.usePii ? buildPiiDictionary(piiContext) : [];
  for (let i = 0; i < n; i++) {
    const startBucket = edgesByStart[i];
    if (!startBucket) continue;
    for (let j = i + 1; j <= n; j++) {
      const spanEdges = [];
      spanEdges.push(...evaluatePiiGenerator(password, i, j, config, piiTokens));
      spanEdges.push(...evaluateDictionaryGenerators(password, i, j, config));
      spanEdges.push(...evaluateKeyboardGenerator(password, i, j, config));
      spanEdges.push(...evaluatePatternGenerators(password, i, j, config));
      spanEdges.push(...evaluateCharsetGenerators(password, i, j, config));
      const bestByModule = /* @__PURE__ */ new Map();
      for (const edge of spanEdges) {
        const key = `${edge.category}:${edge.moduleId}`;
        const existing = bestByModule.get(key);
        if (!existing || edge.totalDataBits < existing.totalDataBits) {
          bestByModule.set(key, edge);
        }
      }
      for (const edge of bestByModule.values()) {
        startBucket.push(edge);
      }
    }
  }
  return edgesByStart;
}

// Tools/tools/password-entropy/src/core/naive.ts
function computeNaiveEntropy(password) {
  if (password.length === 0) {
    return {
      bits: 0,
      poolSize: 0,
      classes: [],
      bitsPerChar: 0,
      derivation: {
        id: 'naive',
        label: 'Naive Pool-Based Model',
        totalBits: 0,
        modelBits: 0,
        dataBits: 0,
        segments: [],
      },
    };
  }
  const { poolSize, classes } = detectCharacterPool(password);
  const bitsPerChar = Math.log2(poolSize);
  const bits = password.length * bitsPerChar;
  const derivation = {
    id: 'naive-model',
    label: 'Naive Random Charset Model',
    isNaiveReference: true,
    totalBits: bits,
    modelBits: 0,
    dataBits: bits,
    segments: [
      {
        start: 0,
        end: password.length,
        token: password,
        category: 'charset',
        moduleId: 'm_unif',
        moduleName: 'Naive Random Pool',
        baseBits: bits,
        totalDataBits: bits,
        transitionBits: 0,
        transitionProb: 1,
        transitionLabel: 'Uniform Assumption (0b)',
        totalSegmentBits: bits,
        summary: `Uniform Pool (${poolSize}) \xD7 ${password.length}`,
        layers: [
          {
            type: 'base',
            module: 'm_unif',
            title: 'Naive Uniform Pool',
            detail: `${password.length} chars \xD7 log\u2082(${poolSize}) [${classes.join(' + ')}]`,
            formula: `${password.length} \xD7 ${bitsPerChar.toFixed(2)}b`,
            bits,
          },
        ],
      },
    ],
  };
  return {
    bits,
    poolSize,
    classes,
    bitsPerChar,
    derivation,
  };
}

// Tools/tools/password-entropy/src/core/transitions.ts
var TRANSITION_PROB_MATRIX = {
  START: {
    dict: 0.42,
    pii: 0.24,
    walk: 0.12,
    seq: 0.08,
    charset: 0.12,
    rep: 0.02,
  },
  dict: {
    seq: 0.34,
    dict: 0.28,
    charset: 0.2,
    pii: 0.08,
    walk: 0.05,
    rep: 0.05,
  },
  pii: {
    seq: 0.36,
    charset: 0.24,
    dict: 0.2,
    pii: 0.12,
    walk: 0.04,
    rep: 0.04,
  },
  walk: {
    seq: 0.25,
    charset: 0.25,
    walk: 0.22,
    dict: 0.16,
    pii: 0.06,
    rep: 0.06,
  },
  seq: {
    charset: 0.44,
    dict: 0.2,
    seq: 0.14,
    pii: 0.1,
    walk: 0.06,
    rep: 0.06,
  },
  rep: {
    charset: 0.35,
    dict: 0.25,
    seq: 0.2,
    pii: 0.08,
    walk: 0.06,
    rep: 0.06,
  },
  charset: {
    dict: 0.28,
    seq: 0.26,
    charset: 0.22,
    pii: 0.1,
    walk: 0.08,
    rep: 0.06,
  },
};
function getTransitionCost(fromCategory, toCategory) {
  const row = TRANSITION_PROB_MATRIX[fromCategory];
  const prob = row[toCategory];
  const bits = -Math.log2(prob);
  return {
    bits,
    prob,
    label: `${fromCategory} \u2192 ${toCategory}`,
  };
}

// Tools/tools/password-entropy/src/core/solver.ts
var MAX_EVALUATED_LENGTH = 128;
function solvePasswordMDL(rawPassword, attackerConfig = {}, piiContext = {}, kBest = 6) {
  const truncated = rawPassword.length > MAX_EVALUATED_LENGTH;
  const password = truncated ? rawPassword.slice(0, MAX_EVALUATED_LENGTH) : rawPassword;
  const naive = computeNaiveEntropy(password);
  if (password.length === 0) {
    const emptyOpt = {
      id: 'empty',
      label: 'Empty Password',
      totalBits: 0,
      modelBits: 0,
      dataBits: 0,
      segments: [],
    };
    return {
      password: '',
      honestBits: 0,
      modelBits: 0,
      dataBits: 0,
      naiveBits: 0,
      taxBits: 0,
      taxPercent: 0,
      optimal: emptyOpt,
      hypotheses: [],
      naive,
      truncated: false,
    };
  }
  const config = { ...DEFAULT_ATTACKER_CONFIG, ...attackerConfig };
  const n = password.length;
  const edgesByStart = buildSpanLattice(password, config, piiContext);
  const BEAM_WIDTH = 14;
  const dp = Array.from({ length: n + 1 }, () => []);
  dp[0]?.push({
    pos: 0,
    lastCategory: 'START',
    totalBits: 0,
    modelBits: 0,
    dataBits: 0,
    segments: [],
    signature: '',
  });
  for (let i = 0; i < n; i++) {
    const incomingStates = dp[i];
    const outgoingEdges = edgesByStart[i];
    if (!incomingStates || incomingStates.length === 0 || !outgoingEdges) continue;
    for (const state of incomingStates) {
      for (const edge of outgoingEdges) {
        if (
          state.lastCategory === 'charset' &&
          edge.category === 'charset' &&
          state.segments.length > 0
        ) {
          const prevSeg = state.segments[state.segments.length - 1];
          if (prevSeg?.moduleId === edge.moduleId && edge.end - prevSeg.start <= 8) {
            continue;
          }
        }
        const trans = getTransitionCost(state.lastCategory, edge.category);
        const segBits = trans.bits + edge.totalDataBits;
        const nextTotal = state.totalBits + segBits;
        const nextModel = state.modelBits + trans.bits;
        const nextData = state.dataBits + edge.totalDataBits;
        const segmentRecord = {
          ...edge,
          transitionBits: trans.bits,
          transitionProb: trans.prob,
          transitionLabel: trans.label,
          totalSegmentBits: segBits,
        };
        const nextSig = state.signature
          ? `${state.signature}|${edge.start}-${edge.end}:${edge.moduleId}`
          : `${edge.start}-${edge.end}:${edge.moduleId}`;
        dp[edge.end]?.push({
          pos: edge.end,
          lastCategory: edge.category,
          totalBits: nextTotal,
          modelBits: nextModel,
          dataBits: nextData,
          segments: [...state.segments, segmentRecord],
          signature: nextSig,
        });
      }
    }
    for (let pos = i + 1; pos <= n; pos++) {
      const bucket = dp[pos];
      if (bucket && bucket.length > BEAM_WIDTH) {
        bucket.sort((a, b) => a.totalBits - b.totalBits);
        const kept = [];
        const seenSigs = /* @__PURE__ */ new Set();
        for (const item of bucket) {
          if (!seenSigs.has(item.signature)) {
            seenSigs.add(item.signature);
            kept.push(item);
            if (kept.length >= BEAM_WIDTH) break;
          }
        }
        dp[pos] = kept;
      }
    }
  }
  const finalPaths = (dp[n] ?? []).sort((a, b) => a.totalBits - b.totalBits);
  const distinctHypotheses = [];
  const seenStructures = /* @__PURE__ */ new Set();
  for (const path of finalPaths) {
    const structKey = path.segments.map((s) => `${s.start}-${s.end}:${s.category}`).join('|');
    if (!seenStructures.has(structKey)) {
      seenStructures.add(structKey);
      distinctHypotheses.push({
        id: `hyp-${distinctHypotheses.length + 1}`,
        rank: distinctHypotheses.length + 1,
        label:
          distinctHypotheses.length === 0
            ? 'Optimal MDL Model'
            : `Runner-Up Model #${distinctHypotheses.length + 1}`,
        totalBits: path.totalBits,
        modelBits: path.modelBits,
        dataBits: path.dataBits,
        segments: path.segments,
      });
      if (distinctHypotheses.length >= Math.max(1, kBest - 1)) break;
    }
  }
  distinctHypotheses.push({
    ...naive.derivation,
    rank: distinctHypotheses.length + 1,
  });
  const optimal = distinctHypotheses[0] ?? naive.derivation;
  const honestBits = Math.min(optimal.totalBits, naive.bits);
  const taxBits = Math.max(0, naive.bits - honestBits);
  const taxPercent = naive.bits > 0 ? Math.round((taxBits / naive.bits) * 100) : 0;
  return {
    password,
    honestBits,
    modelBits: optimal.modelBits,
    dataBits: optimal.dataBits,
    naiveBits: naive.bits,
    taxBits,
    taxPercent,
    optimal,
    hypotheses: distinctHypotheses,
    naive,
    truncated,
  };
}

// Tools/tools/password-entropy/src/core/counterfactuals.ts
function computeCounterfactuals(
  password,
  attackerConfig = {},
  piiContext = {},
  currentSolution = null
) {
  if (password.length === 0) return [];
  const sol = currentSolution ?? solvePasswordMDL(password, attackerConfig, piiContext);
  const baseBits = sol.honestBits;
  const segments = sol.optimal.segments;
  const evalPwd = sol.password;
  const candidates = [];
  const testedPasswords = /* @__PURE__ */ new Set([evalPwd]);
  function testCandidate(newPwd, title, explanation, targetToken) {
    if (!newPwd || testedPasswords.has(newPwd)) return;
    testedPasswords.add(newPwd);
    const newSol = solvePasswordMDL(newPwd, attackerConfig, piiContext, 2);
    const deltaBits = newSol.honestBits - baseBits;
    if (deltaBits > 1.5) {
      candidates.push({
        title,
        explanation,
        targetToken,
        newPassword: newPwd,
        currentBits: baseBits,
        newBits: newSol.honestBits,
        deltaBits,
      });
    }
  }
  for (const seg of segments) {
    const segLen = seg.end - seg.start;
    const midOffset = seg.start + Math.floor(segLen / 2);
    const midChar = evalPwd[midOffset] ?? '';
    if (seg.category === 'walk') {
      const replacement = midChar === '9' ? '7' : /\d/.test(midChar) ? '8' : 'K';
      const mutated = evalPwd.slice(0, midOffset) + replacement + evalPwd.slice(midOffset + 1);
      testCandidate(
        mutated,
        `Fracture Keyboard Walk "${seg.token}"`,
        `The segment "${seg.token}" costs only ${seg.totalDataBits.toFixed(1)} bits because it traces a physical keyboard walk. Replacing '${midChar}' with '${replacement}' breaks the spatial path.`,
        seg.token
      );
    } else if (seg.category === 'seq') {
      const replacement = midChar === '8' ? '3' : '8';
      const mutated = evalPwd.slice(0, midOffset) + replacement + evalPwd.slice(midOffset + 1);
      testCandidate(
        mutated,
        `Break Predictable Sequence "${seg.token}"`,
        `The segment "${seg.token}" costs only ${seg.totalDataBits.toFixed(1)} bits as a predictable sequence/year. Changing '${midChar}' \u2192 '${replacement}' forces character-level evaluation.`,
        seg.token
      );
    } else if (seg.category === 'rep') {
      const replacement = midChar === 'X' ? '9' : 'X';
      const mutated = evalPwd.slice(0, midOffset) + replacement + evalPwd.slice(midOffset + 1);
      testCandidate(
        mutated,
        `Break Repetition "${seg.token}"`,
        `The repeated segment "${seg.token}" compresses to ${seg.totalDataBits.toFixed(1)} bits. Replacing '${midChar}' \u2192 '${replacement}' eliminates the repeat run.`,
        seg.token
      );
    } else if (seg.category === 'pii') {
      const insertChar = '7#';
      const mutated = evalPwd.slice(0, midOffset) + insertChar + evalPwd.slice(midOffset);
      testCandidate(
        mutated,
        `Eliminate Personal Info Match "${seg.token}"`,
        `The segment "${seg.token}" matches attacker-known personal context (${seg.totalDataBits.toFixed(1)} bits). Injecting "${insertChar}" inside it breaks the personal prior and edit-distance link.`,
        seg.token
      );
    } else if (seg.category === 'dict' && segLen >= 4) {
      const disruptor = midChar === 'q' ? 'x' : 'q';
      const mutated =
        evalPwd.slice(0, midOffset) + disruptor.toUpperCase() + evalPwd.slice(midOffset);
      testCandidate(
        mutated,
        `Split Dictionary Word "${seg.token}"`,
        `"${seg.token}" compresses to ${seg.totalDataBits.toFixed(1)} bits via dictionary/transducer lookup. Inserting '${disruptor.toUpperCase()}' in the middle fractures the lexical match.`,
        seg.token
      );
    } else if (
      seg.category === 'charset' &&
      segLen === 1 &&
      seg.end === evalPwd.length &&
      (seg.token === '!' || seg.token === '@')
    ) {
      const replacement = '~';
      const mutated = evalPwd.slice(0, seg.start) + replacement;
      testCandidate(
        mutated,
        `Replace Predictable Trailing "${seg.token}"`,
        `A trailing "${seg.token}" is the #1 most common symbol in leaked passwords (${seg.totalDataBits.toFixed(1)} bits). Using a less common symbol like '${replacement}' or moving it inward adds entropy.`,
        seg.token
      );
    }
  }
  if (evalPwd.length < 12 || candidates.length < 2) {
    const insertPos = Math.max(1, Math.floor(evalPwd.length / 2));
    const infixPwd = evalPwd.slice(0, insertPos) + '9#v' + evalPwd.slice(insertPos);
    testCandidate(
      infixPwd,
      'Inject Uncorrelated Infix "9#v"',
      `Inserting a short uncorrelated token ("9#v") at position ${insertPos + 1} adds both transition overhead and uncompressed character entropy.`,
      evalPwd
    );
  }
  candidates.sort((a, b) => b.deltaBits - a.deltaBits);
  return candidates.slice(0, 3);
}

// Tools/tools/password-entropy/src/shared/logger.ts
var LEVEL_RANK = {
  debug: 10,
  info: 20,
  warn: 30,
  error: 40,
  silent: 100,
};
var MAX_HISTORY = 250;
var STORAGE_KEY = 'password-entropy-log-level';
var SENSITIVE_KEY_RE =
  /pass|secret|pwd|token|pii|name|birth|user|prev|candidate|suggestion|auth|cookie|key/i;
var history = [];
var listeners = /* @__PURE__ */ new Set();
function isLogLevel(val) {
  return val !== null && val in LEVEL_RANK;
}
function detectInitialLevel() {
  try {
    if (typeof globalThis.location !== 'undefined') {
      const params = new URLSearchParams(globalThis.location.search);
      const qLevel = params.get('log') ?? (params.has('debug') ? 'debug' : null);
      if (isLogLevel(qLevel)) return qLevel;
    }
  } catch {}
  try {
    if (typeof globalThis.localStorage !== 'undefined') {
      const saved = globalThis.localStorage.getItem(STORAGE_KEY);
      if (isLogLevel(saved)) return saved;
    }
  } catch {}
  try {
    const meta = import.meta;
    if (meta.env?.DEV) return 'debug';
  } catch {}
  return 'info';
}
var currentLevel = detectInitialLevel();
function getLogLevel() {
  return currentLevel;
}
function setLogLevel(level) {
  if (!(level in LEVEL_RANK)) return;
  currentLevel = level;
  try {
    if (typeof globalThis.localStorage !== 'undefined') {
      globalThis.localStorage.setItem(STORAGE_KEY, level);
    }
  } catch {}
}
function sanitizeLogData(val, depth = 0) {
  if (val === null || val === void 0) return val;
  if (typeof val === 'boolean' || typeof val === 'number') return val;
  if (typeof val === 'string') {
    return val.length > 160 ? `${val.slice(0, 120)}\u2026 (${val.length} chars)` : val;
  }
  if (val instanceof Uint8Array) {
    return `Uint8Array(${val.byteLength} bytes)`;
  }
  if (val instanceof ArrayBuffer) {
    return `ArrayBuffer(${val.byteLength} bytes)`;
  }
  if (val instanceof Error) {
    return {
      name: val.name,
      message: val.message,
    };
  }
  if (typeof val === 'object') {
    if (depth >= 2) {
      return Array.isArray(val) ? `Array(${val.length})` : '[Object]';
    }
    if (Array.isArray(val)) {
      if (val.length > 8) {
        return [
          ...val.slice(0, 6).map((v) => sanitizeLogData(v, depth + 1)),
          `\u2026+${val.length - 6} more`,
        ];
      }
      return val.map((v) => sanitizeLogData(v, depth + 1));
    }
    const out = {};
    for (const [k, v] of Object.entries(val)) {
      if (SENSITIVE_KEY_RE.test(k)) {
        out[k] = '[REDACTED]';
      } else {
        out[k] = sanitizeLogData(v, depth + 1);
      }
    }
    return out;
  }
  return '[Unsupported]';
}
function emit(level, scope, message, data) {
  const sanitized = data === void 0 ? void 0 : sanitizeLogData(data);
  const entry = {
    ts: /* @__PURE__ */ new Date().toISOString(),
    level,
    scope,
    message,
    ...(sanitized !== void 0 ? { data: sanitized } : {}),
  };
  history.push(entry);
  if (history.length > MAX_HISTORY) {
    history.splice(0, history.length - MAX_HISTORY);
  }
  for (const listener of listeners) {
    try {
      listener(entry);
    } catch {}
  }
  if (LEVEL_RANK[level] < LEVEL_RANK[currentLevel]) return;
  const prefix = `[password-entropy:${scope}]`;
  const consoleFn =
    level === 'error'
      ? console.error
      : level === 'warn'
        ? console.warn
        : level === 'info'
          ? console.info
          : console.debug;
  if (sanitized !== void 0) {
    consoleFn(prefix, message, sanitized);
  } else {
    consoleFn(prefix, message);
  }
}
function createLogger(scope) {
  return {
    debug: (message, data) => {
      emit('debug', scope, message, data);
    },
    info: (message, data) => {
      emit('info', scope, message, data);
    },
    warn: (message, data) => {
      emit('warn', scope, message, data);
    },
    error: (message, data) => {
      emit('error', scope, message, data);
    },
  };
}

// Tools/tools/password-entropy/src/embed/honest-password-input.ts
var log = createLogger('element');
var COMPONENT_STYLES = `
  :host {
    display: block;
    font-family: var(--font-sans, 'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif);
    color: var(--hpi-text, var(--color-text, #f1f5f9));
    --hpi-surface: var(--color-surface-1, #0f172a);
    --hpi-surface-2: var(--color-surface-2, #1e293b);
    --hpi-input-bg: var(--color-canvas, #0a0d14);
    --hpi-border: var(--color-border, #334155);
    --hpi-text: var(--color-text, #f8fafc);
    --hpi-muted: var(--color-text-muted, #94a3b8);
    --hpi-brand: var(--color-brand, #58a6ff);
    --hpi-success: var(--color-success, #3fb950);
    --hpi-warning: var(--color-warning, #d29922);
    --hpi-danger: #f43f5e;
    --hpi-accent: var(--color-accent-2, #a855f7);
    --hpi-on-accent: var(--color-on-accent, #0a0d14);
  }

  :host([theme="light"]) {
    --hpi-surface: #f1f5f9;
    --hpi-surface-2: #e2e8f0;
    --hpi-input-bg: #ffffff;
    --hpi-border: #94a3b8;
    --hpi-text: #0f172a;
    --hpi-muted: #475569;
    --hpi-brand: #0369a1;
    --hpi-success: #15803d;
    --hpi-warning: #b45309;
    --hpi-danger: #be123c;
    --hpi-accent: #7e22ce;
    --hpi-on-accent: #ffffff;
  }

  .hpi-card {
    background: var(--hpi-surface);
    border: 1px solid var(--hpi-border);
    border-radius: 12px;
    padding: 16px;
    box-sizing: border-box;
    box-shadow: 0 8px 24px -6px rgba(0, 0, 0, 0.25);
  }

  .hpi-header {
    display: flex;
    justify-content: space-between;
    align-items: center;
    margin-bottom: 8px;
    font-size: 0.84rem;
    gap: 8px;
  }

  .hpi-label {
    font-weight: 600;
    color: var(--hpi-text);
    letter-spacing: 0.01em;
  }

  .hpi-crack-badge {
    font-family: var(--font-mono, 'JetBrains Mono', ui-monospace, SFMono-Regular, Menlo, monospace);
    font-size: 0.74rem;
    font-weight: 600;
    padding: 2px 9px;
    border-radius: 999px;
    border: 1px solid var(--hpi-border);
    background: var(--hpi-surface-2);
    color: var(--hpi-muted);
  }

  .hpi-crack-badge[data-tier="critical"] { color: var(--hpi-danger); border-color: var(--hpi-danger); }
  .hpi-crack-badge[data-tier="weak"]     { color: var(--hpi-warning); border-color: var(--hpi-warning); }
  .hpi-crack-badge[data-tier="moderate"] { color: var(--hpi-brand); border-color: var(--hpi-brand); }
  .hpi-crack-badge[data-tier="strong"],
  .hpi-crack-badge[data-tier="fortress"] { color: var(--hpi-success); border-color: var(--hpi-success); }

  .hpi-input-row {
    position: relative;
    display: flex;
    align-items: center;
    background: var(--hpi-input-bg);
    border: 1px solid var(--hpi-border);
    border-radius: 8px;
    transition: border-color 0.15s ease, box-shadow 0.15s ease;
  }

  .hpi-input-row:focus-within {
    border-color: var(--hpi-brand);
    box-shadow: 0 0 0 3px color-mix(in srgb, var(--hpi-brand) 22%, transparent);
  }

  .hpi-input {
    flex: 1;
    background: transparent;
    border: none;
    color: var(--hpi-text);
    font-family: var(--font-mono, 'JetBrains Mono', ui-monospace, SFMono-Regular, Menlo, monospace);
    font-size: 0.96rem;
    padding: 10px 12px;
    outline: none;
    width: 100%;
    min-width: 0;
  }

  .hpi-actions {
    display: flex;
    gap: 5px;
    padding-right: 8px;
  }

  .hpi-icon-btn {
    background: var(--hpi-surface-2);
    border: 1px solid var(--hpi-border);
    color: var(--hpi-text);
    border-radius: 6px;
    padding: 5px 9px;
    font-size: 0.74rem;
    font-weight: 500;
    cursor: pointer;
    transition: border-color 0.15s ease, background-color 0.15s ease;
    display: inline-flex;
    align-items: center;
    gap: 4px;
    white-space: nowrap;
  }

  .hpi-icon-btn:hover {
    border-color: var(--hpi-brand);
  }

  .hpi-icon-btn:focus-visible,
  .hpi-tip-btn:focus-visible {
    outline: 2px solid var(--hpi-brand);
    outline-offset: 2px;
  }

  .hpi-meter-wrap {
    margin-top: 12px;
  }

  .hpi-meter-labels {
    display: flex;
    justify-content: space-between;
    flex-wrap: wrap;
    gap: 6px;
    font-size: 0.75rem;
    margin-bottom: 5px;
    color: var(--hpi-muted);
  }

  .hpi-meter-honest {
    color: var(--hpi-text);
    font-weight: 700;
    font-family: var(--font-mono, ui-monospace, monospace);
  }

  .hpi-meter-track {
    position: relative;
    height: 10px;
    background: var(--hpi-surface-2);
    border-radius: 999px;
    overflow: hidden;
  }

  .hpi-bar-naive {
    position: absolute;
    top: 0;
    left: 0;
    bottom: 0;
    background: repeating-linear-gradient(
      -45deg,
      color-mix(in srgb, var(--hpi-muted) 28%, transparent),
      color-mix(in srgb, var(--hpi-muted) 28%, transparent) 5px,
      color-mix(in srgb, var(--hpi-muted) 12%, transparent) 5px,
      color-mix(in srgb, var(--hpi-muted) 12%, transparent) 10px
    );
    border-right: 2px dashed var(--hpi-muted);
    transition: width 0.25s cubic-bezier(0.22, 1, 0.36, 1);
  }

  .hpi-bar-honest {
    position: absolute;
    top: 0;
    left: 0;
    bottom: 0;
    border-radius: 999px;
    background: var(--hpi-brand);
    transition: width 0.25s cubic-bezier(0.22, 1, 0.36, 1), background-color 0.2s ease;
  }

  .hpi-bar-honest[data-tier="critical"] { background: var(--hpi-danger); }
  .hpi-bar-honest[data-tier="weak"]     { background: var(--hpi-warning); }
  .hpi-bar-honest[data-tier="moderate"] { background: var(--hpi-brand); }
  .hpi-bar-honest[data-tier="strong"],
  .hpi-bar-honest[data-tier="fortress"] { background: var(--hpi-success); }

  .hpi-ribbon {
    display: flex;
    flex-wrap: wrap;
    gap: 6px;
    margin-top: 10px;
  }

  .hpi-pill {
    display: inline-flex;
    align-items: center;
    gap: 5px;
    padding: 3px 8px;
    border-radius: 6px;
    font-size: 0.74rem;
    font-family: var(--font-mono, ui-monospace, monospace);
    border: 1px solid var(--hpi-border);
    background: var(--hpi-surface-2);
    color: var(--hpi-text);
  }

  .hpi-pill[data-cat="dict"]    { border-color: var(--hpi-brand); }
  .hpi-pill[data-cat="walk"]    { border-color: var(--hpi-warning); }
  .hpi-pill[data-cat="seq"],
  .hpi-pill[data-cat="rep"]     { border-color: var(--hpi-accent); }
  .hpi-pill[data-cat="pii"]     { border-color: var(--hpi-danger); }
  .hpi-pill[data-cat="charset"] { border-color: var(--hpi-success); }

  .hpi-pill-bits {
    color: var(--hpi-muted);
    font-size: 0.68rem;
  }

  .hpi-tip {
    margin-top: 10px;
    padding: 8px 10px;
    border-radius: 8px;
    background: color-mix(in srgb, var(--hpi-brand) 10%, var(--hpi-surface-2));
    border: 1px solid color-mix(in srgb, var(--hpi-brand) 35%, var(--hpi-border));
    font-size: 0.76rem;
    color: var(--hpi-text);
    display: flex;
    justify-content: space-between;
    align-items: center;
    gap: 8px;
  }

  .hpi-tip-btn {
    background: var(--hpi-brand);
    border: 1px solid transparent;
    color: var(--hpi-on-accent);
    border-radius: 5px;
    padding: 4px 9px;
    font-size: 0.72rem;
    font-weight: 600;
    cursor: pointer;
    white-space: nowrap;
  }

  .hpi-tip-btn:hover {
    filter: brightness(1.08);
  }
`;
function escapeHtml(str) {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}
var HonestPasswordInput = class extends HTMLElement {
  static get observedAttributes() {
    return ['value', 'placeholder', 'label', 'min-bits', 'show-ribbon', 'context', 'theme'];
  }
  _value;
  _context;
  _attackerConfig;
  _visible;
  _lastSuggestion;
  _lastDetail;
  _inputEl;
  _abortController;
  constructor() {
    super();
    this.attachShadow({ mode: 'open' });
    this._value = this.getAttribute('value') ?? '';
    this._context = {};
    this._attackerConfig = {};
    this._visible = true;
    this._lastSuggestion = null;
    this._lastDetail = null;
    this._inputEl = null;
    this._abortController = null;
  }
  connectedCallback() {
    this._parseContextAttr();
    this._render();
    this._evaluate();
  }
  disconnectedCallback() {
    this._abortController?.abort();
    this._abortController = null;
    this._inputEl = null;
  }
  attributeChangedCallback(name, oldVal, newVal) {
    if (oldVal === newVal) return;
    if (name === 'value') {
      this._value = newVal ?? '';
      if (this._inputEl && this._inputEl.value !== this._value) {
        this._inputEl.value = this._value;
      }
      this._evaluate();
    } else if (name === 'context') {
      this._parseContextAttr();
      this._evaluate();
    } else if (name === 'theme') {
    } else if (this.isConnected) {
      this._render();
      this._evaluate();
    }
  }
  get value() {
    return this._value;
  }
  set value(val) {
    this._value = val;
    if (this._inputEl) {
      this._inputEl.value = this._value;
    }
    this._evaluate();
  }
  get context() {
    return this._context;
  }
  set context(ctx) {
    this._context = typeof ctx === 'object' ? { ...ctx } : {};
    this._evaluate();
  }
  get attackerConfig() {
    return this._attackerConfig;
  }
  set attackerConfig(cfg) {
    this._attackerConfig = { ...cfg };
    this._evaluate();
  }
  getState() {
    return this._lastDetail;
  }
  _parseContextAttr() {
    const raw = this.getAttribute('context');
    if (raw) {
      try {
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
          this._context = parsed;
        }
      } catch {
        log.warn('Invalid JSON in context attribute; ignoring.');
        this._context = {};
      }
    }
  }
  _render() {
    const root = this.shadowRoot;
    if (!root) return;
    this._abortController?.abort();
    this._abortController = new AbortController();
    const { signal } = this._abortController;
    const label = escapeHtml(this.getAttribute('label') ?? 'Password (MDL Audited)');
    const placeholder = escapeHtml(
      this.getAttribute('placeholder') ?? 'Type a password to audit...'
    );
    root.innerHTML = `
      <style>${COMPONENT_STYLES}</style>
      <div class="hpi-card">
        <div class="hpi-header">
          <label class="hpi-label" for="pwdInput">${label}</label>
          <span class="hpi-crack-badge" id="crackBadge">Instant</span>
        </div>
        <div class="hpi-input-row">
          <input
            id="pwdInput"
            class="hpi-input"
            type="${this._visible ? 'text' : 'password'}"
            placeholder="${placeholder}"
            autocomplete="off"
            spellcheck="false"
          />
          <div class="hpi-actions">
            <button type="button" class="hpi-icon-btn" id="toggleVisBtn" title="Toggle visibility">
              ${this._visible ? 'Hide' : 'Show'}
            </button>
            <button type="button" class="hpi-icon-btn" id="genBtn" title="Generate high-MDL passphrase">
              Generate
            </button>
          </div>
        </div>

        <div class="hpi-meter-wrap">
          <div class="hpi-meter-labels">
            <span>Honest MDL: <strong class="hpi-meter-honest" id="honestBitsText">0.0 bits</strong></span>
            <span id="naiveBitsText">Naive: 0.0 bits (Tax: 0%)</span>
          </div>
          <div class="hpi-meter-track">
            <div class="hpi-bar-naive" id="naiveBar" style="width: 0%"></div>
            <div class="hpi-bar-honest" id="honestBar" style="width: 0%"></div>
          </div>
        </div>

        <div class="hpi-ribbon" id="miniRibbon"></div>
        <div class="hpi-tip" id="tipBox" style="display: none;">
          <span id="tipText"></span>
          <button type="button" class="hpi-tip-btn" id="applyTipBtn">Apply Edit</button>
        </div>
      </div>
    `;
    const inputEl = root.getElementById('pwdInput');
    this._inputEl = inputEl;
    if (!inputEl) return;
    inputEl.value = this._value;
    inputEl.addEventListener(
      'input',
      () => {
        this._value = inputEl.value;
        this._evaluate();
      },
      { signal }
    );
    const toggleBtn = root.getElementById('toggleVisBtn');
    toggleBtn?.addEventListener(
      'click',
      () => {
        this._visible = !this._visible;
        inputEl.type = this._visible ? 'text' : 'password';
        toggleBtn.textContent = this._visible ? 'Hide' : 'Show';
      },
      { signal }
    );
    const genBtn = root.getElementById('genBtn');
    genBtn?.addEventListener(
      'click',
      () => {
        const words = samplePassphraseWords(4);
        this.value = words.join('-');
      },
      { signal }
    );
    const applyTipBtn = root.getElementById('applyTipBtn');
    applyTipBtn?.addEventListener(
      'click',
      () => {
        if (this._lastSuggestion) {
          this.value = this._lastSuggestion.newPassword;
        }
      },
      { signal }
    );
  }
  _evaluate() {
    const root = this.shadowRoot;
    if (!root || !this._inputEl) return;
    const sol = solvePasswordMDL(this._value, this._attackerConfig, this._context, 3);
    const suggestions = computeCounterfactuals(
      this._value,
      this._attackerConfig,
      this._context,
      sol
    );
    const crack = formatCrackTime(sol.honestBits);
    const minBits = Number.parseFloat(this.getAttribute('min-bits') ?? '50');
    const threshold = Number.isFinite(minBits) ? minBits : 50;
    const honestBitsEl = root.getElementById('honestBitsText');
    const naiveBitsEl = root.getElementById('naiveBitsText');
    const honestBar = root.getElementById('honestBar');
    const naiveBar = root.getElementById('naiveBar');
    const crackBadge = root.getElementById('crackBadge');
    const miniRibbon = root.getElementById('miniRibbon');
    const tipBox = root.getElementById('tipBox');
    const tipText = root.getElementById('tipText');
    if (honestBitsEl) honestBitsEl.textContent = `${sol.honestBits.toFixed(1)} bits`;
    if (naiveBitsEl) {
      naiveBitsEl.textContent = `Naive: ${sol.naiveBits.toFixed(1)}b (Tax: -${sol.taxBits.toFixed(1)}b / ${sol.taxPercent}%)`;
    }
    const scaleMax = Math.max(100, sol.naiveBits * 1.05);
    if (honestBar) {
      honestBar.style.width = `${Math.min(100, (sol.honestBits / scaleMax) * 100)}%`;
      honestBar.setAttribute('data-tier', crack.tier);
    }
    if (naiveBar) {
      naiveBar.style.width = `${Math.min(100, (sol.naiveBits / scaleMax) * 100)}%`;
    }
    if (crackBadge) {
      crackBadge.textContent = crack.label;
      crackBadge.setAttribute('data-tier', crack.tier);
    }
    if (miniRibbon) {
      if (this.getAttribute('show-ribbon') !== 'false') {
        miniRibbon.innerHTML = sol.optimal.segments
          .map(
            (seg) => `
          <span class="hpi-pill" data-cat="${seg.category}" title="${escapeHtml(seg.summary)}">
            <span>${escapeHtml(seg.token)}</span>
            <span class="hpi-pill-bits">${seg.totalSegmentBits.toFixed(1)}b</span>
          </span>
        `
          )
          .join('');
      } else {
        miniRibbon.innerHTML = '';
      }
    }
    const topSuggestion = suggestions[0] ?? null;
    this._lastSuggestion = topSuggestion;
    if (tipBox && tipText) {
      if (topSuggestion) {
        tipBox.style.display = 'flex';
        tipText.textContent = `${topSuggestion.title} (+${topSuggestion.deltaBits.toFixed(1)} bits)`;
      } else {
        tipBox.style.display = 'none';
      }
    }
    const detail = {
      honestBits: sol.honestBits,
      naiveBits: sol.naiveBits,
      taxBits: sol.taxBits,
      taxPercent: sol.taxPercent,
      isStrong: sol.honestBits >= threshold,
      crackTime: crack,
      derivation: sol.optimal,
      recommendation: topSuggestion,
    };
    this._lastDetail = detail;
    log.debug('Evaluated component input', {
      inputLength: this._value.length,
      honestBits: Number(sol.honestBits.toFixed(2)),
      naiveBits: Number(sol.naiveBits.toFixed(2)),
      segments: sol.optimal.segments.length,
    });
    this.dispatchEvent(
      new CustomEvent('entropy-change', {
        bubbles: true,
        composed: true,
        detail,
      })
    );
  }
};
function defineHonestPasswordInput(tagName = 'honest-password-input') {
  if (typeof customElements !== 'undefined' && !customElements.get(tagName)) {
    customElements.define(tagName, HonestPasswordInput);
  }
}
defineHonestPasswordInput();

// Tools/tools/password-entropy/src/embed/index.ts
function mount(container, options = {}) {
  if (options.logLevel) {
    setLogLevel(options.logLevel);
  }
  defineHonestPasswordInput();
  const el = new HonestPasswordInput();
  let currentContext = options.context ?? {};
  let currentConfig = options.attackerConfig ?? {};
  let onChangeCb = options.onChange;
  const applyOptions = (opts) => {
    if (opts.label !== void 0) el.setAttribute('label', opts.label);
    if (opts.placeholder !== void 0) el.setAttribute('placeholder', opts.placeholder);
    if (opts.minBits !== void 0) el.setAttribute('min-bits', String(opts.minBits));
    if (opts.showRibbon !== void 0) el.setAttribute('show-ribbon', String(opts.showRibbon));
    if (opts.theme !== void 0) el.setAttribute('theme', opts.theme);
    if (opts.context !== void 0) {
      currentContext = opts.context;
      el.context = opts.context;
    }
    if (opts.attackerConfig !== void 0) {
      currentConfig = opts.attackerConfig;
      el.attackerConfig = opts.attackerConfig;
    }
    if (opts.value !== void 0) el.value = opts.value;
    if (opts.onChange !== void 0) onChangeCb = opts.onChange;
  };
  const listener = (event) => {
    const detail = event.detail;
    onChangeCb?.(detail);
  };
  el.addEventListener('entropy-change', listener);
  applyOptions(options);
  container.appendChild(el);
  return {
    element: el,
    update: applyOptions,
    getState: () => el.getState(),
    evaluate: (password) => solvePasswordMDL(password, currentConfig, currentContext),
    destroy: () => {
      el.removeEventListener('entropy-change', listener);
      el.remove();
    },
  };
}
export {
  DEFAULT_ATTACKER_CONFIG,
  EFFECTIVE_DICT_SIZE,
  HonestPasswordInput,
  KEYBOARD_LAYOUTS,
  L33T_SUBSTITUTIONS,
  MAX_EVALUATED_LENGTH,
  UNIFORM_DICT_COST,
  analyzeKeyboardWalk,
  buildPiiDictionary,
  buildSpanLattice,
  combinationCost,
  computeCounterfactuals,
  computeNaiveEntropy,
  defineHonestPasswordInput,
  detectCharacterPool,
  eliasDeltaCost,
  eliasGammaCost,
  expandInverseL33t,
  formatCrackTime,
  getCharClass,
  getCorpusCharCost,
  getLogLevel,
  getStepDirection,
  getTopDictionaryWords,
  getTransitionCost,
  getZipfWordCost,
  log2,
  lookupWord,
  mount,
  roundBits,
  samplePassphraseWords,
  setLogLevel,
  shannonCost,
  solvePasswordMDL,
};
