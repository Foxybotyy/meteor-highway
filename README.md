# Meteor Highway

**A meteor shower over a desert highway at dusk. You stand beside a pickup with its lights on and watch it come down.**

Every surface, plant, vehicle, fire and cloud of smoke is made in code with Three.js. There are no 3D models, textures or photographs.

![Meteors hit the desert behind the pickup](pictures/impacts.jpg)

> The scene has loud impacts, bright flashes and camera shake.

| | |
| --- | --- |
| ![The first trails](pictures/first-trails.jpg) | ![The dust wall rolls in](pictures/dust-wall.jpg) |
| ![Fires in a crater](pictures/crater-fires.jpg) | ![After the shower](pictures/aftermath.jpg) |

## Open it

Download **[Meteor-Highway.html](Meteor-Highway.html)** and open it in Chrome or Edge. It is one file, works offline and has the sound in it. You need a desktop graphics card.

**[Meteor-Highway-Studio.html](Meteor-Highway-Studio.html)** is the scene editor.

## Build it yourself

You need [Node.js](https://nodejs.org/) 22 or newer.

```sh
git clone https://github.com/Foxybotyy/meteor-highway.git
cd meteor-highway
npm install
npm run build
```

This makes `dist/index.html`, the scene, and `dist/studio.html`, the editor.

Your own build is silent. The recordings came from ElevenLabs, whose terms do not allow sharing them as separate files, so they are only inside the finished pages. To add your own, put `rumble`, `blast`, `crack`, `roar`, `debris`, `gust` and `dusk` in `shower/sounds` as MP3 files.

## Controls

| Key | What it does |
| --- | --- |
| Space | Pause |
| R | Start again |
| Time bar | Move forward or back |
| **Call a meteor** | Click the desert to choose where it lands |

In the editor, click a prop and Shift-drag it. The Shower tab sets the amount, size, wind and volume. Ctrl S saves in your browser. Play lets you walk with WASD, and Esc returns to the same view.

## How it was made

1. **A concept picture** set the mood: a pickup, an empty road and a sky full of trails.
2. **The gas station already existed.** It comes from the same place as [Last Call at Mesa](https://github.com/Foxybotyy/last-call-at-mesa).
3. **One clock runs everything.** Lights, smoke, dust and craters are worked out from the time, so the shower can be paused and run backwards.
4. **Smoke is marched through 3D noise** at half size, then joined to the picture by depth, so it passes behind the truck and the hills.
5. **Impacts change the place.** They cut craters in the desert, clear the bushes, throw earth and send a shock wave to the station.
6. **Sound arrives late.** Each blast is heard after it is seen, at 343 metres a second.

## The code

| Folder | What it holds |
| --- | --- |
| `shower/` | The meteors, smoke, impacts, craters and sound |
| `station/` | The gas station, pickup, desert and plants |
| `engine/` | The Aether engine |

| File | What it does |
| --- | --- |
| `shower/show.js` | The script of events, and the lights, shake and shock wave |
| `shower/trails.js` | Burning heads and smoke trails |
| `shower/impacts.js` | Thrown earth, fireballs, crater fires and the dust wall |
| `shower/craters.js` | Holes in the desert, flying clods and cleared bushes |
| `shower/smoke.js` | The 3D noise and light shared by all smoke |
| `shower/sound.js` | Places the recordings on the clock |

## Tests

```sh
npm test
```

The tests need Google Chrome. Run one part with `node test.mjs shower`, `edit`, `visit`, `phone` or `mouse`. The scene has only been tested on Windows.

## Credits

Built on [Three.js](https://threejs.org/). The sounds were generated with ElevenLabs through FAL.

## License

The code and pictures are under the MIT License, except for `engine/`, which is all rights reserved, and the sounds inside the finished pages, which may not be taken out and reused. See [LICENSE](LICENSE).
