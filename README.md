# Lanterna

**A daily game for Reddit.** Every night, carry a lantern into the dark, gather glowing seeds, and plant them to grow one shared garden of light, a little closer each day to the heart of the world.

Everyone in the subreddit tends the same garden. What you plant tonight lights the way for everyone tomorrow.

Built on Reddit's Developer Platform (Devvit Web) for Reddit's Game of the Day Hackathon 2026.

---

## How to play

A night takes two to three minutes. The **?** button in the top corner opens a legend of every seed and what it grows into.

### 1. Open tonight's post

A new post, **"Night N · Lanterna"**, appears in the subreddit every day. In the feed it shows a live map of the shared garden, how close the next zone is, and how far the light has come toward the heart. Tap **Explore tonight** to open the game.

The start screen shows tonight's night number, the garden, a meter of the season's progress toward the heart, and thanks to whoever planted last night's gifts. On your first night, one line explains the goal.

### 2. Explore the dark

You start at the hearth with a lantern and **20 oil**.

- Walking on **lit ground is free**. Each step into the **dark costs 1 oil**.
- Your lantern lights the tiles right around you, so you can see what is nearby.
- **Seeds glow.** Common seeds show only in your lantern's light; uncommon seeds glow from 4 tiles away, rare ones from 7.
- Walk over a seed to pick it up.
- Rocks, thick trees and water block the way. Land beyond the dashed line is still closed: the light has to reach it first. Land the light has just reached is open to explorers straight away, with seeds of its own.
- A small **heart** badge on the edge of the screen always points toward the heart of the world.

Tap **Return to the garden** when you are done, or keep going until the oil runs out.

### 3. Plant your seeds

Back at the garden, small seed beds mark every tile where a seed can go: lit, free grass in land that is open or waking. Pick a seed, tap a bed, and watch the light spread. You decide where the light grows; out toward the heart, or to fill in the garden.

Seeds you leave unplanted fade at the end of the night. Tap any plant to see who planted it, on which night, and what it does.

### 4. See your night

The result card shows the garden after your night, how many seeds you found and tiles you lit, your streak of nights in a row, your place among the season's keepers, and how far your plants carried the light toward the heart ("You carried the light from 64% to 73% of the way to the heart"). From there you can join the discussion under tonight's post, subscribe to the subreddit, or open your stats.

### Controls

|                            | Phone                                                                                             | Desktop                                   |
| -------------------------- | ------------------------------------------------------------------------------------------------- | ----------------------------------------- |
| Walk                       | Tap a tile: the explorer finds the way there, preferring lit ground                               | Click a tile, or arrow keys / WASD        |
| Look around                | Drag the map; flick it and it glides on. The view comes back to the explorer as soon as they move | Drag with the mouse                       |
| Plant                      | Pick a seed below, tap a seed bed                                                                 | Same, with the mouse                      |
| Look around while planting | Drag or flick the map                                                                             | Drag with the mouse, or arrow keys / WASD |

---

## Seeds and plants

| Plant        | Rarity   | What it does                                                  |
| ------------ | -------- | ------------------------------------------------------------- |
| Glowsprout   | common   | Lights the tiles right around it                              |
| Lumen fern   | common   | Lights a small circle around it                               |
| Beacon bloom | uncommon | Lights a wide circle around it                                |
| Oilberry     | rare     | **Gift:** tomorrow, everyone carries more oil                 |
| Moon eye     | rare     | **Gift:** tomorrow, hidden rare seeds are marked for everyone |
| Root bridge  | rare     | **Gift:** tomorrow, roots bridge the water for everyone       |

Rare seeds are **gifts**: they add no light tonight, they help everyone tomorrow. The choice between "push the light myself" and "help the whole garden tomorrow" is yours. A gift works once per night however many people plant it, grows a little stronger the more gardeners plant it (up to a cap), and the next night's post thanks the first gardener to plant it and counts the others ("Thanks to u/name and 4 others, tonight everyone has +3 oil").

---

## The shared garden and the season

- **One world per season.** Each season generates a new world (grass, rocks, trees and water) split into a 7 × 7 grid of zones, with the hearth in the middle.
- **Light wakes the land.** When the garden's light reaches a closed zone, that zone starts to wake: from the next night you can explore it, find seeds there and plant in it. It wakes fully a few nights after the light reached it: two nights for the land around the hearth, five for the next ring, six for the far ring where the heart lies. Only light growing in land that is fully awake reaches further land and counts toward the heart. The start screen and the feed count the nights down ("New land wakes fully in 3 nights"). So there is always dark land to explore and to light up at the edge of the garden.
- **New seeds every night.** Each open zone gets five common seeds and one uncommon seed every night, plus two rare seeds far from the hearth. Everyone sees the same seeds, so a lucky find never puts one player above the rest.
- **The heart of the world** is a star in the far dark, three rings of zones away from the hearth. The season's goal is to bring the light all the way to it. Because each ring has to wake before the light can cross it, a season lasts at least two weeks (the heart can't be lit before night 14), however many people play. Every plant keeps the same light however many people play, so each seed still finds dark land worth lighting.
- **The finale.** When the light reaches the heart, a moderator closes the season: a finale post names the keepers who added the most light, every gardener who planted gets the flair **Keeper of season N**, and a new season starts in a fresh world.

