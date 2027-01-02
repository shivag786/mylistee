import type { LineKey } from './engine/lootGame'
import type { LootLanguage } from './types'

/** Every word of the game, in both languages. Shown as it is; what is heard stays Hindi. */
interface LootWords {
  name: string
  cardTitle: string
  cardLine: string
  play: string
  intro: string
  steps: [string, string, string]
  camera: string
  cameraNote: string
  noCamera: string
  cameraOff: string
  loading: string
  level: (n: number) => string
  seconds: (n: number) => string
  hints: [string, string, string, string]
  /** While nobody is in sight. */
  turnPhone: string
  swipe: string
  lines: Record<LineKey, string>
  bang: string
  empty: string
  found: string
  inARow: (n: number) => string
  tapPot: string
  cracks: [string, string]
  wonTitle: string
  lostTitle: string
  wonLine: (seconds: number) => string
  lostLine: (caught: number) => string
  trial: string
  again: string
  menu: string
  sound: string
  close: string
  otherLanguage: string
  canvas: string
  pot: string
}

export const LOOT_WORDS: Record<LootLanguage, LootWords> = {
  hi: {
    name: 'Listee Loot',
    cardTitle: 'समोसा भाग गया!',
    cardLine: '1 मिनट में पकड़कर दिखाओ',
    play: 'खेलो',
    intro: 'दुकान से भागकर आपके चारों तरफ़ छिप गए हैं। 1 मिनट में ढूँढो और थाली मारो।',
    steps: ['फ़ोन घुमाओ या उँगली से सरकाओ, आवाज़ की तरफ़ ढूँढो', 'पेटी, मटके या ठेले के पीछे से झाँकेंगे', 'जहाँ छुओ, थाली वहीं जाएगी'],
    camera: 'अपने कैमरे में खेलो',
    cameraNote: 'कैमरे की तस्वीर आपके फ़ोन में ही रहती है, कहीं नहीं जाती।',
    noCamera: 'बिना कैमरे के खेलो',
    cameraOff: 'कैमरा नहीं खुला, इसलिए गली में खेल रहे हैं।',
    loading: 'खुल रहा है…',
    level: (n) => `Level ${n} / 4`,
    seconds: (n) => `${n} सेकंड`,
    hints: ['झाँके, तब मारो', 'नीचे आए, तब मारो', 'दोनों पर एक थाली', 'गाड़ी पर दो बार'],
    lines: {
      'samosa-call': 'ढूँढो मुझे!',
      'samosa-found': 'अरे! ढूँढ लिया?',
      'samosa-tease': 'पकड़ो ना! डर गए?',
      'samosa-miss': 'हा हा! निशाना देखो!',
      'samosa-hit': 'अरे बाप रे!',
      'chai-call': 'गरम चाय! इधर हूँ!',
      'chai-found': 'ओ हो! दिख गई क्या?',
      'chai-tease': 'गरम हूँ, छू के दिखाओ!',
      'chai-miss': 'टाटा! फिर कोशिश करो!',
      'chai-hit': 'हाय! मेरी चाय गिर गई!',
      'burger-call': 'भूख लगी है? आ जाओ!',
      'burger-found': 'पकड़े गए! भागो!',
      'burger-tease': 'इतना बड़ा हूँ, फिर भी नहीं दिखा?',
      'burger-miss': 'बाल-बाल बचे!',
      'burger-hit': 'मेरा पनीर निकल गया!',
      'pair-call': 'चुप! हाथ मत छोड़ना!',
      'car-call': 'Seat belt लगाओ! भागो!',
      'car-wobble': 'अरे, संभालो!',
      'car-hit': 'उतरो, उतरो!',
    },
    turnPhone: 'फ़ोन घुमाकर ढूँढो',
    swipe: 'सरकाकर ढूँढो',
    bang: 'धम!',
    empty: 'खाली!',
    found: 'मिल गया!',
    inARow: (n) => `लगातार ${n}!`,
    tapPot: 'मटके को 3 बार ठोको',
    cracks: ['दरार आ गई!', 'बस एक और!'],
    wonTitle: 'सब पकड़े गए!',
    lostTitle: 'समय पूरा हो गया',
    wonLine: (s) => `आपने सबको ${s} सेकंड में गिराया।`,
    lostLine: (n) => (n === 0 ? 'इस बार सब बच निकले।' : `आपने ${n} को गिराया, बाकी भाग गए।`),
    trial: 'यह सिर्फ़ trial है, इसमें इनाम नहीं मिलता।',
    again: 'फिर खेलो',
    menu: 'मेन्यू देखो',
    sound: 'आवाज़',
    close: 'खेल बंद करो',
    otherLanguage: 'English',
    canvas: 'चारों तरफ़ छिपे हुए समोसा, चाय और बर्गर। बाएँ और दाएँ तीर से घूमो। Space से आवाज़ की तरफ़ मुड़ो और थाली चलाओ।',
    pot: 'मटका ठोको',
  },
  en: {
    name: 'Listee Loot',
    cardTitle: 'The samosa ran away!',
    cardLine: 'Can you catch it in 1 minute?',
    play: 'Play',
    intro: 'They ran from the shop and hid all around you. Find them in 1 minute and throw the plate.',
    steps: ['Turn your phone or swipe, and follow the voice', 'They peek out from behind crates, pots and carts', 'The plate flies where you tap'],
    camera: 'Play in my camera',
    cameraNote: 'The camera picture stays on your phone. It is never sent.',
    noCamera: 'Play without camera',
    cameraOff: 'The camera did not open, so we play in the street.',
    loading: 'Opening…',
    level: (n) => `Level ${n} / 4`,
    seconds: (n) => `${n} seconds`,
    hints: ['Throw when it peeks', 'Throw when it lands', 'One plate for both', 'Hit the car twice'],
    lines: {
      'samosa-call': 'Come and find me!',
      'samosa-found': 'Hey! You found me?',
      'samosa-tease': 'Catch me! Scared?',
      'samosa-miss': 'Ha ha! Nice aim!',
      'samosa-hit': 'Oh no!',
      'chai-call': 'Hot chai! Over here!',
      'chai-found': 'Oops! Can you see me?',
      'chai-tease': 'I’m hot, try to touch me!',
      'chai-miss': 'Ta-ta! Try again!',
      'chai-hit': 'Oh no, my tea spilled!',
      'burger-call': 'Hungry? Come and get me!',
      'burger-found': 'Busted! Run!',
      'burger-tease': 'I’m this big and you missed me?',
      'burger-miss': 'That was close!',
      'burger-hit': 'There goes my cheese!',
      'pair-call': 'Shh! Don’t let go of my hand!',
      'car-call': 'Seat belts on! Go!',
      'car-wobble': 'Whoa, hold on!',
      'car-hit': 'Get out, get out!',
    },
    turnPhone: 'Turn to find them',
    swipe: 'Swipe to find them',
    bang: 'BAM!',
    empty: 'Empty!',
    found: 'Found!',
    inARow: (n) => `${n} in a row!`,
    tapPot: 'Tap the pot 3 times',
    cracks: ['It cracked!', 'One more!'],
    wonTitle: 'You caught them all!',
    lostTitle: 'Time is up',
    wonLine: (s) => `All of them down in ${s} seconds.`,
    lostLine: (n) => (n === 0 ? 'They all got away this time.' : `You knocked down ${n}. The rest got away.`),
    trial: 'This is only a trial. It gives no prize.',
    again: 'Play again',
    menu: 'See the menu',
    sound: 'Sound',
    close: 'Close the game',
    otherLanguage: 'हिंदी',
    canvas: 'A samosa, a chai and a burger hide all around you. The left and right arrows turn. Space turns to the voice and throws.',
    pot: 'Tap the pot',
  },
}
