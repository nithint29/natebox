// Unlock the audio context during a user gesture, including on mobile Safari.
const toggle = document.querySelector('#sound')
let muted = localStorage.nateboxMute === 'yes'
let context, volume
const clips = {}
function unlock() {
  if (muted || !window.AudioContext) return
  if (!context) {
    context = new AudioContext()
    volume = context.createGain()
    volume.connect(context.destination)
    for (const key of ['deal', 'turn', 'chips', 'win']) {
      fetch('/' + key + '.wav')
        .then((r) => r.arrayBuffer())
        .then((data) => context.decodeAudioData(data))
        .then((buffer) => (clips[key] = buffer))
        .catch(() => {})
    }
  }
  if (context.state === 'suspended') context.resume().catch(() => {})
}
function updateSound() {
  toggle.textContent = muted ? 'Sound off' : 'Sound on'
  toggle.setAttribute('aria-pressed', String(!muted))
  if (volume) volume.gain.value = muted ? 0 : 1
}
document.addEventListener('click', unlock)
document.addEventListener('keydown', unlock)
toggle.onclick = () => {
  muted = !muted
  localStorage.nateboxMute = muted ? 'yes' : 'no'
  updateSound()
  unlock()
}
updateSound()
function cue(key, level = 0.5, delay = 0) {
  if (muted || !clips[key] || context.state !== 'running') return
  const source = context.createBufferSource()
  source.buffer = clips[key]
  const gain = context.createGain()
  gain.gain.value = level
  source.connect(gain).connect(volume)
  source.start(context.currentTime + delay)
}
function pokerEffects(previous, s) {
  const t = s.table,
    old = previous?.table
  if (s.game !== 'poker' || !t) return
  const fresh = !old || old.hand !== t.hand
  const seat = (id) => document.querySelector('[data-player="' + id + '"]')
  const motion = !matchMedia('(prefers-reduced-motion: reduce)').matches
  const pulse = (el) => {
    if (motion)
      el?.animate(
        [
          { scale: '1' },
          { scale: '1.1', filter: 'brightness(1.6)' },
          { scale: '1' },
        ],
        420,
      )
  }
  function fly(from, to, kind, delay = 0) {
    if (!motion || !from || !to) return
    const a = from.getBoundingClientRect(),
      b = to.getBoundingClientRect()
    const item = document.createElement('i')
    item.className = 'flight ' + kind
    document.body.append(item)
    const point = (r) =>
      'translate(' + (r.x + r.width / 2) + 'px,' + (r.y + r.height / 2) + 'px)'
    const animation = item.animate(
      [
        { transform: point(a) + ' rotate(-35deg)', opacity: 0 },
        { opacity: 1, offset: 0.18 },
        { opacity: 1, offset: 0.84 },
        { transform: point(b) + ' rotate(20deg)', opacity: 0 },
      ],
      { duration: 390, delay, fill: 'both' },
    )
    animation.onfinish = () => item.remove()
  }
  if (!t.playing) for (const w of t.results) seat(w.id)?.classList.add('winner')
  if (!previous || previous.code !== s.code) return
  const center = document.querySelector('.center')
  const board = document.querySelector('.board')
  const before = fresh ? 0 : old.board.length
  const reveal = (el, i) => {
    if (motion)
      el.animate(
        [
          {
            opacity: 0,
            translate: '-36px -48px',
            rotate: '-18deg',
            scale: '.7',
          },
          { opacity: 1, translate: '0 0', rotate: '0deg', scale: '1' },
        ],
        {
          duration: 360,
          delay: i * 105,
          fill: 'backwards',
          easing: 'ease-out',
        },
      )
  }
  if (fresh) {
    if (s.host) {
      t.seats.forEach((p, i) => {
        fly(center, seat(p.id), 'back', i * 36)
        fly(center, seat(p.id), 'back', (i + t.seats.length) * 36)
      })
    } else document.querySelectorAll('.hand .card').forEach(reveal)
    if (s.host || t.cards) {
      cue('deal', 0.48)
      cue('deal', 0.35, 0.16)
    }
  }
  for (let i = before; i < t.board.length; i++) {
    reveal(board.children[i], i - before)
    if (s.host) cue('deal', 0.44, (i - before) * 0.105)
  }
  if (!fresh && old.playing) {
    const prior = old.seats.find((p) => p.id === old.turn)
    const now = t.seats.find((p) => p.id === old.turn)
    if (
      now &&
      (old.turn !== t.turn ||
        old.street !== t.street ||
        prior.stack !== now.stack)
    ) {
      const node = seat(now.id)
      const paid = prior.stack > now.stack && !now.folded
      const action = now.folded
        ? 'Fold'
        : paid
          ? (now.action === 'Raised' ? 'Raise' : 'Call') +
            ' +' +
            (prior.stack - now.stack)
          : 'Check'
      if (s.host) {
        pulse(node)
        if (t.playing || now.folded) {
          const label = document.createElement('span')
          label.className = 'action-label'
          label.textContent = action
          node.append(label)
          setTimeout(() => label.remove(), 1100)
        }
        if (paid) for (let i = 0; i < 3; i++) fly(node, board, 'coin', i * 60)
        if (now.folded) fly(node, board, 'back')
      }
      if ((s.host || now.id === s.id) && t.playing)
        cue(paid ? 'chips' : now.folded ? 'deal' : 'turn', s.host ? 0.6 : 0.25)
    }
  }
  if (t.options && (fresh || !old.options || old.street !== t.street)) {
    pulse(document.querySelector('.mobile h2'))
    cue('turn', 0.35, fresh ? 0.35 : 0.08)
  }
  if (old?.playing && !t.playing) {
    const won = t.results.some((w) => w.id === s.id)
    if (s.host || won) {
      cue('win', 0.6, (t.board.length - before) * 0.1)
      pulse(document.querySelector('.outcome,.mobile h2'))
      for (const w of t.results)
        for (let i = 0; i < 6; i++) fly(board, seat(w.id), 'coin', 200 + i * 80)
      if (won) document.querySelector('.mobile h2').textContent = 'You won!'
    }
  }
}
