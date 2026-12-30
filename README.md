# Whimsical Minecraft Genie 🧞

A genie that joins your Minecraft LAN world as an extra player and grants wishes by running commands.
It needs no mods, no server changes and no Minecraft install on the computer it runs on.

## What you need

- [Node.js](https://nodejs.org) (built and tested with v25)
- A Minecraft **Java Edition** world opened to LAN with **Allow Commands: ON**
- A world that accepts offline players, because the genie has no Minecraft account

Tested with unmodded Minecraft 1.21.11.

## Setup

```
npm install
```

Copy `config.example.json` to `config.local.json` and fill it in:

| Setting    | Meaning                                                        |
|------------|----------------------------------------------------------------|
| `host`     | IP address of the computer hosting the world                   |
| `port`     | Port shown in chat when the world is opened to LAN             |
| `username` | The genie's player name                                        |
| `version`  | The exact Minecraft version                                    |

The port usually changes each time the world is opened.

## Use

Start the genie and leave it running (Ctrl+C makes it leave):

```
npm run genie
```

To use another port without editing the config: `node genie.js 12345`

Then make wishes from a second terminal:

```
node wish.js "time set day" "weather clear"
node wish.js --file my-spell.txt
```

A spell file has one command per line. Lines starting with `#` are ignored.
In PowerShell, use a file for commands that contain `"` quotes.

## Spells

Scripts in `spells/` print commands, which you pipe to the genie.

**Fireworks:** a show of about 25 seconds in a ring around a player.

```
node spells/fireworks.js PlayerName | node wish.js --file -
```

Change `RADIUS` at the top of the file to move the ring closer or further away.

The spell turns command messages off during the show to keep chat clean, then turns them on again.
If a show gets interrupted, turn them back on with `node wish.js "gamerule send_command_feedback true"`.

## Good to know

- **Back up the world first.** Commands like `/fill` and `/kill` can't be undone.
- **Allow Commands normally applies to everyone** who joins, not just the genie.
- **Keep it on your home network.** Don't forward the game's port on your router.
- **Speed limit:** about 6 quick commands, then one per second, to avoid a spam kick.
- The genie switches itself to spectator mode when it joins.
- `wish.js` talks to the genie through a local pipe, so the genie opens no network port.

## Troubleshooting

| Problem | Try |
|---|---|
| `Cannot reach Genie` | Start it with `npm run genie` |
| `is Genie already running?` | Stop the other copy first |
| Can't connect, or it times out | Check the host and port, and that the world is still open |
| Commands are unknown or refused | Reopen the world to LAN with Allow Commands on |

## Files

- `genie.js`: joins the world and runs commands
- `wish.js`: sends commands to the running genie
- `pipe.js`: the local pipe address they share
- `spells/`: scripts that generate commands
