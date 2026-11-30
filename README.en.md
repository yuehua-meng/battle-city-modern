# Battle City · Modern Edition

**[▶ Play in your browser](https://yuehua-meng.github.io/battle-city-modern/)** · [简体中文](README.md) · **English**

**Single-player arcade defense** · Keyboard and touch controls · Play offline

Fire across a canal, blast a gap in a brick wall, and race back to defend the golden base. Three maps, three enemy tank types, and five power-ups fit into a browser game you can launch with a double-click.

[Download the ZIP](https://github.com/yuehua-meng/battle-city-modern/archive/refs/heads/main.zip) · [GitHub](https://github.com/yuehua-meng/battle-city-modern) · [Gitee](https://gitee.com/kongbaiblank/battle-city-modern) · [MIT License](LICENSE)

![A tank battle at the Frontier Outpost. The side panel shows base health, player armor, and a live radar map.](docs/images/battlefield.png)

## Play your first round

1. Download and extract the ZIP, then open **`index.html`** in your browser. The game opens in Chinese on your first visit. Select **English** in the top bar and click **Start mission**. You can switch languages during play, and the browser remembers your choice next time.
2. Move with **WASD** or the **arrow keys**. **Hold Space** to keep firing. On a touchscreen, steer with the left stick and hold the fire button on the right.
3. Defend the golden base at the bottom of the map. Clear every enemy to advance. Your score, remaining lives, and firepower carry over to the next sector.

| Sector | Field notes |
| --- | --- |
| **01 · Frontier Outpost** (边境前哨) | Water blocks tanks but lets shells through. Fire across the western canal and watch for return fire. |
| **02 · Frozen Corridor** (冻土走廊) | Tanks keep sliding on ice. Release the movement key early to stop behind cover. |
| **03 · Ironworks Defense Line** (熔铁防线) | Brick and steel divide the streets. Blast through brick to open a firing lane. At firepower level 3, you can punch through steel as well. |

### How many hits can you take?

Your base starts with **100 health** and loses **2 per enemy hit**. You start with three lives. Each tank has **5 armor** and takes no damage while its shield is active. Both the base and your current tank are fully repaired when you enter the next sector.

Destroy a flashing enemy tank to make a power-up appear. Extra supplies also spawn at regular intervals.

| Power-up | Effect |
| --- | --- |
| **Star** | Upgrades firepower, up to level 3. |
| **Shield** | Protects your tank for 8 seconds. |
| **Shovel** | Fortifies the walls around the base with steel for 12 seconds. |
| **Clock** | Freezes enemy tanks for 6 seconds. |
| **Bomb** | Destroys every enemy tank currently on the field. |

| Pause / resume | Restart the current sector | Mute / unmute |
| :---: | :---: | :---: |
| `P` or `Esc` | `R` | `M` |

## Under the hood

Canvas 2D draws the terrain textures, tank tracks, shell trails, and radar. Web Audio synthesizes gunfire and explosions as you play. The simulation runs at a **fixed 60 Hz**. The canvas scales with the device pixel ratio, and the browser saves your high score in `localStorage`.

| What would you like to change? | Start here |
| --- | --- |
| Design a sector or move cover | [Map layouts and terrain rules](src/map.ts) |
| Tune health, enemy pathfinding, or power-ups | [Game engine](src/engine.ts) |
| Change tank artwork, explosions, or sound effects | [Renderer](src/renderer.ts) · [Particle system](src/particles.ts) · [Audio synthesizer](src/audio.ts) |
| Remap controls or adjust the HUD | [Input and interface](src/main.ts) |

The repository includes a compiled `game.js`, so you can play immediately. After editing the TypeScript source, build from the repository root with TypeScript 5.9 or a compatible version, then run the regression tests with Node.js.

```sh
tsc -p tsconfig.json
node --test tests/engine.test.cjs
```

For a local HTTP preview, run `python -m http.server 8000 --bind 127.0.0.1` and open `http://127.0.0.1:8000/` in your browser.
