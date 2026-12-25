import test from 'node:test'
import assert from 'node:assert/strict'
import { create, deal, act, view } from './index.js'

function setup(...stacks) {
  const g = create()
  g.seats = stacks.map((stack, id) => ({ id, name: 'Player ' + id, stack }))
  deal(g, g.seats)
  return g
}
test('public, spectator and private views never expose the deck or other hands', () => {
  const g = setup(1000, 1000, 1000)
  for (const id of ['host', 99, 0, 1, 2]) {
    const data = JSON.parse(JSON.stringify(view(g, id)))
    assert.equal(data.deck, undefined)
    assert.deepEqual(data.cards, g.seats[id]?.cards)
    for (const p of data.seats) assert.equal(p.cards, undefined)
  }
  assert.equal(
    new Set([...g.deck, ...g.seats.flatMap((p) => p.cards)]).size,
    52,
  )
})
test('rejects invalid actions without mutating state', () => {
  const g = setup(1000, 1000)
  const before = structuredClone(g)
  assert.throws(() => act(g, 1, { move: 'fold' }))
  for (const to of [30, -1, 2000, 40.5, '50'])
    assert.throws(() => act(g, 0, { move: 'raise', to }))
  assert.deepEqual(g, before)
})
test('short stack wins main pot, second hand wins side pot', () => {
  const g = setup(100, 200, 500)
  g.deck = ['2c', '3d', '7h', '8s', 'Jd']
  g.seats[0].cards = ['Ah', 'Ad']
  g.seats[1].cards = ['Kh', 'Kd']
  g.seats[2].cards = ['Qh', 'Qd']
  act(g, 0, { move: 'raise', to: 100 })
  act(g, 1, { move: 'raise', to: 200 })
  act(g, 2, { move: 'call' })
  assert.deepEqual(
    g.seats.map((p) => p.stack),
    [300, 200, 300],
  )
  assert.equal(g.playing, false)
})
test('a tied board splits the pot and refunds the larger stack', () => {
  const g = setup(500, 200)
  g.deck = ['Ah', 'Kh', 'Qh', 'Jh', 'Th']
  g.seats[0].cards = ['2s', '2c']
  g.seats[1].cards = ['3s', '3c']
  act(g, 0, { move: 'raise', to: 500 })
  act(g, 1, { move: 'call' })
  assert.deepEqual(
    g.seats.map((p) => p.stack),
    [500, 200],
  )
})
test('2–16 seats conserve chips through full rounds', () => {
  for (let n = 2; n <= 16; n++) {
    const g = setup(...Array(n).fill(1000))
    let count = 0
    while (g.playing) {
      assert.ok(++count <= 4 * n)
      act(g, g.turn, { move: 'call' })
    }
    assert.equal(count, 4 * n)
    assert.equal(
      g.seats.reduce((a, p) => a + p.stack, 0),
      1000 * n,
    )
  }
})
