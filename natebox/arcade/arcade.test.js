import test from 'node:test'
import assert from 'node:assert/strict'
import { create, deal, act, view } from './index.js'

function table(...keys) {
  const g = create()
  const players = ['A', 'B'].map((id) => ({ id, name: id }))
  deal(g, players)
  const a = g.accounts.get('A')
  assert.equal(a.energy, 10)
  assert.equal(new Set(a.slots).size, 3)
  a.slots = keys
  const power = (slot, id = 'A') => act(g, id, { move: 'power', slot })
  const choose = (index) => act(g, 'A', { move: 'choose', index })
  const call = () => act(g, g.seats[g.turn].id, { move: 'call' })
  const info = (id) => view(g, id).arcade
  return { g, players, a, power, choose, call, info }
}
test('Upgrade is private and mandatory, Reload replaces both, energy and slots carry over', () => {
  const { g, players, a, power, choose, info } = table(
    'Upgrade',
    'Reload',
    'EMP',
  )
  const [third, x, y] = g.deck
  assert.throws(() => power(0, 'B'))
  power(0)
  assert.equal(info('A').pending.options[2], third)
  assert.equal(info('B').pending, null)
  assert.equal(info().powers, undefined)
  assert.throws(() => choose(-1))
  assert.throws(() => act(g, 'A', { move: 'call' }))
  choose(0)
  assert.equal(g.seats[0].cards[1], third)
  power(1)
  choose(2)
  assert.deepEqual(g.seats[0].cards, [x, y])
  assert.equal(a.energy, 0)
  act(g, 'A', { move: 'fold' })
  deal(g, players)
  assert.equal(info('A').energy, 2)
  assert.equal(info('A').powers[2].key, 'EMP')
  assert.ok(info('A').powers.every(Boolean))
})
test('Scanner only reports the discard, Intel tracks changes and Clone copies the power', () => {
  const { g, power, choose, info } = table('Intel', 'Scanner', 'Clone')
  g.accounts.get('A').energy = 13
  const [x, y] = g.deck
  power(0)
  power(1)
  assert.equal(info('B').top, undefined)
  assert.equal(info('A').top, x)
  assert.deepEqual(info('A').pending.options, [x, y, 'Keep both'])
  choose(0)
  assert.equal(info('A').top, y)
  assert.equal(info().events[0], 'A · Scanner discarded one')
  power(2)
  assert.equal(info('A').energy, 4)
  assert.equal(info('A').powers[2].key, 'Scanner')
  power(2)
  choose(2)
  assert.equal(info('A').energy, 0)
  assert.equal(g.deck[0], y)
})
test('Engineer is public and feeds the next card to Reload. Disintegrate only affects new cards', () => {
  const { g, power, choose, call, info } = table(
    'Engineer',
    'Reload',
    'Disintegrate',
  )
  const top = g.deck.slice(0, 3)
  g.accounts.get('A').energy = 15
  power(0)
  assert.deepEqual(info().candidates, top)
  choose(1)
  power(1)
  choose(0)
  call()
  call()
  assert.equal(g.seats[0].cards[0], top[1])
  assert.ok(!g.board.includes(top[1]))
  call()
  power(2)
  choose(0)
  assert.equal(g.board.length, 2)
  call()
  assert.deepEqual(g.fresh, [g.board[2]])
  while (g.playing) call()
  assert.equal(g.board.length, 4)
})
test('X-Ray follows the revealed card, EMP blocks both seats until the flop', () => {
  const { g, power, call, info } = table('X-Ray', 'EMP', 'Scanner')
  g.accounts.get('B').slots = ['Reload']
  power(0)
  assert.ok(g.seats[1].cards.includes(info().revealed[0].cards[0]))
  power(1)
  assert.throws(() => power(2))
  call()
  assert.throws(() => power(0, 'B'))
  call()
  power(0, 'B')
  act(g, 'B', { move: 'choose', index: 2 })
  assert.deepEqual(info().revealed, [])
})
test('full table cannot spend the last board cards or exceed 15 energy', () => {
  const players = Array.from({ length: 16 }, (_, i) => ({
    id: String(i),
    name: String(i),
  }))
  const g = create()
  for (let i = 0; i < 4; i++) {
    deal(g, players)
    if (i < 3) while (g.playing) act(g, g.seats[g.turn].id, { move: 'call' })
  }
  for (const a of g.accounts.values()) {
    assert.equal(a.energy, 15)
    a.slots = ['Reload', 'Engineer', 'Upgrade']
  }
  while (g.playing) {
    const id = g.seats[g.turn].id
    if (view(g, id).arcade.powers[0]?.enabled) {
      act(g, id, { move: 'power', slot: 0 })
      act(g, id, { move: 'choose', index: g.pending.options.length - 1 })
    }
    act(g, id, { move: 'call' })
  }
  assert.equal(g.board.length, 5)
  assert.equal(g.deck.length, 0)
})

