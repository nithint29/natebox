import { createServer } from 'node:http'
import { networkInterfaces } from 'node:os'
import { randomInt, randomUUID } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { Server } from 'socket.io'
import QRCode from 'qrcode'
import * as poker from './natebox/poker/index.js'

const games = { poker }
const rooms = new Map()
const files = {
  '/effects.js': ['effects.js', 'text/javascript'],
  '/deal.wav': ['deal.wav', 'audio/wav'],
  '/chips.wav': ['chips.wav', 'audio/wav'],
  '/turn.wav': ['turn.wav', 'audio/wav'],
  '/win.wav': ['win.wav', 'audio/wav'],

  '/': ['index.html', 'text/html'],
  '/app.js': ['app.js', 'text/javascript'],
  '/style.css': ['style.css', 'text/css'],
}
const port = Number(process.env.PORT || 8080)
const ip = Object.values(networkInterfaces())
  .flat()
  .find((i) => i.family === 'IPv4' && !i.internal)?.address
const server = createServer(async (req, res) => {
  const url = new URL('http://localhost' + req.url)
  res.setHeader('X-Content-Type-Options', 'nosniff')
  res.setHeader(
    'Content-Security-Policy',
    "default-src 'self'; img-src 'self' data:; style-src 'self' 'unsafe-inline'; frame-ancestors 'none'",
  )
  if (url.pathname === '/qr') {
    const code = url.searchParams.get('code')
    if (!rooms.has(code)) return res.writeHead(404).end()
    const host = req.headers.host
    const origin =
      process.env.PUBLIC_URL ||
      (process.env.K_SERVICE
        ? 'https://' + host
        : ip && /^(localhost|127\.0\.0\.1)(:|$)/.test(host)
          ? 'http://' + ip + ':' + port
          : 'http://' + host)
    res.setHeader('Content-Type', 'image/png')
    return res.end(
      await QRCode.toBuffer(origin + '/?room=' + code, {
        width: 300,
        margin: 2,
      }),
    )
  }
  const file = Object.hasOwn(files, url.pathname) && files[url.pathname]
  if (!file) return res.writeHead(404).end()
  res.setHeader('Content-Type', file[1] + '; charset=utf-8')
  try {
    res.end(readFileSync(new URL('./public/' + file[0], import.meta.url)))
  } catch {
    res.writeHead(404).end()
  }
})
const io = new Server(server, { maxHttpBufferSize: 8192 })
const online = (r) => r.players.filter((p) => p.socket)
function publish(r) {
  r.updated = Date.now()
  r.version++
  const players = r.players.map(({ id, name, socket }) => ({
    id,
    name,
    online: !!socket,
  }))
  for (const p of [r.host, ...r.players])
    if (p.socket) {
      p.socket.emit('state', {
        code: r.code,
        version: r.version,
        host: p === r.host,
        id: p.id,
        players,
        game: r.game,
        table: r.game ? games[r.game].view(r.state, p.id) : null,
      })
    }
  clearTimeout(r.timer)
  const turn = r.game && games[r.game].view(r.state).turn
  if (turn && !online(r).some((p) => p.id === turn))
    r.timer = setTimeout(() => {
      games[r.game].act(r.state, turn, { move: 'fold' })
      publish(r)
    }, 30000)
}
function close(r) {
  clearTimeout(r.timer)
  rooms.delete(r.code)
  for (const p of [r.host, ...r.players])
    if (p.socket) {
      p.socket.emit('closed')
      p.socket.disconnect(true)
    }
}
setInterval(() => {
  for (const r of rooms.values())
    if (Date.now() - r.updated > 4 * 3600000) close(r)
}, 60000).unref()
io.on('connection', (socket) => {
  let r,
    me,
    count = 0
  const interval = setInterval(() => (count = 0), 1000)
  socket.on('command', (data, reply) => {
    if (typeof reply !== 'function') return
    try {
      if (++count > 30) throw Error('Slow down.')
      const { type, code, token, name, game, version } = data || {}
      if (!me) {
        let room = rooms.get(code),
          user
        if (type === 'create') {
          if (rooms.size >= 500) throw Error('Server full.')
          let key
          do {
            key = Array.from(
              { length: 4 },
              () => 'ABCDEFGHJKLMNPQRSTUVWXYZ'[randomInt(24)],
            ).join('')
          } while (rooms.has(key))
          user = { id: 'host', token: randomUUID() }
          room = { code: key, host: user, players: [], version: 0 }
          rooms.set(key, room)
        } else if (!room) throw Error('Room not found.')
        else if (type === 'resume') {
          user = [room.host, ...room.players].find((p) => p.token === token)
          if (!user) throw Error('Seat expired.')
          if (user.socket) {
            user.socket.emit('closed')
            user.socket.disconnect(true)
          }
        } else if (type === 'join') {
          if (typeof name !== 'string' || !name.trim() || name.length > 16)
            throw Error('Enter a name up to 16 characters.')
          if (room.players.length >= 16) throw Error('Table full.')
          if (
            room.players.some(
              (p) => p.name.toLowerCase() === name.trim().toLowerCase(),
            )
          )
            throw Error('Name taken.')
          user = { id: randomUUID(), token: randomUUID(), name: name.trim() }
          room.players.push(user)
        } else throw Error('Join a room first.')
        r = room
        me = user
        me.socket = socket
        reply({ token: me.token, code: r.code })
        return publish(r)
      }
      if (me === r.host) {
        if (type === 'close') {
          reply({})
          return close(r)
        }
        if (type === 'clear' && !r.state?.playing) r.players = online(r)
        else if (type === 'start' && !r.game && Object.hasOwn(games, game)) {
          const state = games[game].create()
          games[game].deal(state, online(r))
          r.game = game
          r.state = state
        } else if (type === 'deal' && r.game)
          games[r.game].deal(r.state, online(r))
        else if (type === 'lobby' && !r.state?.playing) {
          r.game = null
          r.state = null
        } else throw Error('Unavailable right now.')
      } else if (type === 'act' && r.game && version === r.version)
        games[r.game].act(r.state, me.id, data)
      else throw Error('Table changed. Try again.')
      reply({})
      publish(r)
    } catch (e) {
      reply({ error: e.message })
    }
  })
  socket.on('disconnect', () => {
    clearInterval(interval)
    if (me?.socket === socket && me) {
      me.socket = null
      if (rooms.has(r.code)) publish(r)
    }
  })
})
server.listen(port, '0.0.0.0', () =>
  console.log('Natebox on port ' + server.address().port),
)
