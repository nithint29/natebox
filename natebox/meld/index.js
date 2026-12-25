import { randomInt, randomUUID } from 'node:crypto'

const deck = [
  'The doorbell rings. Which delivery would make your day?|A baby dragon|A year of pizza|A mystery suitcase|A robot butler',
  'Which tiny superpower would you keep forever?|Find lost things|Skip every line|Perfect hair|Always pick ripe fruit',
  'You have to haunt one place. Where do you live?|A movie theater|A fancy hotel|A pirate ship|A water park',
  'Which family rule would you pass as president?|Dessert first|Friday karaoke|No alarm clocks|Everyone gets a pet',
  'Your pet can talk for one minute. What do you ask?|Who is your favorite?|What do you dream about?|What have you seen?|Why the zoomies?',
  'What would get you kicked off a space mission?|Eating all the snacks|Pressing a red button|Befriending aliens|Sleeping through launch',
  'Which room would you add to the house?|Indoor beach|Secret library|Trampoline room|Private arcade',
  'Which would you enter with zero practice?|Dance battle|Cake contest|Spelling bee|Obstacle race',
  'What would you bring to a deserted island?|A hammock|A fishing rod|A very chatty parrot|A giant mirror',
  'You can pause time for an hour. What comes first?|Nap|Pull a prank|Explore a museum|Finish my to-do list',
  'Which sound should play when you walk into a room?|Thunder|Wild applause|A duck quack|A trumpet fanfare',
  'Which food deserves its own holiday?|Tacos|Pancakes|Dumplings|Ice cream',
  'You wake up invisible. Where do you go?|Back to bed|Backstage at a concert|The family kitchen|A magician’s show',
  'Which animal would you race to school or work?|Giant snail|Flying turtle|Roller-skating bear|Turbo chicken',
  'What would you name a family spaceship?|The Leftover|Cosmic Chaos|Are We There Yet?|The Big Cheese',
  'Which weird job would you take for a day?|Mattress tester|Penguin stylist|Slide inspector|Fortune cookie writer',
  'Which vacation mishap sounds most like you?|Wrong suitcase|Missed flight|Lost sunglasses|Accidental 10-mile hike',
  'A wizard curses you for a week. Pick your curse.|Speak in rhyme|Hiccup bubbles|Squeaky footsteps|Glow in the dark',
  'Which world record would you chase?|Tallest sandwich|Longest laugh|Most socks worn|Fastest puzzle',
  'You get a magic pocket. What is always inside?|Exact change|Warm cookies|A phone charger|A fresh pair of socks',
  'Where would you build a secret clubhouse?|Underwater dome|Giant tree|Inside a volcano|Above the clouds',
  'Which talent would you download instantly?|Speak every language|Paint portraits|Play any instrument|Do backflips',
  'What is your role in a family detective agency?|Master of disguise|Clue collector|Getaway driver|Snack coordinator',
  'What would you most hate to give up for a month?|Music|Sweets|Hot showers|The internet',
  'Choose a new way to get around town.|Zip line|Jetpack|Magic carpet|Lazy river',
  'Which surprise would you actually enjoy?|A huge party|A quiet day off|A mystery road trip|A home makeover',
  'What would you do with a clone for a day?|Send it on errands|Swap places for fun|Play doubles|Debate myself',
  'What would you put on a family flag?|A couch|A lion|A lightning bolt|A fork and spoon',
  'Which event would you rewind to watch again?|A family trip|A hilarious fail|A big win|My first steps',
  'You own a theme park. What is the big attraction?|A backward coaster|A haunted maze|A chocolate river|A dinosaur safari',
  'Which ridiculous hat would you wear all day?|Tiny umbrella|Fruit basket|Glitter crown|Live kitten',
  'Which would you teach a class on?|Bargain hunting|Making excuses|Perfect naps|Winning arguments',
].map(line => line.split('|'))

export function create() {
  const cards = deck.slice()
  for (let i = cards.length - 1; i > 0; i--) {
    const j = randomInt(i + 1)
    ;[cards[i], cards[j]] = [cards[j], cards[i]]
  }
  return { cards, round: 0 }
}

export function deal(s, online) {
  if (!s.round) {
    if (online.length < 3 || online.length > 16) throw Error('Connect 3–16 players.')
    s.team = online.map(({id,name}) => ({ id, name, score: 0 }))
  } else if (!s.revealed) {
    const connected = online.filter(p => s.team.some(t => t.id === p.id))
    if (connected.some(p => !s.votes.has(p.id)) && connected.some(p => p.id === s.star))
      throw Error('Waiting for connected players.')
    return reveal(s)
  }
  if (s.round >= s.team.length * 2) throw Error('Game over.')
  s.star = s.team[s.round % s.team.length].id
  s.round++
  s.key = randomUUID()
  s.points = s.round > s.team.length ? 2 : 1
  s.votes = new Map()
  s.revealed = false
}

function reveal(s) {
  s.revealed = true
  const answer = s.votes.get(s.star)
  for (const p of s.team) {
    p.gain = answer !== undefined && p.id !== s.star && s.votes.get(p.id) === answer ? s.points : 0
    p.score += p.gain
  }
}

export function act(s, id, {key, pick}) {
  if (s.revealed || key !== s.key || !s.team.some(p => p.id === id) ||
      s.votes.has(id) || !Number.isInteger(pick) || pick < 0 || pick > 3)
    throw Error('This choice is unavailable.')
  s.votes.set(id, pick)
  if (s.votes.size === s.team.length) reveal(s)
}

export function view(s, id) {
  const { round, key, star, points, revealed } = s
  const [question, ...options] = s.cards[round - 1]
  return { round, key, star, points, revealed, question, options,
    team: s.team.map(p => ({
      id: p.id, name: p.name, score: p.score, locked: s.votes.has(p.id),
      gain: revealed ? p.gain : 0,
      pick: revealed || id === p.id ? s.votes.get(p.id) : undefined,
    })),
  }
}
