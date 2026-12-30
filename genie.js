// Joins the LAN world as an offline player and runs commands sent by wish.js.
// Usage: node genie.js [port] [host]   (defaults come from config.local.json)
const fs = require('fs')
const net = require('net')
const path = require('path')
const mc = require('minecraft-protocol')
const { PIPE } = require('./pipe')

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

let ready = false
let replies = null // collects server messages while a command is running

client.on('systemChat', ({ formattedMessage, positionId }) => {
  if (positionId === 2) return // action bar
  const text = render(formattedMessage)
  log('[server]', text)
  if (replies) replies.push(text)
})
client.on('playerChat', m => log('[chat]', render(m.senderName), ':', m.plainMessage ?? render(m.formattedMessage)))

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
        const out = await enqueue(command)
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
