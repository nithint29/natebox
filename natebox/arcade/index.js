import { randomInt } from 'node:crypto'
import * as poker from '../poker/index.js'
export function create(tournament = false) {
  return { ...poker.create(), tournament }
}
const costs = {
  Upgrade: 5,
  Reload: 5,
  Scanner: 4,
  Engineer: 5,
  Disintegrate: 4,
  'X-Ray': 2,
  Intel: 3,
  EMP: 3,
  Clone: 2,
}
const names = Object.keys(costs)
function replenish(old = []) {
  const slots = old.slice()
  while (slots.length < 3) slots.push(null)
  return slots.map((key, i) => {
    if (key) return key
    const pool = names.filter((n) => !slots.includes(n))
    return (slots[i] = pool[randomInt(pool.length)])
  })
}
export function deal(g, players) {
  if (g.playing || players.length < 2)
    throw Error('Need two connected players between hands.')
  if (g.tournament) {
    if (!g.hand && players.length !== 3)
      throw Error('Start a tournament with exactly three players.')
    if (g.hand) {
      const survivors = g.seats.filter((p) => p.stack > 0)
      if (survivors.length < 2) throw Error('Tournament over.')
      if (survivors.some((p) => !players.some((q) => q.id === p.id)))
        throw Error('Wait for remaining players to reconnect.')
      players = survivors
    }
    g.bigBlind = 20 * 2 ** Math.min(8, Math.floor(g.hand / 5))
  }
  const accounts = new Map()
  for (const { id } of players) {
    const old = g.accounts?.get(id)
    accounts.set(id, {
      energy: Math.min(15, (old?.energy ?? 8) + 2),
      slots: replenish(old?.slots),
    })
  }
  Object.assign(g, {
    accounts,
    locked: false,
    last: null,
    pending: null,
    destroyed: [],
    shielded: false,
    events: [],
    fresh: [],
    revealed: new Map(),
    intel: new Set(),
  })
  g.drawBoard = (count) => {
    g.locked = false
    g.shielded = false
    const cards = g.deck.splice(0, count)
    g.fresh = cards.slice()
    return cards
  }
  poker.deal(g, players)
}
function targets(g, id) {
  return g.seats.filter(
    (p) => p.id !== id && !p.folded && (g.revealed.get(p.id)?.length ?? 0) < 2,
  )
}
function allowed(g, id, key) {
  if (
    !key ||
    !g.playing ||
    g.seats[g.turn]?.id !== id ||
    g.pending ||
    g.locked ||
    g.accounts.get(id).energy < costs[key]
  )
    return false
  // Reserve enough cards to finish even a full 16-seat table.
  const remaining = [5, 2, 1, 0][g.street]
  const spare = g.deck.length - remaining
  switch (key) {
    case 'Upgrade':
    case 'Reload':
      return spare >= 1
    case 'Scanner':
      return spare >= 1 && g.deck.length >= 2
    case 'Engineer':
      return g.deck.length >= 3 && spare >= 2
    case 'Disintegrate':
      return g.fresh.length > 0 && g.board.length + remaining > 3
    case 'Intel':
      return !g.intel.has(id) && g.deck.length > 0
    case 'X-Ray':
      return targets(g, id).length > 0
    case 'Clone':
      return !!g.last
    case 'EMP':
      return true
    default:
      return false
  }
}
function choices(g, p, key) {
  switch (key) {
    case 'Upgrade':
      return [...p.cards, g.deck.shift()]
    case 'Reload':
      return [
        ...p.cards,
        ...(g.deck.length - [5, 2, 1, 0][g.street] >= 2 ? ['Both'] : []),
      ]
    case 'Scanner':
      return [...g.deck.slice(0, 2), 'Keep both']
    case 'Engineer':
      return g.deck.slice(0, 3)
    case 'Disintegrate':
      return g.fresh.slice()
  }
}
function log(g, p, msg) {
  g.events.unshift(p.name + ' · ' + msg)
  g.events.length = Math.min(5, g.events.length)
}
function resolve(g, p, index) {
  const { key, options } = g.pending
  if (!Number.isInteger(index) || index < 0 || index >= options.length)
    throw Error('Choose an available option.')
  const selected = options[index]
  let message = key
  switch (key) {
    case 'Upgrade':
      p.cards = options.filter((_, i) => i !== index)
      break
    case 'Reload':
      p.cards = p.cards.map((c, i) =>
        index === 2 || index === i ? g.deck.shift() : c,
      )
      break
    case 'Scanner':
      if (index < 2) g.deck.splice(index, 1)
      message += index < 2 ? ' discarded one' : ' kept both'
      break
    case 'Engineer':
      g.deck.splice(0, 3, selected)
      message += ' chose ' + selected + ' from ' + options.join(', ')
      break
    case 'Disintegrate':
      g.destroyed.push(selected)
      g.board.splice(g.board.indexOf(selected), 1)
      g.fresh.splice(index, 1)
      message += ' removed ' + selected
      break
  }
  if (g.revealed.has(p.id))
    g.revealed.set(
      p.id,
      g.revealed.get(p.id).filter((c) => p.cards.includes(c)),
    )
  g.pending = null
  log(g, p, message)
}
export function act(g, id, data) {
  const p = g.seats[g.turn]
  if (!g.playing || p?.id !== id) throw Error('Wait for your turn.')
  if (g.pending) {
    if (data.move === 'choose') return resolve(g, p, data.index)
    if (data.move !== 'fold') throw Error('Finish your power first.')
    g.pending = null
  }
  if (data.move !== 'power') {
    const street = g.street
    poker.act(g, id, data)
    // An all-in protects existing cards. The action may already have dealt a new street.
    if (p.stack === 0 && g.street === street && g.fresh.length) {
      g.fresh = []
      g.shielded = true
    }
    return
  }
  const a = g.accounts.get(id),
    slot = data.slot
  if (!Number.isInteger(slot) || !allowed(g, id, a.slots[slot]))
    throw Error('Power unavailable.')
  const key = a.slots[slot]
  a.energy -= costs[key]
  a.slots[slot] = null
  if (key === 'Clone') {
    a.slots[slot] = g.last
    log(g, p, 'Clone copied ' + g.last)
    return
  }
  g.last = key
  const options = choices(g, p, key)
  if (options) {
    g.pending = { key, options }
    return
  }
  if (key === 'X-Ray') {
    for (const target of targets(g, id)) {
      const shown = g.revealed.get(target.id) || []
      const hidden = target.cards.filter((c) => !shown.includes(c))
      g.revealed.set(target.id, [...shown, hidden[randomInt(hidden.length)]])
    }
  }
  if (key === 'EMP') g.locked = true
  if (key === 'Intel') g.intel.add(id)
  log(g, p, key)
}
export function view(g, id) {
  const t = poker.view(g, id),
    a = g.accounts.get(id)
  const publicChoice = g.pending?.key === 'Engineer'
  return {
    ...t,
    arcade: {
      energy: a?.energy,
      locked: g.locked,
      events: g.events,
      destroyed: g.destroyed,
      shielded: g.shielded,
      tournament: g.tournament,
      winner:
        g.tournament &&
        !g.playing &&
        g.seats.filter((p) => p.stack > 0).length === 1
          ? g.seats.find((p) => p.stack > 0).name
          : null,
      bigBlind: g.bigBlind ?? 20,
      revealed: g.seats.flatMap((p) =>
        g.revealed.get(p.id)?.length
          ? [{ name: p.name, cards: g.revealed.get(p.id) }]
          : [],
      ),
      top: g.playing && g.intel.has(id) ? g.deck[0] : undefined,
      pending: t.options ? g.pending : null,
      candidates: publicChoice ? g.pending.options : undefined,
      powers: a?.slots.map(
        (key) => key && { key, cost: costs[key], enabled: allowed(g, id, key) },
      ),
    },
  }
}
