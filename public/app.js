const socket = io()
const main = document.querySelector('main')
const alertBox = document.querySelector('aside')
const statusText = document.querySelector('#status')
const initial = new URLSearchParams(location.search).get('room') || ''
let state, timer
const esc = (s) =>
  String(s)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
function notify(text) {
  clearTimeout(timer)
  alertBox.textContent = text
  alertBox.hidden = false
  timer = setTimeout(() => (alertBox.hidden = true), 3500)
}
function send(type, extra = {}) {
  if (!socket.connected) return notify('Reconnecting…')
  socket.emit('command', { type, version: state?.version, ...extra }, (res) => {
    if (res.error) {
      if (type === 'resume') {
        sessionStorage.removeItem('seat')
        home()
      }
      return notify(res.error)
    }
    if (res.token) sessionStorage.seat = JSON.stringify(res)
  })
}
socket.on('connect', () => {
  statusText.textContent = '● Connected'
  main.inert = false
  const seat = JSON.parse(sessionStorage.seat || 'null')
  if (seat && (!initial || initial === seat.code)) send('resume', seat)
  else home()
})
socket.on('disconnect', () => {
  main.inert = true
  statusText.textContent = 'Reconnecting…'
})
socket.on('closed', () => {
  sessionStorage.removeItem('seat')
  location.replace('/')
})
socket.on('state', (s) => {
  const expanded = main.querySelector('.host-menu')?.open
  const previous = state
  state = s
  statusText.textContent = '● Room  ' + s.code
  main.innerHTML = s.table ? renderers[s.game](s) : lobby(s)
  const menu = main.querySelector('.host-menu')
  if (menu && expanded && previous?.playerHost === s.playerHost)
    menu.open = true
  if (previous && previous.playerHost !== s.playerHost && s.playerHost === s.id)
    notify('You’re the host')
  if (s.game === 'meld') meldFeedback(previous, s)
  else pokerEffects(previous, s)
})
function home() {
  main.innerHTML = `<section class="home"><div class="hero"><div class="art">${card('As')}${card('Kh')}<b class="chip">✦</b></div>
  <small>01 / GAME NIGHT</small><h1>Deal me <em>in.</em></h1><p>Texas Hold’em · 2–16 players · Play chips</p></div>
  <form><h2>Join a room</h2><label>Room code<input name="code" autocomplete="off" required maxlength="4" minlength="4" placeholder="ABCD" value="${esc(initial)}"></label>
  <label>Your name<input name="name" required maxlength="16" placeholder="Nickname"></label>
  <button>Join game →</button><button type="button" class="secondary" data-do="create">Host on this screen</button></form></section>`
  main.querySelector('form').onsubmit = (e) => {
    e.preventDefault()
    const data = new FormData(e.target)
    send('join', {
      code: data.get('code').trim().toUpperCase(),
      name: data.get('name'),
    })
  }
}
const qr = (s) =>
  `<img width="180" height="180" src="/qr?code=${s.code}" alt="Scan to join room ${s.code}">`
const clear = (s) =>
  s.players.some((p) => !p.online)
    ? '<button class="secondary" data-do="clear">Remove offline players</button>'
    : ''
const manages = (s) => s.host || s.playerHost === s.id
function hostMenu(s) {
  const host = s.players.find((p) => p.id === s.playerHost)
  if (!host) return ''
  const label =
    host.id === s.id
      ? 'You’re the host'
      : 'Host · ' + esc(host.name) + (host.online ? '' : ' (offline)')
  const others = s.players.filter((p) => p.online && p.id !== s.playerHost)
  if (!manages(s) || !others.length)
    return '<div class="host-name">' + label + '</div>'
  return `<details class="host-menu"><summary>${label} · Change host</summary>
 ${others.map((p) => `<button class="secondary" data-do="promote" data-target="${p.id}">Make ${esc(p.name)} host</button>`).join('')}
 </details>`
}
function nextHand(s) {
  if (s.table.playing || !manages(s)) return ''
  const a = s.table.arcade
  const lobbyButton =
    '<button class="secondary" data-do="lobby">Back to lobby</button>'
  if (a?.winner) return lobbyButton
  if (
    a?.tournament &&
    s.table.seats.some(
      (p) => p.stack > 0 && !s.players.some((q) => q.id === p.id && q.online),
    )
  )
    return '<p>Waiting for players to reconnect</p>' + lobbyButton
  return `<button data-do="deal"  ${s.players.filter((p) => p.online).length < 2 ? 'disabled' : ''}>Next hand →</button>${lobbyButton}${a?.tournament ? '' : clear(s)}`
}
let mode = 'poker'
const tips = {
  Upgrade: 'Draw a third card and discard one.',
  Reload: 'Replace one or both private cards.',
  Scanner: 'Peek at two cards and optionally discard one.',
  Engineer:
    'Choose the top card from three public cards. A private draw can take it first.',
  Disintegrate:
    'Remove a card dealt this round. Going all-in protects cards already on the table. House rule · Leave at least three by showdown.',
  'X-Ray':
    'Publicly reveal one random hidden card from each opponent still in the hand.',
  Intel: 'Track the top card for this hand.',
  EMP: 'Block all powers until the next betting round.',
  Clone: 'Copy the last power. Pay its cost separately to use it.',
}
const face = (c) =>
  (({ T: '10' })[c[0]] || c[0]) + { c: '♣', s: '♠', h: '♥', d: '♦' }[c[1]]
