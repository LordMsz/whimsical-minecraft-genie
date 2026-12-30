// Sends commands to a running genie.js.
// Usage: node wish.js "time set day" "weather clear"
//        node wish.js --file spells/party.txt   (one command per line, # = comment)
const fs = require('fs')
const net = require('net')
const { PIPE } = require('./pipe')

const args = process.argv.slice(2)
const commands = args[0] === '--file'
  ? fs.readFileSync(args[1] === '-' ? 0 : args[1], 'utf8').split(/\r?\n/).map(l => l.trim()).filter(l => l && !l.startsWith('#'))
  : args

if (!commands.length) {
  console.error('Usage: node wish.js "<command>" ["<command>" ...] | --file <path, or - for stdin>')
  process.exit(1)
}
const socket = net.connect(PIPE, () => socket.write(JSON.stringify(commands) + '\n'))
socket.on('error', err => {
  console.error(`Cannot reach Genie (${err.code}). Is "npm run genie" running?`)
  process.exitCode = 1
})
socket.pipe(process.stdout)
