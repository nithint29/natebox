import { randomInt } from 'node:crypto'
import solver from 'pokersolver'

const streets = ['Pre-flop', 'Flop', 'Turn', 'River']
export function create() {
  return {
    seats: [],
    button: -1,
    hand: 0,
    board: [],
    results: [],
    turn: null,
    playing: false,
  }
}
const live = (p) => !p.folded
const active = (p) => live(p) && p.stack > 0
function pay(p, amount) {
  const n = Math.min(p.stack, amount)
  p.stack -= n
  p.bet += n
  p.total += n
}
function next(g, i, eligible) {
  for (let n = 1; n <= g.seats.length; n++) {
    const j = (i + n) % g.seats.length
    if (eligible(g.seats[j])) return j
  }
  return null
}
export function deal(g, players) {
  if (g.playing || players.length < 2)
    throw Error('Need two connected players between hands.')
  const old = g.seats
  const previous = old[g.button]?.id
  const seats = players.map(({ id, name }) => ({
    id,
    name,
    stack: old.find((p) => p.id === id)?.stack || 1000,
    folded: false,
    bet: 0,
    total: 0,
    acted: null,
    action: '',
  }))
  const deck = [...'cdhs'].flatMap((s) =>
    [...'23456789TJQKA'].map((r) => r + s),
  )
  for (let i = deck.length - 1; i > 0; i--) {
    const j = randomInt(i + 1)
    ;[deck[i], deck[j]] = [deck[j], deck[i]]
  }
  for (const p of seats) p.cards = deck.splice(0, 2)
  const bigBlind = g.bigBlind ?? 20
  let button = (seats.findIndex((p) => p.id === previous) + 1) % seats.length
  if (g.tournament && old.length && seats.length < old.length) {
    // Advance clockwise past eliminated players, even if the dealer busted.
    const nextDealer = next(g, g.button, (p) => p.stack > 0)
    button = seats.findIndex((p) => p.id === old[nextDealer].id)
  }
  Object.assign(g, {
    seats,
    button,
    deck,
    hand: g.hand + 1,
    board: [],
    street: 0,
    results: [],
    playing: true,
    price: bigBlind,
    min: bigBlind,
  })
  const sb = seats.length === 2 ? button : next(g, button, live)
  const bb = next(g, sb, live)
  pay(seats[sb], bigBlind / 2)
  pay(seats[bb], bigBlind)
  if (g.tournament && seats.filter(active).length < 2)
    g.price = Math.max(...seats.map((p) => p.bet))
  seats[sb].action = 'Small blind'
  seats[bb].action = 'Big blind'
  advance(g, bb)
}
function finish(g) {
  g.playing = false
  g.turn = null
  const contenders = g.seats.filter(live)
  const scores = new Map()
  if (contenders.length > 1)
    for (const p of contenders)
      scores.set(p, solver.Hand.solve([...p.cards, ...g.board]))
  // Each contribution level creates a separate pot, including any uncalled excess.
  let last = 0
  for (const level of [...new Set(g.seats.map((p) => p.total))].sort(
    (a, b) => a - b,
  )) {
    if (!level) continue
    const funded = g.seats.filter((p) => p.total >= level)
    const amount = (level - last) * funded.length
    last = level
    const eligible = funded.filter(live)
    if (funded.length === 1) {
      funded[0].stack += amount
      continue
    }
    const best =
      eligible.length > 1
        ? solver.Hand.winners(eligible.map((p) => scores.get(p)))
        : []
    const winners = eligible.filter(
      (p) => eligible.length === 1 || best.includes(scores.get(p)),
    )
    const order = (p) =>
      (g.seats.indexOf(p) - g.button - 1 + g.seats.length) % g.seats.length
    winners.sort((a, b) => order(a) - order(b))
    winners.forEach((p, i) => {
      const won =
        Math.floor(amount / winners.length) +
        Number(i < amount % winners.length)
      p.stack += won
      const entry = g.results.find((r) => r.id === p.id)
      if (entry) entry.won += won
      else
        g.results.push({
          id: p.id,
          name: p.name,
          won,
          reason: eligible.length > 1 ? scores.get(p).descr : 'Uncontested',
        })
    })
  }
}
function advance(g, from) {
  while (g.seats.filter(live).length > 1) {
    const multiple = g.seats.filter(active).length > 1
    const turn = next(
      g,
      from,
      (p) => active(p) && (p.bet < g.price || (multiple && p.acted === null)),
    )
    if (turn !== null) {
      g.turn = turn
      return
    }
    if (g.street === 3) break
    g.street++
    const count = g.street === 1 ? 3 : 1
    g.board.push(
      ...(g.drawBoard ? g.drawBoard(count) : g.deck.splice(0, count)),
    )
    g.price = 0
    g.min = g.bigBlind ?? 20
    for (const p of g.seats) {
      p.bet = 0
      p.acted = null
      if (active(p)) p.action = ''
    }
    from = g.button
  }
  finish(g)
}
function controls(g, p) {
  const max = p.stack + p.bet
  const canRaise =
    max > g.price &&
    g.seats.some((q) => q !== p && active(q)) &&
    (p.acted === null || g.price - p.acted >= g.min)
  return {
    call: Math.min(g.price - p.bet, p.stack),
    min: Math.min(max, g.price + g.min),
    max,
    canRaise,
  }
}
export function act(g, id, { move, to }) {
  const p = g.seats[g.turn]
  if (!g.playing || !p || p.id !== id) throw Error('Wait for your turn.')
  const options = controls(g, p)
  if (move === 'fold') {
    p.folded = true
    p.action = 'Folded'
  } else if (move === 'call') {
    pay(p, options.call)
    p.action = options.call ? 'Called' : 'Checked'
  } else if (
    move === 'raise' &&
    options.canRaise &&
    Number.isInteger(to) &&
    to >= options.min &&
    to <= options.max
  ) {
    pay(p, to - p.bet)
    g.min = Math.max(g.min, to - g.price)
    p.action = g.price ? 'Raised' : 'Bet'
    g.price = to
  } else throw Error('Invalid bet.')
  p.acted = g.price
  advance(g, g.turn)
}
export function view(g, id) {
  const me = g.seats.find((p) => p.id === id)
  return {
    hand: g.hand,
    playing: g.playing,
    street: g.playing ? streets[g.street] : 'Hand over',
    board: g.board,
    results: g.results,
    turn: g.seats[g.turn]?.id,
    button: g.seats[g.button]?.id,
    pot: g.playing ? g.seats.reduce((s, p) => s + p.total, 0) : 0,
    seats: g.seats.map(({ cards, acted, total, ...rest }) => rest),
    cards: me?.cards,
    options: me && g.seats[g.turn] === me ? controls(g, me) : null,
  }
}
