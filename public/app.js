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
  pokerEffects(previous, s)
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
  return `<button data-do="deal" ${s.players.filter((p) => p.online).length < 2 ? 'disabled' : ''}>Next hand →</button><button class="secondary" data-do="lobby">Back to lobby</button>${clear(s)}`
}
function lobby(s) {
  const n = s.players.filter((p) => p.online).length
  return `<section class="lobby ${s.host ? '' : 'mobile'}">${s.host ? `<div class="invite"><small>SCAN TO JOIN</small>${qr(s)}<h1>${s.code}</h1><p>Join on your phone to play.</p></div>` : ''}
  <div><small>${n} / 16 CONNECTED</small><h2>${s.host ? 'Gather your crew' : 'You’re in!'}</h2>
  <div class="roster">${s.players.map((p) => `<span>${esc(p.name)}${p.id === s.id ? ' (you)' : ''}${p.online ? '' : ' · offline'}</span>`).join('') || 'Waiting for players…'}</div>
  ${
    manages(s)
      ? `<button data-do="start" ${n < 2 ? 'disabled' : ''}>♠ &nbsp; Play poker →</button>
  <p>Texas Hold’em · 2–16 players</p>${clear(s)}`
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
  const info = `<small>HAND ${t.hand} &nbsp; / &nbsp; ${t.street}</small>`
  const turn = actor ? esc(actor.name) + ' to act' : ''
  const pot = `<strong>Pot &nbsp; ${chips(t.pot)}</strong>`
  if (s.host) {
    return `<div class="bar"><div><h2>Texas Hold’em</h2>${info} · Blinds 10 / 20</div><div>Join &nbsp; <b>${s.code}</b> ${qr(s)}</div></div>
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
    <footer>${nextHand(s)}${hostMenu(s)}
    <button class="quiet" data-do="close">Close room</button></footer>`
  }
  const me = t.seats.find((p) => p.id === s.id)
  const o = t.options
  return `<section class="mobile">${info}<div class="bar"><strong>${me ? esc(me.name) : 'Waiting for next hand'}</strong><span>${me ? chips(me.stack) : ''}</span></div>
    ${board(t)}<p>${t.playing ? pot : results}</p>
    ${me ? `<div class="hand">${t.cards.map(card).join('')}</div>` : ''}
    <h2 aria-live="polite">${o ? 'Your turn' : !t.playing ? 'Hand over' : me?.folded ? 'You folded' : turn}</h2>
    ${
      o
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
const renderers = { poker }
main.oninput = (e) => {
  if (e.target.type === 'range')
    main.querySelector('output').value = e.target.value
}
main.onclick = (e) => {
  const type = e.target.closest('button')?.dataset.do
  if (!type) return
  if (type === 'promote') {
    const target = e.target.closest('button').dataset.target
    const player = state.players.find((p) => p.id === target)
    if (player && confirm('Make ' + player.name + ' the player host?'))
      send(type, { target })
    return
  }
  if (
    type === 'lobby' &&
    !confirm('Return to the lobby and reset chip stacks?')
  )
    return
  if (type === 'close' && !confirm('End the room for everyone?')) return
  if (['call', 'fold', 'raise'].includes(type))
    send('act', { move: type, to: Number(main.querySelector('input')?.value) })
  else send(type, { game: 'poker' })
}
