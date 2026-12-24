// Фільтрація повідомлень чату.

'use strict';
// Спільна детермінована модерація тексту без зовнішніх запитів і необроблених журналів чату.
const chatModeration = (() => {
  const policy = {
    'version': 1,
    'maxLength': 160,
    'minIntervalMs': 2000,
    'windowMs': 15000,
    'maxMessages': 5,
    'duplicateMs': 30000,
    'violationWindowMs': 60000,
    'muteMs': 30000,
    'maxViolations': 3,
    'words': {
      'profanity': [
        'fuck',
        'fucks',
        'fucking',
        'fucked',
        'fucker',
        'fuckers',
        'motherfucker',
        'motherfuckers',
        'fck',
        'fuk',
        'fucc',
        'shit',
        'shits',
        'shitty',
        'bullshit',
        'bitch',
        'bitches',
        'bastard',
        'asshole',
        'assholes',
        'dick',
        'dicks',
        'pussy',
        'cunt',
        'cunts',
        'whore',
        'slut',
        'douchebag',
        'wtf',
        'бля',
        'блять',
        'блядь',
        'блять',
        'сука',
        'суки',
        'сучка',
        'сучки',
        'нахуй',
        'похуй',
        'хуй',
        'хуя',
        'хуе',
        'хуё',
        'хуї',
        'хую',
        'хер',
        'пізда',
        'пизда',
        'піздець',
        'пиздец',
        'пиздюк',
        'єбать',
        'ебать',
        'їбати',
        'йоб',
        'ёб',
        'ебан',
        'єбан',
        'йобаний',
        'ёбаный',
        'ебаный',
        'мудак',
        'мудила',
        'довбойоб',
        'долбоеб',
        'долбоёб',
        'гандон',
        'гондон',
        'підар',
        'пидар',
        'педик',
        'підор',
        'пидор',
        'шлюха',
        'шльондра',
        'курва',
        'хуйло',
        'срака',
        'срач',
        'говно',
        'гівно',
        'suka',
        'blyat',
        'blat',
        'blyad',
        'nahuy',
        'nahui',
        'pizda',
        'pizdec',
        'ebat',
        'yobany',
        'huy',
        'hui',
        'khuy',
        'pidor',
        'mudak',
        'debil',
        'dibil',
        'fck',
        'fcuk',
        'fukc',
        'eblya',
        'хуйню',
        'хрін'
      ],
      'abuse': [
        'idiot',
        'idiots',
        'moron',
        'morons',
        'retard',
        'retarded',
        'imbecile',
        'дебіл',
        'дебил',
        'ідіот',
        'идиот',
        'ідіоти',
        'идиоты',
        'дегенерат',
        'дегенераты',
        'кретин',
        'кретини',
        'кретины',
        'ублюдок',
        'виблядок',
        'мразь',
        'покидьок',
        'падла',
        'тварь',
        'тварюка',
        'негр',
        'ниггер',
        'нігер',
        'nigger',
        'nigga',
        'faggot',
        'fag',
        'kike',
        'chink',
        'spic',
        'tranny',
        'жид',
        'stupid',
        'loser',
        'тупий',
        'тупой',
        'тупица'
      ],
      'sexual': [
        'sex',
        'sexy',
        'porn',
        'porno',
        'pornography',
        'xxx',
        'hentai',
        'nudes',
        'nude',
        'naked',
        'sexting',
        'onlyfans',
        'blowjob',
        'handjob',
        'cunnilingus',
        'masturbate',
        'masturbation',
        'orgasm',
        'dildo',
        'anal',
        'penis',
        'vagina',
        'boobs',
        'tits',
        'cum',
        'semen',
        'horny',
        'rape',
        'rapist',
        'raping',
        'molest',
        'pedophile',
        'pedophilia',
        'grooming',
        'seks',
        'секс',
        'секси',
        'порно',
        'порнуха',
        'порнографія',
        'порнография',
        'хентай',
        'мінет',
        'минет',
        'оргазм',
        'мастурбація',
        'мастурбация',
        'дрочка',
        'дрочити',
        'дрочить',
        'трахаться',
        'трахати',
        'трахнуть',
        'член',
        'вагіна',
        'вагина',
        'сиськи',
        'сіськи',
        'цицьки',
        'педофіл',
        'педофил',
        'педофилия',
        'педофілія',
        'зґвалтування',
        'изнасилование',
        'изнасиловать',
        'ґвалтувати',
        'гвалтувати',
        'насилувати',
        'насиловать',
        'порн',
        'порнушка',
        'pornhub',
        'нюдси',
        'нюдсы',
        'pr0n',
        'prn',
        'сексуальний',
        'сексуальный'
      ],
      'violence': [
        'gore',
        'guro',
        'beheading',
        'dismemberment',
        'dismember',
        'decapitation',
        'decapitate',
        'torture',
        'torturing',
        'lynching',
        'terrorist',
        'terrorism',
        'genocide',
        'самогубство',
        'суицид',
        'суїцид',
        'розчленування',
        'расчленение',
        'расчлененка',
        'розчленити',
        'расчленить',
        'катування',
        'пытки',
        'пытать',
        'тероризм',
        'терроризм',
        'терорист',
        'террорист',
        'геноцид'
      ]
    },
    'stems': {
      'profanity': [
        'motherfuck',
        'fuckin',
        'asshol',
        'bitch',
        'bullshit',
        'пізд',
        'пизд',
        'хуй',
        'хуйн',
        'хує',
        'хуе',
        'хуёв',
        'хуев',
        'бляд',
        'блят',
        'єбан',
        'ебан',
        'йобан',
        'йобнут',
        'ёбан',
        'ёбнут',
        'довбойоб',
        'долбоеб',
        'долбоёб',
        'мудак',
        'мудил',
        'гандон',
        'гондон',
        'підар',
        'пидар',
        'підор',
        'пидор',
        'шлюх',
        'sukabl',
        'blyat',
        'pizd',
        'khuy',
        'nahuy'
      ],
      'abuse': ['nigger', 'faggot', 'дебіл', 'дебил', 'ідіот', 'идиот', 'ублюд', 'вибляд', 'дегенерат'],
      'sexual': [
        'pornograph',
        'masturbat',
        'pedophil',
        'зґвалту',
        'згвалту',
        'изнасил',
        'ґвалту',
        'гвалту',
        'педофіл',
        'педофил',
        'мастурб',
        'порнограф'
      ],
      'violence': ['розчлен', 'расчлен', 'dismember', 'decapitat', 'terroris', 'террорис', 'терорис']
    },
    'phrases': {
      'threat': [
        'kill yourself',
        'go kill yourself',
        'go die',
        'end your life',
        'hang yourself',
        'kill you irl',
        'kill you in real life',
        'find your address',
        'find where you live',
        'i know where you live',
        'shoot you in real life',
        'hurt your family',
        'murder your family',
        'rape you',
        'вбий себе',
        'убей себя',
        'іди повісься',
        'иди повесься',
        'здохни',
        'сдохни',
        'піди здохни',
        'иди сдохни',
        'вбю тебе в реалі',
        'убью тебя в реале',
        'убью тебя в реальной жизни',
        'вбю твою сімю',
        'убью твою семью',
        'знайду твою адресу',
        'найду твой адрес',
        'знаю де ти живеш',
        'знаю где ты живешь',
        'пожелание смерти',
        'kys',
        'kill urself',
        'go kys',
        'go commit suicide',
        'вбю тебе в реальному житті',
        'я тебе знайду і вбю',
        'я тебя найду и убью',
        'kill your self',
        'i will kill you',
        'i’ll kill you',
        'i ll kill you',
        'i am going to kill you',
        'i am going to hurt you',
        'i will murder you',
        'я тебе вб’ю',
        'я вб’ю тебе',
        'я тебя убью',
        'я убью тебя',
        'знайду і вб’ю',
        'найду и убью'
      ],
      'sexual': [
        'send nudes',
        'send nude',
        'send naked pics',
        'show me your body',
        'send me nude pics',
        'sex chat',
        'sexual roleplay',
        'child porn',
        'send feet pics',
        'скинь нюдси',
        'скинь голі фото',
        'скинь голые фото',
        'покажи тіло',
        'покажи тело',
        'покажи грудь',
        'покажи груди',
        'пошли нюдсы'
      ],
      'abuse': [
        'white power',
        'heil hitler',
        'sieg heil',
        'death to jews',
        'смерть євреям',
        'смерть евреям',
        'смерть українцям',
        'смерть украинцам',
        'смерть росіянам',
        'смерть русским'
      ]
    }
  };
  const cyr = {
    'а': 'a',
    'б': 'b',
    'в': 'v',
    'г': 'g',
    'ґ': 'g',
    'д': 'd',
    'е': 'e',
    'є': 'ye',
    'ж': 'zh',
    'з': 'z',
    'и': 'i',
    'і': 'i',
    'ї': 'i',
    'й': 'i',
    'к': 'k',
    'л': 'l',
    'м': 'm',
    'н': 'n',
    'о': 'o',
    'п': 'p',
    'р': 'r',
    'с': 's',
    'т': 't',
    'у': 'u',
    'ф': 'f',
    'х': 'kh',
    'ц': 'ts',
    'ч': 'ch',
    'ш': 'sh',
    'щ': 'shch',
    'ъ': '',
    'ы': 'y',
    'ь': '',
    'э': 'e',
    'ю': 'yu',
    'я': 'ya',
    'ё': 'e'
  };
  const visual = { ...cyr, 'в': 'b', 'н': 'h', 'р': 'p', 'с': 'c', 'у': 'y', 'х': 'x' };
  const greek = {
    'α': 'a',
    'β': 'b',
    'ε': 'e',
    'ι': 'i',
    'κ': 'k',
    'μ': 'm',
    'ν': 'v',
    'ο': 'o',
    'ρ': 'p',
    'τ': 't',
    'υ': 'u',
    'χ': 'x',
    'ζ': 'z',
    'σ': 's',
    'ς': 's'
  };
  const leet = {
    '0': 'o',
    '1': 'i',
    '3': 'e',
    '4': 'a',
    '5': 's',
    '7': 't',
    '8': 'b',
    '9': 'g',
    '@': 'a',
    '$': 's'
  };
  const clean = (s) =>
    s
      .normalize('NFKC')
      .replace(/[\p{Cf}\p{Cc}]/gu, (c) => (/\s/u.test(c) ? ' ' : ''))
      .replace(/\s+/gu, ' ')
      .trim();
  const norm = (s, map) =>
    Array.from(
      s
        .normalize('NFKD')
        .toLowerCase()
        .replace(/[\p{M}\p{Cf}]/gu, ''),
      (c) => map[c] ?? greek[c] ?? leet[c] ?? c
    )
      .join('')
      .replace(/[^a-z0-9]+/g, ' ')
      .trim();
  const forms = (s) => [...new Set([norm(s, cyr), norm(s, visual)])];
  const exact = new Map(),
    stems = new Map(),
    phrases = new Map();
  for (const [source, target] of [
    [policy.words, exact],
    [policy.stems, stems],
    [policy.phrases, phrases]
  ])
    for (const [category, entries] of Object.entries(source))
      for (const entry of entries) for (const f of forms(entry)) if (f) target.set(f, category);
  const compactPhrases = new Map([...phrases].map(([p, r]) => [p.replace(/ /g, ''), r]));
  const squash = (s) => s.replace(/(.)\1{2,}/g, '$1');
  function tokenReason(token, joined = false, allSingles = false) {
    if (!token) return null;
    if (exact.has(token) && (!joined || token.length >= 4 || (allSingles && token.length >= 3)))
      return exact.get(token);
    if (phrases.has(token) && (!joined || token.length >= 4 || (allSingles && token.length >= 3)))
      return phrases.get(token);
    for (const [stem, reason] of stems)
      if (token.startsWith(stem) && (!joined || (allSingles && stem.length >= 4))) return reason;
    return null;
  }
  function contentReason(text) {
    const low = text.toLowerCase();
    if (
      /(?:https?\s*:\s*[\\/]|www\s*\.|(?:discord\s*\.\s*gg|t\s*\.\s*me|bit\s*\.\s*ly)\b|\b[a-z0-9.-]+\s*\.\s*(?:com|net|org|ru|ua|io|gg)\b|[\w.+-]+\s*@\s*[\w.-]+\.[a-z]{2,})/iu.test(
        low
      )
    )
      return 'links';
    if (/(?:\+?\d[\s().-]*){7,}/u.test(low)) return 'links';
    if (
      /(?:\bf[\s*._-]{1,5}(?:ck|k)\b|\bs[\s*._-]{1,5}(?:ex|x)\b|\bp[\s*._-]{1,5}rn\b|\bh[\s*._-]{1,5}y\b)/iu.test(
        low
      )
    )
      return 'profanity';
    if (
      /(?:^|[^\p{L}\p{N}])(?:[хx][*._-]{1,5}[йиіїi]|[сc][*._-]{1,5}[кk][аa]|[пn][*._-]{1,5}[зz][дd][аa]|[бb][лl][*._-]{1,5}[тt][ьb]?|[пn][*._-]{1,5}[рp][нh][оo]|[сc][*._-]{1,5}[кk][сc])(?=$|[^\p{L}\p{N}])/iu.test(
        low
      )
    )
      return 'profanity';
    for (const f of forms(text)) {
      for (const variant of new Set([f, squash(f)])) {
        const words = variant.split(' ').filter(Boolean);
        for (const word of words) {
          const reason = tokenReason(word);
          if (reason) return reason;
        }
        const spaced = ' ' + variant + ' ';
        for (const [phrase, reason] of phrases) if (spaced.includes(' ' + phrase + ' ')) return reason;
        // Виявляємо літери, розділені пробілами чи пунктуацією, не сприймаючи звичайні тактичні фрази або частини інших слів як лайку.
        for (let i = 0; i < words.length; i++) {
          let combined = words[i],
            singles = words[i].length === 1 ? 1 : 0;
          for (let j = i + 1; j < Math.min(words.length, i + 20); j++) {
            if (words[j].length === 1) singles++;
            combined += words[j];
            if (combined.length > 32) break;
            if (!singles) continue;
            const reason = tokenReason(combined, true, singles === j - i + 1) || compactPhrases.get(combined);
            if (reason) return reason;
          }
        }
      }
    }
    return null;
  }
  function inspect(raw, options = {}) {
    if (typeof raw !== 'string') return { ok: false, reason: 'invalid' };
    const limit = options.maxLength ?? policy.maxLength;
    if (Array.from(raw).length > limit || raw.length > limit * 2) return { ok: false, reason: 'length' };
    const text = clean(raw);
    if (!text) return { ok: false, reason: 'empty' };
    if (!options.label) {
      if (/([^\s])\1{9,}/iu.test(text) || /(\b[^\s]+)(?:\s+\1){4,}/iu.test(text))
        return { ok: false, reason: 'spam' };
    }
    const reason = contentReason(text);
    if (reason) return { ok: false, reason };
    return { ok: true, text };
  }
  function fingerprint(text) {
    return forms(text)[0].replace(/\s/g, '') || text.toLowerCase().replace(/\s/g, '');
  }
  function gate() {
    return { times: [], recent: [], violations: [], muteUntil: 0 };
  }
  function submit(state, raw, now) {
    if (!Number.isFinite(now)) now = 0;
    if (now < state.muteUntil)
      return { ok: false, reason: 'muted', waitMs: Math.ceil(state.muteUntil - now) };
    state.times = state.times.filter((t) => now - t < policy.windowMs);
    const wait = Math.max(
      0,
      state.times.length ? policy.minIntervalMs - (now - state.times.at(-1)) : 0,
      state.times.length >= policy.maxMessages ? policy.windowMs - (now - state.times[0]) : 0
    );
    if (wait > 0) return { ok: false, reason: 'rate', waitMs: Math.ceil(wait) };
    state.times.push(now);
    const result = inspect(raw);
    state.recent = state.recent.filter((x) => now - x.at < policy.duplicateMs);
    const id = result.ok ? fingerprint(result.text) : '';
    if (result.ok && state.recent.some((x) => x.id === id))
      return {
        ok: false,
        reason: 'duplicate',
        waitMs: Math.ceil(policy.duplicateMs - (now - state.recent.find((x) => x.id === id).at))
      };
    if (!result.ok && result.reason !== 'empty') {
      state.violations = state.violations.filter((t) => now - t < policy.violationWindowMs);
      state.violations.push(now);
      if (state.violations.length >= policy.maxViolations) {
        state.muteUntil = now + policy.muteMs;
        state.violations = [];
        return { ok: false, reason: 'muted', waitMs: policy.muteMs };
      }
    }
    if (result.ok) state.recent.push({ id, at: now });
    return result;
  }
  function label(value, fallback = 'Player', limit = 48) {
    const r = inspect(value, { label: true, maxLength: limit });
    return r.ok ? r.text : fallback;
  }
  return Object.freeze({ inspect, gate, submit, label, version: policy.version });
})();
if (typeof module === 'object' && module.exports) module.exports = chatModeration;