function feed(a) {
  if (!a) return ''
  const lines = [
    a.locked && 'EMP · Powers blocked this round',
    a.winner && '🏆 ' + esc(a.winner) + ' wins the tournament',
    a.shielded && 'All-in · Current board protected',
    a.destroyed.length && 'Destroyed · ' + a.destroyed.map(face).join(' '),
    a.candidates && 'Engineer · ' + a.candidates.map(face).join('  '),
    ...a.revealed.map(
      (p) => esc(p.name) + ' shows ' + p.cards.map(face).join(' '),
    ),
    ...a.events.slice(0, 2).map(esc),
  ].filter(Boolean)
  return lines.length
    ? '<div class="feed" aria-live="polite">' + lines.join('<br>') + '</div>'
    : ''
}
function rack(a) {
  if (!a || a.energy == null) return ''
  const title =
    '<strong>⚡ ' +
    a.energy +
    ' / 15</strong>' +
    (a.top ? ' · Intel ' + face(a.top) : '')
  if (a.pending) {
    const { key, options } = a.pending
    const verb = {
      Upgrade: 'Discard one',
      Scanner: 'Discard one or keep both',
      Reload: 'Replace',
      Engineer: 'Choose next card',
      Disintegrate: 'Remove',
    }
    return (
      title +
      '<p>' +
      key +
      ' · ' +
      verb[key] +
      '</p><div class="rack">' +
      options
        .map(
          (v, i) =>
            `<button data-do="choose" data-index="${i}">${v.length !== 2 ? esc(v) : face(v)}</button>`,
        )
        .join('') +
      '</div>'
    )
  }
  return (
    title +
    `<div class="rack">${a.powers.map((p, i) => (p ? `<button data-do="power" data-index="${i}" ${p.enabled ? '' : 'disabled'}>${p.key}<br>⚡ ${p.cost}</button>` : '<button disabled>Used</button>')).join('')}</div>
 <details class="guide"><summary>Power guide</summary>Play multiple powers on your turn before betting, as long as you have enough energy. Used slots refill next hand. Recover 2 energy per hand.
 ${Object.entries(tips)
   .map(([key, tip]) => `<div><b>${key}</b> · ${tip}</div>`)
   .join('')}</details>`
  )
}
function lobby(s) {
  const n = s.players.filter((p) => p.online).length
  return `<section class="lobby ${s.host ? '' : 'mobile'}">${s.host ? `<div class="invite"><small>SCAN TO JOIN</small>${qr(s)}<h1>${s.code}</h1><p>Join on your phone to play.</p></div>` : ''}
  <div><small>${n} / 16 CONNECTED</small><h2>${s.host ? 'Gather your crew' : 'You’re in!'}</h2>
  <div class="roster">${s.players.map((p) => `<span>${esc(p.name)}${p.id === s.id ? ' (you)' : ''}${p.online ? '' : ' · offline'}</span>`).join('') || 'Waiting for players…'}</div>
  ${
    manages(s)
      ? `<div class="modes">${['poker', 'arcade', 'meld'].map((key) => `<button data-do="mode" data-key="${key}" aria-pressed="${mode === key}">${key === 'poker' ? '♠ Classic' : key === 'arcade' ? '⚡ Arcade' : '✦ Mind Meld'}</button>`).join('')}</div>
  ${mode === 'arcade' ? '<p>3 powers · 10 energy · Play before betting</p>' : ''}
  ${mode === 'arcade' ? `<button data-do="tournament" ${n !== 3 ? 'disabled' : ''}>3-player tournament →</button><p>Winner takes all · Blinds double every 5 hands</p>` : ''}
  ${mode === 'meld' ? `<p>How well do you know each other? Pick in secret, guess together. Two turns each · 3–16 players</p><button data-do="start" ${n < 3 ? 'disabled' : ''}>Play Mind Meld →</button>` : `<button data-do="start"   ${n < 2 ? 'disabled' : ''}>${mode === 'arcade' ? 'Party game →' : '♠ &nbsp; Play poker →'}</button>
  <p>Texas Hold’em · 2–16 players</p>`}${clear(s)}`
      : '<p>Waiting for the host to start…</p>'
  }${hostMenu(s)}${s.host ? '<button class="quiet" data-do="close">Close room</button>' : ''}</div></section>`
}
function card(c) {
  if (!c) return '<div class="card blank"></div>'
  const suit = { c: '♣', s: '♠', h: '♥', d: '♦' }[c[1]]
  return `<div class="card ${'hd'.includes(c[1]) ? 'red' : ''}">${c[0] === 'T' ? '10' : c[0]}<b>${suit}</b></div>`
}
const chips = (n) => `<i class="coin"></i> ${n.toLocaleString()}`
const board = (t) =>
  `<div class="board">${Array.from({ length: 5 }, (_, i) => card(t.board[i])).join('')}</div>`
