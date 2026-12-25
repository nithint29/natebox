import test from 'node:test'
import assert from 'node:assert/strict'
import { create, deal, act, view } from '../natebox/meld/index.js'

const players = Array.from('ABCDE', id => ({id, name:id}))
test('two laps, hidden picks, stale and duplicate ballots, double points and ties', () => {
  const s = create()
  assert.throws(() => deal(s, players.slice(0,2)))
  const questions = new Set()
  let previous
  for (let i = 0; i < 10; i++) {
    deal(s, players)
    const { key, star, question } = view(s)
    questions.add(question)
    assert.equal(star, players[i % 5].id)
    assert.throws(() => act(s, star, {key: previous, pick: 0}))
    assert.throws(() => act(s, 'guest', {key, pick: 0}))
    assert.throws(() => act(s, star, {key, pick: 4}))
    act(s, star, {key, pick: 0})
    assert.throws(() => act(s, star, {key, pick: 1}))
    assert.equal(view(s).team[i%5].pick, undefined)
    assert.equal(view(s,star).team[i%5].pick, 0)
    for (const {id} of players) if (id !== star) act(s,id,{key,pick:0})
    assert.ok(view(s).revealed)
    previous = key
  }
  assert.equal(questions.size,10)
  assert.ok(view(s).team.every(p => p.score === 12))
  assert.throws(() => deal(s,players))
})
test('offline star can be skipped and missing guesses earn nothing', () => {
  const s = create()
  deal(s, players)
  assert.throws(() => deal(s,players))
  deal(s,players.slice(1))
  assert.ok(view(s).revealed)
  deal(s,players)
  for (const {id} of players.slice(1)) act(s,id,{key:s.key,pick:id==='C'?1:2})
  deal(s,players.slice(1))
  assert.deepEqual(view(s).team.map(p=>p.score),[0,0,0,1,1])
})

test('the deck contains 100 unique prompts, each with four distinct answers', () => {
  const { cards } = create()
  assert.equal(cards.length, 100)
  assert.equal(new Set(cards.map(([q]) => q.trim().toLowerCase())).size, 100)
  for (const [question, ...answers] of cards) {
    assert.ok(question.trim())
    assert.equal(answers.length, 4)
    assert.ok(answers.every(answer => answer.trim()))
    assert.equal(new Set(answers.map(a => a.trim().toLowerCase())).size, 4)
  }
})
