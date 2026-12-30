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

module.exports = {
  fireworks,
  tiny: p => resize(p, 'tiny', -0.7, 'You are tiny!'),
  giant: p => resize(p, 'giant', 2, 'You are a GIANT!'),
  normal: p => ['tiny', 'giant'].map(id => `attribute ${p} scale modifier remove genie:${id}`),
  moon: p => [effect(p, 'jump_boost', 4), effect(p, 'slow_falling', 0, 65), say(p, 'Moon gravity!')],
  regen: p => [`give ${p} potion[potion_contents={potion:"minecraft:strong_regeneration"}]`],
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
