// Joins the LAN world as an offline player and runs commands sent by wish.js.
// Usage: node genie.js [port] [host]   (defaults come from config.local.json)
const fs = require('fs')
const net = require('net')
const path = require('path')
const mc = require('minecraft-protocol')
const { PIPE } = require('./pipe')
const spells = require('./spells')

const config = JSON.parse(fs.readFileSync(path.join(__dirname, 'config.local.json'), 'utf8'))
if (process.argv[2]) config.port = Number(process.argv[2])
if (process.argv[3]) config.host = process.argv[3]

const ChatMessage = require('prismarine-chat')(config.version)
const sleep = ms => new Promise(resolve => setTimeout(resolve, ms))
const log = (...args) => console.log(new Date().toLocaleTimeString('en-GB'), ...args)

function render (raw) {
  try {
    return new ChatMessage(typeof raw === 'string' ? JSON.parse(raw) : raw).toString()
  } catch {
    return typeof raw === 'string' ? raw : JSON.stringify(raw)
  }
}

const client = mc.createClient({
  host: config.host,
  port: config.port,
  username: config.username,
  version: config.version,
  auth: 'offline'
})

const PLAYER = /^\w{1,16}$/
let ready = false
let replies = null // collects server messages while a command is running

client.on('systemChat', ({ formattedMessage, positionId }) => {
  if (positionId === 2) return // action bar
  const text = render(formattedMessage)
  log('[server]', text)
  if (replies) replies.push(text)
})
client.on('playerChat', m => {
  const name = render(m.senderName)
  const text = m.plainMessage ?? render(m.formattedMessage)
  log('[chat]', name, ':', text)
  // Players can say "genie <spell>", which only ever works on themselves.
  const wish = /^genie\s+(\w+)\s*$/i.exec(text)
  if (wish && ready && PLAYER.test(name)) {
    const answer = cast(wish[1], name)
    enqueue(`tellraw ${name} ${JSON.stringify({ text: answer, color: 'gold' })}`)
  }
})

// The minimum a well-behaved client has to answer.
client.on('position', p => client.write('teleport_confirm', { teleportId: p.teleportId }))
client.on('chunk_batch_finished', () => client.write('chunk_batch_received', { chunksPerTick: 5 }))
client.on('update_health', p => {
  if (p.health <= 0) client.write('client_command', { actionId: 'perform_respawn' }) // respawn
})

client.once('login', async () => {
  log(`Joined ${config.host}:${config.port} as ${client.username}`)
  await sleep(1500)
  ready = true
  enqueue('/gamemode spectator')
  enqueue('/gamerule send_command_feedback true') // in case a spell was cut short
})

function leave (reason, code) {
  log('Genie left:', reason)
  process.exit(code)
}
client.on('error', err => log('[error]', err.message))
client.on('disconnect', p => log('[disconnect]', render(p.reason)))
client.on('kick_disconnect', p => log('[kicked]', render(p.reason)))
client.on('end', reason => leave(reason, 1))
process.on('SIGINT', () => client.end('bye'))

// The server kicks clients that send too fast: allow a short burst, then ~1/s.
const BURST = 6
let budget = BURST
setInterval(() => { budget = Math.min(BURST, budget + 1) }, 1100)

async function run (command) {
  if (!ready) return ['Genie has not finished joining yet']
  while (budget < 1) await sleep(100)
  budget--
  replies = []
  log('[wish]', command)
  client.chat(command.startsWith('/') ? command : '/' + command)
  await sleep(500)
  const result = replies
  replies = null
  return result
}

let queue = Promise.resolve()
function enqueue (command) {
  const result = queue.then(() => run(command))
  queue = result.catch(err => log('[error]', err.message))
  return result
}

// Starts a spell in the background and returns a short answer right away.
const casting = new Set()
function cast (spell, player) {
  spell = spell.toLowerCase()
  if (!Object.hasOwn(spells, spell)) return `Spells: ${Object.keys(spells).join(', ')}`
  const key = `${spell} ${player}`
  if (casting.has(key)) return `The ${spell} spell is still recharging`
  casting.add(key)
  perform(spells[spell](player))
    .catch(err => log('[error]', err.message))
    .then(() => sleep(5000))
    .then(() => casting.delete(key))
  return `Your wish is granted: ${spell}!`
}

async function perform (steps) {
  for (const step of steps) {
    if (typeof step === 'number') await sleep(step)
    else if (typeof step === 'string') await enqueue(step)
    else {
      // Fast repeats skip the queue, so other wishes still work meanwhile.
      const end = Date.now() + step.for
      for (let i = 0; Date.now() < end; i++) {
        client.chat('/' + step.run[i % step.run.length])
        await sleep(step.every)
      }
    }
  }
}

// Local-only control channel (a named pipe, not a network port).
const server = net.createServer(socket => {
  let input = ''
  socket.on('error', () => {})
  socket.on('data', async data => {
    input += data
    if (!input.includes('\n')) return
    const line = input.slice(0, input.indexOf('\n'))
    input = ''
    try {
      for (const command of JSON.parse(line)) {
        const wish = /^genie\s+(\w+)\s+(\w{1,16})$/i.exec(command)
        const out = wish ? [cast(wish[1], wish[2])] : await enqueue(command)
        socket.write(`> ${command}\n${out.map(l => '  ' + l).join('\n') || '  (no reply)'}\n`)
      }
    } catch (err) {
      socket.write(`error: ${err.message}\n`)
    }
    socket.end()
  })
})
server.on('error', err => leave(`control pipe: ${err.message} (is Genie already running?)`, 1))
server.listen(PIPE)