---

## Your stats and the keepers

Open **Your stats and the keepers** from the start screen or the result card:

- **Your lantern:** your numbers for _this season_ (nights, seeds found, plants grown, tiles lit, gifts given, your rank) and for _all time_ (seasons, nights, seeds, plants, tiles lit, best streak).
- **Keepers of the season:** the ten gardeners who added the most light, with your own row highlighted even when you rank lower.

---

## Made for Reddit

- **A daily post** for every night, created automatically at 12:00 UTC.
- **A recap comment** on each new night: how many gardeners explored, rare seeds found, new plants, zones that woke fully, new land the light reached and the night it wakes fully, and thanks for the gifts.
- **Discussion and community:** the result card leads to the comments under tonight's post and invites you to join the subreddit.
- **Flair** for every keeper of a finished season, and **streaks** for coming back night after night.
- **Older posts still work:** opening a past night's post shows a banner and lets you play tonight.
- **Visitors** who are not logged in can look at the garden and the keepers; exploring asks them to log in.
- **An honest demo garden:** moderators can seed a new season with plants credited to "the founding gardeners", so nobody opens an empty world. It stops well short of the heart, and it never appears among the keepers.

### Fair play

Each player gets one night per day. The server replays every walk against the real map and oil, so paths cannot be faked; tiles and seeds are claimed atomically, so two gardeners never plant on the same spot or pick up the same seed twice.

### Accessibility

The game fits the viewport on phone and desktop, works with keyboard as well as touch, labels its canvas and controls for screen readers, and respects the system's **reduced motion** setting (no flicker, pulses or bursts).

---

## For moderators

Install the app on your subreddit from its page on developers.reddit.com. A season starts on its own with the first "Night 1" post. The subreddit menu then has four tools:

| Menu item                       | What it does                                                                      |
| ------------------------------- | --------------------------------------------------------------------------------- |
| Lanterna: start new season      | Asks for confirmation, then starts a new world for everyone                       |
| Lanterna: seed demo garden      | Plants a labelled demo garden over five nights, so the world feels alive          |
| Lanterna: advance to next night | Moves to the next night now instead of waiting for the daily tick                 |
| Lanterna: trigger season finale | Asks for confirmation, then posts the finale and gives every gardener their flair |

Turn on user flair in the subreddit's settings so the keepers' flair shows.

---

## Development

**Stack:** Devvit Web 0.15.3, React 19, Tailwind CSS 4, Vite, a Hono server on Devvit's Node runtime, Redis for storage, and a Canvas 2D renderer. Worlds and nightly seeds are generated deterministically from a seed, so client and server always agree on the map.

### Commands

| Command                  | What it does                                                         |
| ------------------------ | -------------------------------------------------------------------- |
| `npm run dev`            | Playtest on the dev subreddit, uploading a new version on every save |
| `npm run deploy`         | Type-check, lint and upload a new version (does not publish)         |
| `npm run test:unit`      | Run all unit tests (Node's built-in test runner)                     |
| `npm run test -- <file>` | Run one test file                                                    |
| `npm run test:types`     | Type-check the whole project                                         |
| `npm run lint`           | Lint the source                                                      |
| `npm run preview:local`  | Run the game locally with an in-memory server, without Reddit        |
| `npm run login`          | Log the Devvit CLI into Reddit                                       |

`npm run launch` submits the app for publishing; it is not used during the hackathon.

### Local preview

`npm run preview:local` serves the real player API and season logic over an in-memory store at http://localhost:5179/__preview. The control page shows the feed preview and the game side by side and can advance nights, seed the demo garden, start a new season or trigger the finale. Add `?user=name` to play as someone else, `?user=anon` to play logged out, and `?postNight=N` to open an older night's post.

### Project layout

```
src/
  client/          the game (game.html) and the feed preview (splash.html)
    screens/       start, explore, plant, result card, stats
    render/        the canvas renderer: terrain, light, darkness, plants, explorer
    game/          game state, input, copy, and small pure helpers
  server/
    routes/        player API, moderator menu, forms, scheduler, install trigger
    core/          nights and runs, seasons and finale, demo garden, storage
  shared/          world generation, light, planting rules, routes, shared types
tools/preview/     the local preview server
```