function fourPlayers() {
  const g = create()
  deal(
    g,
    [...'ABCD'].map((id) => ({ id, name: id })),
  )
  return g
}
test('X-Ray immediately exposes every live opponent publicly and preserves the turn', () => {
  const g = fourPlayers()
  g.accounts.get('D').slots = ['X-Ray']
  act(g, 'D', { move: 'power', slot: 0 })
  const result = view(g, 'D')
  assert.equal(result.turn, 'D')
  assert.equal(result.arcade.energy, 8)
  assert.equal(result.arcade.pending, null)
  const shown = result.arcade.revealed
  assert.deepEqual(
    shown.map((p) => p.name),
    ['A', 'B', 'C'],
  )
  for (const [i, p] of shown.entries()) {
    assert.equal(p.cards.length, 1)
    assert.ok(g.seats[i].cards.includes(p.cards[0]))
  }
  for (const id of [undefined, 'A', 'B', 'C'])
    assert.deepEqual(view(g, id).arcade.revealed, shown)
})
test('all-in protects the flop but leaves the turn and river eligible', () => {
  const g = fourPlayers()
  const call = (id) => act(g, id, { move: 'call' })
  const use = (id) => act(g, id, { move: 'power', slot: 0 })
  for (const a of g.accounts.values()) a.slots = ['Disintegrate']
  assert.throws(() => use('D'))
  for (const id of 'DABC') call(id)
  g.seats[1].stack = 40
  assert.equal(view(g, 'B').arcade.powers[0].enabled, true)
  act(g, 'B', { move: 'raise', to: 40 })
  assert.throws(() => use('C'))
  assert.equal(view(g, 'C').arcade.energy, 10)
  for (const id of 'CDA') call(id)
  use('C')
  assert.deepEqual(g.pending.options, [g.board[3]])
  act(g, 'C', { move: 'choose', index: 0 })
  for (const id of 'CDA') call(id)
  call('C')
  use('D')
  assert.deepEqual(g.pending.options, [g.board.at(-1)])
})
test('Clone copies another player’s Disintegrate for 2, then activation costs 4', () => {
  const g = fourPlayers()
  for (const id of 'DABC') act(g, id, { move: 'call' })
  g.accounts.get('B').slots = ['Disintegrate']
  g.accounts.get('C').slots = ['Clone']
  act(g, 'B', { move: 'power', slot: 0 })
  act(g, 'B', { move: 'choose', index: 1 })
  act(g, 'B', { move: 'call' })
  act(g, 'C', { move: 'power', slot: 0 })
  assert.equal(view(g, 'C').arcade.energy, 8)
  act(g, 'C', { move: 'power', slot: 0 })
  act(g, 'C', { move: 'choose', index: 0 })
  assert.equal(view(g, 'C').arcade.energy, 4)
  assert.equal(g.board.length, 1)
})

test('Intel follows Engineer and Scanner without exposing the discard', () => {
  const { g, a, power, choose, info } = table('Intel', 'Engineer', 'Scanner')
  a.energy = 12
  const [first, , chosen, next] = g.deck
  power(0)
  assert.equal(a.energy, 9)
  power(1)
  assert.equal(info('A').top, first)
  choose(2)
  assert.equal(info('A').top, chosen)
  power(2)
  assert.deepEqual(info('A').pending.options, [chosen, next, 'Keep both'])
  choose(0)
  assert.equal(a.energy, 0)
  assert.equal(info('A').top, next)
  assert.equal(info('B').top, undefined)
  assert.equal(info().events[0], 'A · Scanner discarded one')
})
test('Engineer and Upgrade consume 10 energy, leaving betting available', () => {
  const { g, power, choose, info, call } = table('Engineer', 'Upgrade', 'EMP')
  const selected = g.deck[1]
  power(0)
  choose(1)
  power(1)
  assert.equal(info('A').pending.options[2], selected)
  choose(0)
  assert.equal(info('A').energy, 0)
  assert.throws(() => power(2))
  call()
  assert.equal(view(g).turn, 'B')
})
test('Engineer and EMP deliver the chosen card and expire the lock on the flop', () => {
  const { g, power, choose, info, call } = table('Engineer', 'EMP')
  const chosen = g.deck[2]
  power(0)
  choose(2)
  power(1)
  assert.equal(info('A').energy, 2)
  call()
  assert.equal(info().locked, true)
  call()
  assert.equal(g.board[0], chosen)
  assert.equal(info().locked, false)
})
test('tournament locks entrants, escalates blinds, eliminates and ends with a winner', () => {
  const players = [...'ABC'].map((id) => ({ id, name: id }))
  const g = create(true)
  assert.throws(() => deal(g, players.slice(1)))
  for (let i = 0; i < 5; i++) {
    deal(g, players)
    assert.equal(g.bigBlind, 20)
    while (g.playing) act(g, view(g).turn, { move: 'fold' })
  }
  // Simulate a busted dealer and verify clockwise rotation.
  const busted = g.seats[g.button],
    next = g.seats[(g.button + 1) % 3]
  next.stack += busted.stack
  busted.stack = 0
  const guest = { id: 'D', name: 'D' }
  assert.throws(() => deal(g, [busted, guest]))
  deal(g, [...players, guest])
  assert.equal(g.bigBlind, 40)
  assert.equal(g.price, 40)
  assert.equal(g.seats.length, 2)
  assert.equal(view(g).turn, next.id)
  assert.equal(view(g, busted.id).cards, undefined)
  assert.equal(view(g, guest.id).arcade.powers, undefined)
  assert.equal(g.seats[g.button].bet, 20)
  act(g, next.id, { move: 'fold' })
  g.seats[0].stack = 3000
  g.seats[1].stack = 0
  assert.equal(view(g).arcade.winner, g.seats[0].name)
  assert.throws(() => deal(g, players))
})
