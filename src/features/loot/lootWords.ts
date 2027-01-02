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
  lines: Record<LineKey, string>
  bang: string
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
    intro: 'दुकान से चार भाग निकले हैं। 1 मिनट है, थाली मारकर सबको गिराओ।',
    steps: ['जहाँ छुओ, थाली वहीं जाएगी', 'समोसा रुककर चिढ़ाए, तब मारो', 'चाय कूदती है, नीचे आए तब मारो'],
    camera: 'अपने कैमरे में खेलो',
    cameraNote: 'कैमरे की तस्वीर आपके फ़ोन में ही रहती है, कहीं नहीं जाती।',
    noCamera: 'बिना कैमरे के खेलो',
    cameraOff: 'कैमरा नहीं खुला, इसलिए गली में खेल रहे हैं।',
    loading: 'खुल रहा है…',
    level: (n) => `Level ${n} / 4`,
    seconds: (n) => `${n} सेकंड`,
    hints: ['रुके, तब मारो', 'नीचे आए, तब मारो', 'दोनों पर एक थाली', 'दो बार मारो'],
    lines: {
      'samosa-start': 'मुझे कौन पकड़ेगा?',
      'samosa-tease': 'पकड़ो ना! डर गए?',
      'samosa-miss': 'हा हा! निशाना देखो!',
      'samosa-near': 'बाल-बाल बचे!',
      'samosa-hit': 'अरे बाप रे!',
      'pair-start': 'हाथ मत छोड़ना!',
      'chai-start': 'गरम हूँ, हटो!',
      'chai-hit': 'हाय! मेरी चाय गिर गई!',
      'chai-escape': 'टाटा! फिर कोशिश करो!',
      'burger-start': 'Seat belt लगाओ!',
      'burger-wobble': 'अरे, संभालो!',
      'burger-hit': 'उतरो, उतरो!',
    },
    bang: 'धम!',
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
    canvas: 'भागते हुए समोसा, चाय और बर्गर। जहाँ छुओ थाली वहीं जाएगी। Space दबाने से भी थाली चलती है।',
    pot: 'मटका ठोको',
  },
  en: {
    name: 'Listee Loot',
    cardTitle: 'The samosa ran away!',
    cardLine: 'Can you catch it in 1 minute?',
    play: 'Play',
    intro: 'Four of them broke out of the shop. You have 1 minute to knock them down with a plate.',
    steps: ['The plate flies where you tap', 'The samosa stops to tease you: throw then', 'The chai jumps: throw when it lands'],
    camera: 'Play in my camera',
    cameraNote: 'The camera picture stays on your phone. It is never sent.',
    noCamera: 'Play without camera',
    cameraOff: 'The camera did not open, so we play in the street.',
    loading: 'Opening…',
    level: (n) => `Level ${n} / 4`,
    seconds: (n) => `${n} seconds`,
    hints: ['Throw when it stops', 'Throw when it lands', 'One plate for both', 'Hit it twice'],
    lines: {
      'samosa-start': 'Who can catch me?',
      'samosa-tease': 'Catch me! Scared?',
      'samosa-miss': 'Ha ha! Nice aim!',
      'samosa-near': 'That was close!',
      'samosa-hit': 'Oh no!',
      'pair-start': 'Don’t let go of my hand!',
      'chai-start': 'I’m hot, move!',
      'chai-hit': 'Oh no, my tea spilled!',
      'chai-escape': 'Ta-ta! Try again!',
      'burger-start': 'Seat belts on!',
      'burger-wobble': 'Whoa, hold on!',
      'burger-hit': 'Get out, get out!',
    },
    bang: 'BAM!',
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
    canvas: 'A samosa, a chai and a burger running away. The plate flies where you tap. Space throws it too.',
    pot: 'Tap the pot',
  },
}