function poker(s) {
  const t = s.table
  const actor = t.seats.find((p) => p.id === t.turn)
  const results = t.results
    .map((w) => `<div>${esc(w.name)} +${w.won} · ${esc(w.reason)}</div>`)
    .join('')
  const blind = t.arcade?.bigBlind ?? 20
  const info = `<small>${t.arcade?.tournament ? 'SIT & GO · ' + blind / 2 + '/' + blind + ' · ' : ''}${t.arcade ? 'ARCADE / ' : ''}HAND ${t.hand} &nbsp; / &nbsp; ${t.street}</small>`
  const turn = actor ? esc(actor.name) + ' to act' : ''
  const pot = `<strong>Pot &nbsp; ${chips(t.pot)}</strong>`
  if (s.host) {
    return `<div class="bar"><div><h2>${t.arcade ? 'Arcade Poker' : 'Texas Hold’em'}</h2>${info}${t.arcade?.tournament ? '' : ' · Blinds 10 / 20'}</div><div>Join &nbsp; <b>${s.code}</b> ${qr(s)}</div></div>
    <section class="felt ${t.seats.length > 8 ? 'crowd' : ''}" style="--cols:${Math.ceil(t.seats.length / 2)}"><div class="center">${t.playing ? pot : ''}${board(t)}<div class="outcome">${results || turn}</div></div>
    ${t.seats
      .map((p, i) => {
        const a = (2 * Math.PI * i) / t.seats.length
        const online = s.players.some((q) => q.id === p.id && q.online)
        return `<div data-player="${p.id}" class="seat ${p === actor ? 'active' : ''} ${p.folded ? 'folded' : ''}" style="left:${50 + 46 * Math.sin(a)}%;top:${50 - 48 * Math.cos(a)}%">
      <b>${t.button === p.id ? 'Ⓓ ' : ''}${esc(p.name)}</b><div>${chips(p.stack)}</div>
      <small>${!online ? 'Offline' : !p.stack && t.playing ? 'All in' : p.action} ${(t.playing && p.bet) || ''}</small></div>`
      })
      .join('')}</section>
    ${feed(t.arcade)}<footer>${nextHand(s)}${hostMenu(s)}
    <button class="quiet" data-do="close">Close room</button></footer>`
  }
  const me = t.seats.find((p) => p.id === s.id)
  const o = t.options
  return `<section class="mobile">${info}<div class="bar"><strong>${me ? esc(me.name) : t.arcade?.tournament ? 'Spectating' : 'Waiting for next hand'}</strong><span>${me ? chips(me.stack) : ''}</span></div>
    ${board(t)}<p>${t.playing ? pot : results}</p>
    ${me ? `<div class="hand">${t.cards.map(card).join('')}</div>` : ''}
    <h2 aria-live="polite">${o ? 'Your turn' : !t.playing ? 'Hand over' : me?.folded ? 'You folded' : turn}</h2>
    ${feed(t.arcade)}${t.playing ? rack(t.arcade) : ''}
    ${
      t.arcade?.pending
        ? ''
        : o
          ? `<div class="actions"><button data-do="fold" class="secondary">Fold</button>
    <button data-do="call">${o.call ? 'Call ' + o.call : 'Check'}</button></div>
    ${
      o.canRaise
        ? `<input aria-label="Raise amount" type="range" min="${o.min}" max="${o.max}" value="${o.min}">
    <button class="raise" data-do="raise">Raise to <output>${o.min}</output></button>`
        : ''
    }`
          : `<p>${t.playing ? (me?.bet ? 'Your bet · ' + me.bet : '') : manages(s) ? '' : 'Waiting for the host to deal…'}</p>`
    }${nextHand(s)}${hostMenu(s)}</section>`
}
const renderers = { meld, poker, arcade: poker }
main.oninput = (e) => {
  if (e.target.type === 'range')
    main.querySelector('output').value = e.target.value
}
main.onclick = (e) => {
  const type = e.target.closest('button')?.dataset.do
  if (!type) return
  const data = e.target.closest('button').dataset
  if (type === 'pick')
    return send('act', { key: data.key, pick: Number(data.pick) })
  if (type === 'mode') {
    mode = data.key
    main.innerHTML = lobby(state)
    return
  }
  if (type === 'tournament')
    return send('start', { game: 'arcade', tournament: true })
  if (type === 'power' || type === 'choose')
    return send('act', {
      move: type,
      [type === 'power' ? 'slot' : 'index']: Number(data.index),
    })
  if (type === 'promote') {
    const target = e.target.closest('button').dataset.target
    const player = state.players.find((p) => p.id === target)
    if (player && confirm('Make ' + player.name + ' the player host?'))
      send(type, { target })
    return
  }
  if (
    type === 'lobby' &&
    !confirm(state.game === 'meld' ? 'Return to the lobby and reset scores?' : 'Return to the lobby and reset chip stacks?')
  )
    return
  if (type === 'close' && !confirm('End the room for everyone?')) return
  if (['call', 'fold', 'raise'].includes(type))
    send('act', { move: type, to: Number(main.querySelector('input')?.value) })
  else send(type, { game: mode })
}

