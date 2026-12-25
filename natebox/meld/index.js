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
  'Everyone is ready to leave. What do you run back for?|My phone|A jacket|A snack|One last bathroom trip',
  'What gives away that you’re trying not to laugh?|My shoulders shake|I look at the ceiling|I snort|I leave the room',
  'Which job do you take on a family road trip?|Driver|DJ|Navigator|Backseat napper',
  'You get the family group chat buzzing. What did you send?|An old photo|A terrible pun|A dinner invitation|A video of an animal',
  'Which of your possessions could open its own museum?|Shoes|Mugs|Cables|Half-filled notebooks',
  'Where do you stand in a group photo?|Front and center|Hidden in the back|On the very edge|Behind the camera',
  'Which phrase would your family put on your T-shirt?|I’m almost ready|Let’s get food|I told you so|Where’s my phone?',
  'What do you do when a board game rule is unclear?|Read the rulebook|Call a vote|Make up a rule|Ask whoever is winning',
  'How would your family know you’re in a great mood?|I sing|I cook for everyone|I start teasing people|I give out hugs',
  'What would you rescue from a family yard sale?|An old toy|A favorite chair|The photo albums|A lucky outfit',
  'What do you do when the doorbell rings unexpectedly?|Peek through a window|Open the door|Send someone else|Freeze until they leave',
  'Which chore would you trade for all the others?|Washing dishes|Folding laundry|Vacuuming|Taking out the trash',
  'You walk into a room and forget why. What next?|Retrace my steps|Ask someone|Start a different task|Stand there until I remember',
  'What do you notice first in someone else’s home?|The smell|The pets|The decorations|Where I can sit',
  'Which part of a party do you enjoy most?|Setting up|Meeting people|Playing games|Talking after everyone leaves',
  'How do you react when someone starts telling your story wrong?|Correct every detail|Give them a look|Let it slide|Make it even wilder',
  'You have the house to yourself. What happens first?|Music goes up|Pajamas go on|I raid the fridge|I enjoy the silence',
  'Which bite of a brownie do you want?|Chewy corner|Gooey middle|Crispy edge|The batter on the spoon',
  'One fry is left on the plate. What’s your move?|Take it|Offer it around|Split it|Wait for someone to insist',
  'Which pizza opinion would you defend at dinner?|Pineapple belongs|Crust is the best part|Cold pizza wins|More cheese, always',
  'What’s your strategy at a huge buffet?|Scout every dish|Go straight for favorites|Try a bit of everything|Find dessert first',
  'You can smell something baking downstairs. What do you hope it is?|Fresh bread|Cinnamon rolls|Garlic knots|Apple pie',
  'How do you eat a sandwich cut into triangles?|Point first|Crust first|Big bite in the middle|Stack both halves',
  'A restaurant gets your order wrong. What do you do?|Ask for a swap|Try the new dish|Trade with family|Let someone else speak up',
  'Which snack disappears fastest during a movie?|Buttery popcorn|Sour candy|Nachos|Chocolate',
  'What makes a breakfast feel fancy to you?|Fresh juice|A stack of waffles|Breakfast in bed|Someone else cleaning up',
  'You have to invent a new ice cream flavor. What’s the base?|Sweet corn|Spiced tea|Toasted marshmallow|Salty pretzel',
  'What’s the best part of a birthday cake?|The frosting|The filling|The sponge|The chocolate decorations',
  'Which dinner would you happily eat for breakfast?|Leftover noodles|Curry and rice|Grilled cheese|A loaded burrito',
  'The family is cooking together. Where do you belong?|At the stove|Chopping vegetables|Tasting everything|Keeping everyone company',
  'Which food should be crunchy every time?|Fries|Cookies|Peanut butter|Toast',
  'Pick a dip for a bottomless basket of chips.|Salsa|Guacamole|Melted cheese|Onion dip',
  'What’s your approach to a spicy dish?|Ask for extra heat|Take one brave bite|Keep yogurt nearby|Order something mild',
  'Which smell would get you out of bed the fastest?|Coffee|Hot pancakes|Something burning|Rain on dry ground',
  'Your flight is delayed three hours. Where will we find you?|At the food court|Browsing the shops|Asleep at the gate|Watching planes take off',
  'What’s the first thing you do at a hotel?|Test the bed|Check the view|Unpack everything|Look for the pool',
  'Which souvenir are you most likely to bring home?|A fridge magnet|A local snack|A rock or shell|Just photos',
  'The family gets lost on a walk. What do you say?|I know a shortcut|Let’s ask someone|This is an adventure|We passed that tree twice',
  'Which outing would you choose on a rainy day?|Aquarium|Bookstore|Bowling alley|Indoor climbing gym',
  'You find a box of childhood stuff. What keeps you busy longest?|Old drawings|School reports|Birthday cards|A toy that still works',
  'A time capsule gets one item from you. What goes in?|A handwritten letter|A family recipe|A snapshot of my room|A list of today’s prices',
  'What would you most like to see from your parents’ childhood?|Their classroom|Their favorite hangout|A family dinner|Their worst haircut',
  'Which tradition would you start this year?|Annual family Olympics|Sunday cook-off|Matching holiday pajamas|Monthly mystery outing',
  'Where would you spend a night if you had the place to yourself?|A planetarium|A toy store|A castle|A stadium',
  'Which seat do you claim on a long flight?|Window for the view|Aisle for freedom|Middle beside family|Whatever is closest to the exit',
  'What would you do first on a snow day?|Build a fort|Make hot chocolate|Go sledding|Go back to sleep',
  'At the beach, what are you doing after ten minutes?|Jumping in the waves|Building a sand city|Reading in the shade|Hunting for shells',
  'Which photo would you frame for the living room?|Everyone dressed up|A candid laugh|A beautiful view|A spectacular family blooper',
  'What part of camping would you look forward to most?|The campfire stories|Looking at stars|Cooking outdoors|Coming home',
  'You get a free lesson on vacation. What do you try?|Surfing|Pottery|Making pasta|Salsa dancing',
  'What do you do first when you get home from a trip?|Unpack|Take a shower|Check the fridge|Collapse on the couch',
  'A parrot learns one sound from living with you. What is it?|My laugh|My alarm|A long sigh|The fridge opening',
  'You accidentally wave at a stranger. How do you recover?|Fix my hair|Keep waving proudly|Pretend to stretch|Look at my phone',
  'You get the microphone at a wedding. What happens?|A heartfelt toast|An embarrassing story|A very short thank-you|I pass it on',
  'Your family starts a band. What’s your job?|Lead singer|Drummer|Manager|Overexcited fan',
  'A goose blocks your path. What do you do?|Negotiate politely|Take a long detour|Wait for backup|Honk back',
  'You’re the villain in a cartoon. What ruins your plan?|A long speech|My soft spot for puppies|A mislabeled button|My own trap',
  'Which silly challenge would you actually win?|No blinking|Keeping a straight face|Balancing a book|Naming fruits in ten seconds',
  'A tiny alien asks for proof that Earth is great. What do you show it?|A sunset|A puppy|A concert|A slice of cake',
  'Which object would you least want to hear complain?|My pillow|My shoes|My toothbrush|My phone',
  'Your reflection is one second late. What do you do?|Try a dance move|Call someone to watch|Cover the mirror|Wave hello',
  'A marching band follows you for a day. Where do you take it?|A family reunion|A quiet library|A sports game|Straight back home',
  'Which harmless prank would fool you most easily?|A fake spider|A frozen cereal bowl|A clock set ahead|A realistic cake shoe',
  'You’re on a game show. What makes you hit the buzzer?|I know the answer|I have a hunch|Someone else is about to|I like the sound',
  'A squirrel steals your hat. What’s your next move?|Offer a trade|Chase it|Film the escape|Accept its new look',
  'Your family opens a restaurant. What’s the biggest problem?|Too many bosses|We eat the profits|Nobody tracks orders|We keep changing the menu',
  'Which embarrassing moment would you recover from fastest?|Singing the wrong words|A chair squeak in silence|Calling someone Mom|Walking into a glass door',
  'You get to add a button to the family couch. What does it do?|Find the remote|Deliver snacks|Turn into a bed|Eject a seat stealer',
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
