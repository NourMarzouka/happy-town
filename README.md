# Happy Town 🏡🌳🚗

A small 3D city builder for kids aged 5 to 10. It runs in any web browser, on computers and tablets.

Build roads and homes, then keep everyone happy with power ⚡, water 💧, shops 🛒 and parks 🌳.
Bubbles above homes show what people need, and the hint card points at the button that fixes it.
There is no way to lose: a grumpy town just asks for help.

**▶ Play:** https://marzouka-kids.github.io/happy-town/
**⬇️ Play offline:** [HappyTown.html](https://github.com/Marzouka-kids/happy-town/releases/latest/download/HappyTown.html)

🤍 تصميم: نور الدين صلاح — صدقة جارية عن والديه، غفر الله لهما

## Places to build
Roads, homes, shops, parks ⛲, playgrounds 🛝, wind turbines ⚡, water towers 💧, schools 🏫, mosques 🕌, rescue stations 🚒, hospitals 🏥 and a fun fair 🎡.
Bigger buildings unlock as the town grows.

## Surprises and rescues
- 🔥 Fires: tap the fire to spray water, or build a rescue station and a fire truck drives out.
- 🤒 Sick people: build a hospital and an ambulance drives out to help.
- ❄️ Winter: snow falls and covers the roads. Tap snowy roads to clear them, or let the rescue station's snow plows do it.

## My towns and lands
- 🏘️ Keep as many towns as you like. Each one is saved on its own; 🗑️ removes one (tap twice).
- 🗺️ Before a new town starts, pick the land: 🌳 green land, ⛰️ mountains with snowy peaks, 🏜️ desert with palms, cacti and camels, or a bit of everything. Tick 🎨 ♾️🪙 for unlimited coins.
- 🗣️ Read-aloud and 🎵 background music are turned off for now. To bring them back, set `VOICE` or `MUSIC` to `true` in `src/features.js` (their buttons come back too). When on, goals, tips and building facts are read aloud in Arabic or English for children who can't read yet. The game uses the clearest voice on the device; Microsoft Edge on Windows, Android and iPhone/iPad have good Arabic voices.
  Arabic speech uses fully vowelled text (`src/say-ar.js`) with numbers written as words.
  For a natural voice, record every sentence once with a speech service:
  `TTS_URL=... TTS_KEY=... TTS_VOICE=... npm run voice` fills `src/voice/clips.json`, and the game then plays those clips (still offline).

## A living town
- 🚶 People walk on the pavements, some with their dog. Tap someone to see what they wish for.
- 🐶🐱 Pets play in parks and playgrounds, 🦆 ducks swim around the island, birds and butterflies fly about. Tap them to say hello.
- 💎 A treasure chest sometimes hides on the grass. Tap it for coins.
- 🌧️ Rain showers end with a 🌈 rainbow. A happy town has 🎆 fireworks in the evening.
- ⛺ → 🚀 The town grows from a tiny village to a future city, with balloons and fireworks at each new level. Tap the town name to change it.

## Adventures
Eight short missions from the start screen: ❄️ Snow storm, 🔥 Fire rescue, 🚑 Get well, 🛝 Kids' town, 🐱 Lost kittens, 🌱 Green town, 🎁 Gift day and 🌙 Eid joy.

## More to do
- 🚗 Drive your own car around town, or 🚶 walk. Use the big arrow buttons or the keyboard arrows. Drive to treasure and kittens to collect them.
- 📷 Take a photo of your town and save it.
- ↶ Undo the last thing you built.
- 👆 Tap a home to paint it 🎨 a new colour or hang 🏮 lanterns. Every building has a little fact 💡.
- 🔈 Tap the goal card to hear it again.

## How to play
- Pick a tool at the bottom, then tap the map to build. Drag to draw long roads.
- 👆 Look: drag to move around, tap a building to see what it needs.
- Two fingers (or right mouse button) move and zoom the camera. The side buttons turn and zoom too.
- 🚜 removes things and gives half the coins back.
- 🌲 plants a tree. Trees near homes make people a little happier.
- Finish goals to earn ⭐ and bonus coins. Homes grow bigger when people are happy.
- The game saves itself in the browser.

## Languages
English and Arabic (العربية), with right-to-left layout. Use the 🌐 button on the start screen. Arabic is picked automatically when the browser is set to Arabic.

## Play offline
Run `npm run build:offline`, then open `dist/HappyTown.html` by double-clicking it. It is one file with everything inside, so it works with no internet, and you can copy it to a USB stick or send it to someone.

## Development
```
npm install
npm run dev     # local play
npm run build   # makes the dist/ folder (about 700 KB)
```
Everything (3D models, sounds, music) is made in code with [three.js](https://threejs.org) and Web Audio, so there are no asset files.

After changing the game, build the offline file again and replace the one in the `offline` release:
`gh release upload offline dist/HappyTown.html --clobber`

## تنبيه وإخلاء مسؤولية · Disclaimer
تُقدَّم اللعبة كما هي، دون أي ضمان، والمصمّم غير مسؤول عن طريقة استخدامها ولا عن أي عواقب أو أضرار تنتج عن استخدامها. يُستحسن أن يلعب الأطفال تحت إشراف الأهل.

The game is provided as is, without any warranty, and the designer is not responsible for how it is used or for any consequences or harm resulting from its use. Children should play under parental supervision.
