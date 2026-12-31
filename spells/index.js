// Every spell takes a player name and returns a list of steps:
//   'command'                          run a command
//   5000                               wait (milliseconds)
//   { every: 250, for: 5000, run: [] } repeat commands, taking turns
const fireworks = require('./fireworks')

const MINUTE = 60_000
const say = (p, text) => `title ${p} actionbar {"text":"${text}","color":"gold"}`
const effect = (p, name, level = 0, seconds = 60) => `effect give ${p} ${name} ${seconds} ${level} true`

// Resistance protects from getting squashed when growing inside a small space.
const resize = (p, id, amount, text) => [
  effect(p, 'resistance', 4, 70),
  `attribute ${p} scale modifier add genie:${id} ${amount} add_multiplied_base`,
  say(p, text),
  MINUTE,
  `attribute ${p} scale modifier remove genie:${id}`
]

// Arrows fall on a patch 7 blocks wide, 7 to 14 blocks in front of the player.
// Nobody can pick them up, and they vanish 5 seconds after landing.
const arrow = (p, i) =>
  `execute at ${p} rotated ~ 0 run summon arrow ^${i * 3 % 7 - 3} ^10 ^${7 + i * 5 % 8} {Motion:[0.0,-1.5,0.0],pickup:0b,life:1100s}`

module.exports = {
  fireworks,
  tiny: p => resize(p, 'tiny', -0.8, 'You are tiny!'),
  giant: p => resize(p, 'giant', 16, 'You are a GIANT!'),
  normal: p => ['tiny', 'giant'].map(id => `attribute ${p} scale modifier remove genie:${id}`),
  moon: p => [effect(p, 'jump_boost', 4), effect(p, 'slow_falling', 0, 65), say(p, 'Moon gravity!')],
  regen: p => [`give ${p} potion[potion_contents={potion:"minecraft:strong_regeneration"}]`],
  volley: p => [
    say(p, 'Volley!'),
    'gamerule send_command_feedback false',
    { every: 100, for: 3000, run: Array.from({ length: 30 }, (_, i) => arrow(p, i)) },
    'gamerule send_command_feedback true'
  ],
  trail: p => [
    say(p, 'You are a wizard!'),
    'gamerule send_command_feedback false',
    {
      every: 250,
      for: 2 * MINUTE,
      run: ['end_rod', 'witch', 'heart', 'happy_villager', 'enchant', 'soul_fire_flame']
        .map(kind => `execute at ${p} run particle ${kind} ~ ~0.4 ~ 0.3 0.3 0.3 0.02 6`)
        // Again, in case a fireworks show ended and turned messages back on.
        .concat('gamerule send_command_feedback false')
    },
    'gamerule send_command_feedback true'
  ]
}