function meld(s) {
  const t = s.table
  const team = t.team
  const star = team.find(p => p.id === t.star)
  const me = team.find(p => p.id === s.id)
  const online = p => s.players.some(a => a.id === p.id && a.online)
  const waiting = team.filter(p => !p.locked)
  const done = t.revealed && t.round === team.length * 2
  const ranked = [...team].sort((a,b) => b.score - a.score)
  const names = list => list.map(p => esc(p.name)).join(', ')
  const winners = ranked.filter(p => p.score === ranked[0].score)
  const active = me && !me.locked && !t.revealed
  const skip = !online(star) && !star.locked
  const matches = team.filter(p => p.gain)
  const hint = t.revealed
    ? !star.locked ? 'Spotlight offline · No points this round'
      : me?.gain ? 'You got it! +' + me.gain + (me.gain === 1 ? ' point' : ' points') : matches.length ? 'Guessed it! ' + names(matches) : 'Nobody saw that coming!'
    : me?.locked ? 'Locked in! Waiting for the others…'
      : me === star ? 'Choose your favorite. Keep it secret!'
      : 'Predict what ' + esc(star.name) + ' will pick.'
  return `<section class="meld" aria-label="Mind Meld">
    <div class="mm-top"><b>✦ MIND MELD</b><span>Round ${t.round} / ${team.length*2} · ${t.points === 2 ? 'Double points' : '1 pt per match'}</span></div>
    <div class="mm-track"><div style="width:${50*t.round/team.length}%"></div></div>
    ${done ? `<div class="mm-win">🏆 ${winners.length > 1 ? 'Tie' : 'Winner'} · ${names(winners)}</div>` : ''}
    <div class="mm-star">★ ${esc(star.name)} ${t.revealed ? 'chose' : 'is in the spotlight'}${t.revealed ? star.locked ? ' · ' + t.options[star.pick] : ' · skipped' : ''}</div>
    <h2>${t.question}</h2>
    <div class="mm-hint" role="status">${hint}</div>
    <div class="mm-options ${me?.locked && !t.revealed ? 'locked' : ''}">${t.options.map((option,i) => {
      const match = t.revealed && star.pick === i
      const tag = active ? 'button' : 'div'
      return `<${tag} class="mm-option ${match ? 'hit' : me?.pick === i ? 'mine' : ''}" ${active ? `data-do="pick" data-key="${t.key}" data-pick="${i}"` : ''}>
        <b>${match ? '★' : 'ABCD'[i]}</b><span>${option}${me?.pick === i ? ' ✓' : ''}
        ${t.revealed ? `<em>${names(team.filter(p => p.pick === i))}</em>` : ''}</span>
      </${tag}>`
    }).join('')}</div>
    ${!t.revealed ? `<p>${team.length-waiting.length} / ${team.length} ready</p>` : ''}
    <div class="mm-scores" aria-label="Scores">${ranked.map(p => `<span>${p === star ? '★ ' : ''}${esc(p.name)}${p === me ? ' (you)' : ''} <b>${p.score}</b>${p.gain ? ' <i>+' + p.gain + '</i>' : ''}${!online(p) ? ' · offline' : !t.revealed && p.locked ? ' ✓' : ''}</span>`).join('')}</div>
    ${manages(s) ? `<div class="mm-nav">
      ${!done && (t.revealed || skip || !waiting.some(online)) ? `<button data-do="deal">${t.revealed ? 'Next round →' : skip ? 'Skip offline turn' : 'Reveal without offline players'}</button>` : ''}
      <button class="quiet" data-do="lobby">Back to lobby</button></div>` : ''}
    ${hostMenu(s)}
  </section>`
}

