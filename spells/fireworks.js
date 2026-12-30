// Prints a fireworks show around a player, one command per line.
// Usage: node spells/fireworks.js <player> | node wish.js --file -
// Invisible markers form a ring, so a single command launches a rocket from each.
const RADIUS = 24
const POINTS = 8
const C = {
  red: 0xff2020, orange: 0xff8c00, gold: 0xffd700, green: 0x30ff50, aqua: 0x20ffff,
  blue: 0x3060ff, purple: 0xa020ff, pink: 0xff50c0, white: 0xffffff
}
const ints = names => `[I;${names.map(n => C[n]).join(',')}]`
const boom = (shape, colors, fade = ['white']) =>
  `{shape:"${shape}",colors:${ints(colors)},fade_colors:${ints(fade)},has_trail:1b,has_twinkle:1b}`
const rocket = (life, ...booms) =>
  `summon firework_rocket ~ ~ ~ {LifeTime:${life},FireworksItem:{id:"minecraft:firework_rocket",count:1,components:{"minecraft:fireworks":{flight_duration:1,explosions:[${booms.join(',')}]}}}}`
const at = (tag, cmd) => `execute at @e[type=marker,tag=${tag}] run ${cmd}`

function fireworks (player) {
  // Command messages are off during the show, so chat isn't flooded.
  const out = ['gamerule send_command_feedback false']
  // Ring positions sit on the surface, so rockets don't start inside hills or caves.
  for (let i = 0; i < POINTS; i++) {
    const tags = `"genie_fw","genie_fw${i}","genie_fw_${i % 2 ? 'odd' : 'even'}"`
    out.push(`execute at ${player} rotated ${i * 360 / POINTS} 0 positioned ^ ^ ^${RADIUS} positioned over motion_blocking run summon marker ~ ~1 ~ {Tags:[${tags}]}`)
  }
  out.push(`title ${player} actionbar {"text":"✨ Look up! ✨","color":"gold"}`)

  // 1. A rainbow runs around the ring, two opposite rockets at a time.
  const rainbow = ['red', 'orange', 'gold', 'green', 'aqua', 'blue', 'purple', 'pink']
  for (let i = 0; i < POINTS / 2; i++) {
    out.push(at(`genie_fw${i}`, rocket(26, boom('large_ball', [rainbow[i]]))))
    out.push(at(`genie_fw${i + 4}`, rocket(26, boom('large_ball', [rainbow[i + 4]]))))
  }
  // 2. Alternating volleys, four rockets each.
  out.push(at('genie_fw_even', rocket(30, boom('star', ['gold', 'orange'], ['red']))))
  out.push(at('genie_fw_odd', rocket(30, boom('burst', ['aqua', 'blue'], ['purple']))))
  out.push(at('genie_fw_even', rocket(34, boom('large_ball', ['pink', 'purple']), boom('star', ['white']))))
  out.push(at('genie_fw_odd', rocket(34, boom('large_ball', ['green', 'aqua']), boom('burst', ['gold']))))
  out.push(at('genie_fw0', rocket(30, boom('creeper', ['green'], ['green']))))
  out.push(at('genie_fw4', rocket(30, boom('creeper', ['green'], ['green']))))
  // 3. Finale: the whole ring, long fuses first so the layers overlap.
  out.push(at('genie_fw', rocket(44, boom('large_ball', ['gold', 'white']), boom('burst', ['gold', 'orange']))))
  out.push(at('genie_fw', rocket(36, boom('large_ball', ['red', 'pink'], ['gold']), boom('star', ['white', 'aqua']))))
  out.push(at('genie_fw', rocket(28, boom('large_ball', ['blue', 'purple', 'aqua'], ['pink']), boom('burst', ['white']))))
  out.push(at('genie_fw', rocket(40, boom('large_ball', rainbow, ['gold']), boom('star', ['gold']), boom('burst', ['white']))))

  out.push('kill @e[type=marker,tag=genie_fw]')
  out.push('gamerule send_command_feedback true')
  return out
}

module.exports = fireworks

if (require.main === module) {
  const player = process.argv[2]
  if (!/^\w{1,16}$/.test(player || '')) {
    console.error('Usage: node spells/fireworks.js <player>')
    process.exit(1)
  }
  console.log(fireworks(player).join('\n'))
}