// Short synthesized effects share the user's sound switch.
function meldSound(kind) {
  if (muted || context?.state !== 'running' || document.hidden) return
  const sounds = {
    lock: [[540, 210, .085, 0]],
    round: [[280, 720, .15, 0]],
    reveal: [[410, 160, .18, 0]],
    match: [[510, 940, .12, 0], [800, 1280, .16, .095]],
    finish: [[320, 850, .17, 0], [610, 1150, .15, .12], [890, 1680, .24, .23]],
  }
  for (const [start, end, duration, delay] of sounds[kind]) {
    const osc = context.createOscillator(), gain = context.createGain()
    const time = context.currentTime + delay
    osc.frequency.setValueAtTime(start, time)
    osc.frequency.exponentialRampToValueAtTime(end, time + duration)
    gain.gain.setValueAtTime(0, time)
    gain.gain.linearRampToValueAtTime(.09, time + .009)
    gain.gain.exponentialRampToValueAtTime(.0001, time + duration)
    osc.connect(gain).connect(volume)
    osc.start(time)
    osc.stop(time + duration + .01)
  }
}

function meldFeedback(before, s) {
  const t = s.table
  const old = before?.table
  const me = t.team.find(p => p.id === s.id)
  const fresh = old?.key !== t.key
  const revealNow = t.revealed && !fresh && !old.revealed
  const locked = !fresh && me?.locked && !old.team.find(p => p.id === s.id)?.locked
  const final = t.round === t.team.length * 2
  if (fresh || revealNow) window.scrollTo(0, 0)
  if (revealNow) meldSound(final ? 'finish' : me?.gain ? 'match' : 'reveal')
  else if (fresh && !t.revealed) meldSound('round')
  else if (locked) meldSound('lock')
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return
  const cards = main.querySelectorAll('.mm-option')
  if (fresh) cards.forEach((el, i) => el.animate(
    [{opacity:0,transform:'translateY(12px)'},{opacity:1,transform:'none'}],
    {duration:230,delay:45*i,fill:'backwards',easing:'ease-out'}))
  const pop = el => el?.animate(
    [{transform:'scale(.96)'},{transform:'scale(1.025)'},{transform:'none'}], 300)
  if (locked && !revealNow) pop(main.querySelector('.mine'))
  if (!revealNow) return
  pop(main.querySelector('.hit'))
  pop(main.querySelector('.mm-win'))
  if (!me?.gain && !final) return
  for (let i=0; i<24; i++) {
    const piece = document.createElement('span')
    piece.className = 'mm-confetti'
    piece.style.left = (i * 37 % 100) + '%'
    piece.style.background = ['#d3fc75','#ffa7c4','#82e3ed','#ffce79'][i%4]
    main.append(piece)
    const fall = piece.animate([{transform:'translateY(0) rotate(0)'}, {
      transform:'translateY(85vh) rotate(540deg)', opacity:0
    }], {duration:850 + i*19,delay:(i%6)*44,fill:'both',easing:'ease-in'})
    fall.onfinish = () => piece.remove()
  }
}
