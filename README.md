# Midnight Rush · Git Dive

| Play online | Course |
| --- | --- |
| [Midnight Rush](https://orcawhisperer.github.io/midnight-rush/) | Race through 2026 in a 3D speedboat and chase a ghost. |
| [Git Dive Classic · Speedboat](https://orcawhisperer.github.io/midnight-rush/classic.html?mode=boat) | Race across the most recent 365 days and jump the crests. |
| [Git Dive Classic · Submarine](https://orcawhisperer.github.io/midnight-rush/classic.html) | Dive through the most recent 365 days and battle the Kraken. |

Enter a GitHub handle or profile URL in Midnight Rush, inspect the calendar and choose **Start race**. **Play demo** uses a fictional year. **Challenges** includes a [demo ghost](https://orcawhisperer.github.io/midnight-rush/#practice) you can watch or race right away. Midnight Rush needs WebGL 2 and a modern browser with compression streams.

[![A speedboat lines up for a jump through the contribution calendar](public/midnight-rush.jpg)](https://orcawhisperer.github.io/midnight-rush/)

## From the calendar to the course

The New Year's race uses January 1 through December 31, 2026. The server requests the public contribution calendar visible to a signed-out visitor, checks for each date and caches it for 15 minutes. These are contribution counts. They can include issues, reviews, pull requests, qualifying commits and shared anonymous activity. The game does not access repository contents. An unavailable calendar shows an error. The fictional demo is always a separate choice.

Each calendar day occupies 15 metres of the channel. One node on the water marks each date. The seven tiles in each row show the current week from Sunday to Saturday. Missing weekdays at the edges of the year stay empty. The banks show the same calendar in green, with a moving gold square at your current day. The miniature calendar tracks your position and running contribution total.

Monthly gates display the total for the month you are entering. The towers rise with daily activity, opening up the horizon during quiet weeks. Purple branches pass through actual streak boost rings. They visualize contribution streaks and do not describe branches in any repository. Pause and drag through the chart to read exact dates and counts. Both the public handle and the full sequence of counts and levels seed the course. Weekly intensity influences bends and buoy density. Streaks from the third day can add green boost rings, quiet days charge nitro faster, and the busiest month lights up gold. The year's highest day gets the big jump. Other ramps use high-activity dates with enough spacing for safe landings. Empty profiles still get ramps and rings.

## How to race

- Steer with A/D, the horizontal arrow keys or by dragging. Throttle is automatic. Use Space or tap the nitro gauge to boost. P or Esc pauses, M mutes.
- Aim between the dashed gold rails. The white marker predicts where you will settle when you release the steering. Ease off when it turns green and the assist will center you. Hold either direction to steer manually.
- Choose W or Up for a backflip, S or Down for a roll, or touch the trick buttons. You can choose a move as soon as the ramp cue appears or within 0.42 seconds after launch. Land upright to bank the trick.
- Collect rings, skim red buoys and land tricks to build up to a 4× multiplier. Missing a ring or hitting an obstacle resets the chain. A faster finish earns up to 100 points per second under 105 seconds.
- The 144 BPM racing instrumental was created with Sound. Web Audio varies percussion, octave accents and filtering with activity, streaks, speed and the tunnel. Pickup notes rise with your combo, and green rings light up the wake. The countdown synchronizes the last guitar hit with the finish and fireworks.
- The renderer uses Three.js with custom geometry, shaders, spray, a reflection pass and dynamic resolution. Local Barlow fonts, Octicons and node-qrcode are bundled in the playable download.

## Race your best

Once you finish a course, press the circular arrow to race your fastest ghost immediately. This stays local. Loading the same calendar again brings back the cyan ghost and its time. The fastest run for each course stays in this browser even after it drops out of the last 50 results. A different profile or changed calendar gets a separate record. Saved times are specific to the browser and site where you played.

Friend challenges keep the invited ghost and compete on points. Your own finish is still eligible for your best time. Watching a replay or revisiting a saved result never sets a record.

## Share a ghost

After midnight the boat continues on autopilot. Happy New Year, the score and **Share race** (or **Share rematch**) stay on the water as the fireworks and music continue. Use the top corners to return to the menu, pause the background or mute the music. Reduced motion starts the cruise paused. **Race log** reopens a saved finish. Your last 50 races stay on this device.

**Share race** opens the breakdown, replay and challenge options. Copy the link, use the device share sheet where supported, show a QR code, or choose WhatsApp, X, Telegram, LinkedIn or email. Each PNG scorecard includes the QR code. **Save playable file** includes the ghost, music and calendar for offline play. New profile lookups require the online game.

Opening the sharing options saves a replay online to create a short link. Anyone with it can read the public handle, dated counts and activity levels, points and controls. A friend can open the link or paste its 12-character code in **Challenges**. The game accepts previous full links and generates one if the short link service is unavailable or you are playing offline.

The simulation runs at 120 steps per second and consumes one recorded input byte every eight steps. Ramp assistance is recorded before playback. Both the short link service and the receiving game replay the frozen calendar and controls to calculate the result. The cyan ghost cannot collide with the player. Higher points win. These are friendly challenges without identity verification or a shared leaderboard.

[Course and simulation](rush/course.js) · [Calendar scenery](rush/history.js) · [Water tiles](rush/ripple.js) · [Replay format](rush/replay.js) · [Sharing](rush/views.js) · [Audio](rush/audio.js)

## Git Dive Classic

Open [Classic speedboat](https://orcawhisperer.github.io/midnight-rush/classic.html?mode=boat) or [submarine](https://orcawhisperer.github.io/midnight-rush/classic.html) directly. You can switch vehicles from the Classic menu and select **Midnight Rush 3D** to return. Both online games accept challenge links for either game under **Challenges**. Older Classic invitations still open the right vehicle.

[![Git Dive title screen](docs/git-dive.png)](https://orcawhisperer.github.io/midnight-rush/classic.html)

[Watch 19 seconds of gameplay with the music and effects](docs/gameplay.mp4)

## Challenge a friend in Classic

1. Choose **Speedboat** or **Submarine**. Use **Challenges → Start a challenge** and enter your GitHub username. You can also share a regular run or try the fictional demo.
2. Finish your run and select **Challenge a friend**. Copy the link, show the QR code, use the device share sheet where supported, or open WhatsApp, X or email. **Dive log** can reopen a saved score for sharing. Runs saved before challenges were added have no calendar snapshot.
3. Open the link or paste it into **Challenges → Join**. The invitation shows the mode, date range, chart and target. The live display tracks how many points you need. Ties require another run. Beat the score and choose **Challenge back** for a rematch.

Each link includes a readable snapshot of the handle, 365 dates and counts, activity levels, vehicle and score. The recipient can play even after the profile calendar changes. Only share a link if you are comfortable sharing that data. The link fragment stays in the browser when loading the game. Social sharing passes the invitation to the chosen service. The checksum catches damaged links. Scores use the honor system and can be changed by someone who edits a link. There is no shared account, leaderboard or notification service.

**Save playable file** creates a standalone HTML copy for desktop browsers. It can replay challenges and the demo offline. New profile lookups use the online game.

## Speedboat

[![Speedboat challenge](docs/speedboat.png)](https://orcawhisperer.github.io/midnight-rush/classic.html?mode=boat)

Steer with A/D, left/right or touch. The boat accelerates automatically. Chain gold rings to build a multiplier up to 4×. Use **Shift** to jump over red buoys or launch off a white crest. **Space** activates a 2.5-second boost that smashes through buoys. Rings and quiet days recharge the boost. Pause with P or Esc to inspect your year.

Each active seven-day stretch has a wave on its busiest day. Crest height and jump bonus follow the logarithm of the count relative to the annual peak. The contribution pattern seeds the racing line. Green markers on the edges use GitHub’s activity levels. Each ring is worth 50 points plus 5 per active day in its week, before the multiplier. The finish bonus is 50 points per second under 70 seconds, rounded to a whole point.

## Play locally

Use Node.js 22.18+ and npm. From the project directory run

```sh
npm ci
npm start
```

Open the local address printed by Vite. The default paths are `/` for Midnight Rush, `/classic.html` for the submarine and `/classic.html?mode=boat` for the Classic speedboat. Choose **Play demo** for a fictional year or enter a GitHub username, @handle or profile URL. Audio starts with your run. The speaker button remembers your mute preference.

## Submarine

| Action | Keyboard | Mouse or touch |
| --- | --- | --- |
| Move and aim your automatic cannon | WASD or arrow keys | Tap or drag in the water |
| Dash through enemies and mines | Shift | Dash button |
| Send a sonar pulse | Space | Sonar button |
| Pause and inspect the calendar | P or Esc | Pause button, then drag on the grid or slider |

Your cannon fires forward. Line up your shots on the purple drones. The armored orange ones shoot back. Keep collecting pearls and destroying enemies to raise your multiplier to 4×. A chain of 24 grants spread fire during the reef stages. A lightning cell restores a heart and grants 4.6 seconds of invincibility and rapid triple fire.

Each zone lasts 13 seconds. After the fourth, target the Kraken’s glowing core for double damage. Move out of its red target lane or interrupt the laser with sonar. Losing the fight lets you retry from the boss checkpoint.

## What the data means

Git Dive reads the latest 365 calendar dates visible to a signed-out visitor on the GitHub profile. [GitHub's contribution rules](https://docs.github.com/en/account-and-profile/reference/profile-contributions-reference) cover qualifying commits, issues, pull requests, reviews and other activity. Anonymous private activity may be included when a user shares those counts. The game has no access to private repository details or local Git logs.

- Pause for an interactive calendar with the profile counts, dates, activity levels, total contributions, active days and longest streak. The game preserves the Sunday-first weekday alignment and highlights the day under your submarine.
- Each day has one rock column. Its rise above the base is 160 × log(1 + daily count) / log(1 + peak count), rounded to whole pixels. Empty days sit at the base. Coral is decorative.
- Each active zone has a lightning cell on its busiest day, with ties going to the first. High-intensity days and every fifth consecutive active day can give gold pearls. Days off recharge sonar faster.
- Pearl positions, hazards, enemy formations, points and boss attacks are game mechanics. The game seeds a repeatable route with calendar data and gives quiet profiles some bonus pearls too.
- The [calendar service](server/github.ts) caches GitHub responses in memory for 15 minutes. Changes to GitHub's calendar markup or availability may interrupt lookups. The demo uses only bundled assets.

Win or lose, save a PNG postcard with the profile name, contribution grid and results. The latest 50 results and their calendar snapshots stay in this browser's local storage.

## Code and checks

[Simulation](src/dive.ts) · [Renderer](src/render.ts) · [Audio](src/sound.ts) · [Postcard generator](src/postcard.ts)

For development use `npm run dev`. Vite dev and preview both serve `/api/calendar` and `/api/replays`. Local short codes are stored in `node_modules/.cache/git-dive/races` and only work on that server. The public worker stores validated replay files in the `REPLAYS` bucket. A static copy of `dist/client/` can play the demo. Live profiles require the server route and network access. The hosted build uses `npm run build:site` with `dist/client` assets and a Worker in `dist/server`. Configure `VITE_CHALLENGE_ORIGIN` in `.env.local` to point full fallback links from your local game and downloaded files to a hosted copy. Without that setting, links use the current game location. A localhost address works on the same computer. Paste a full link to transfer a challenge between separate servers.

- `npm test` runs calendar, combat, scoring and playability tests.
- `npm run build` checks TypeScript and builds the browser app.
- `npm run test:browser` builds and exercises the app in Chromium. It uses /usr/bin/chromium when available. Otherwise install the test browser with `npx playwright install chromium`.

## GitHub Pages

Run `npm ci` with Node 22.18 or newer, then `npm run build:pages`. The project site serves the contents of `dist/pages` at `/midnight-rush/` from the `gh-pages` branch with a `.nojekyll` file. Keep the source on `main`. Any changes to the server must be deployed separately.

The [original site](https://git-dive-arcade.autumnalfly4096.chatgpt.site/) provides calendar lookups and replay storage. Pages uses a fragment for short links, so opening one directly works on static hosting. Both sites understand each other’s links. For a fork, update the base path in `package.json`, the endpoint in `src/hosting.ts`, and the permitted Pages origin in `server/replays.ts`.

## Credits

The 3D game uses [Three.js](public/credits/three.txt), [Barlow](public/credits/barlow.txt) and [Barlow Condensed](public/credits/barlow-condensed.txt). The [racing instrumental](rush/anthem.mp3) was created for Midnight Rush with Sound.

Thanks to [Han Wang (@handotdev)](https://github.com/handotdev) for [git.gp](https://github.com/handotdev/git-gp), which inspired the idea of turning a personal contribution calendar into a playable world. Git Dive has its own code, mechanics and art. [Art notes](ART.md) contain the production prompts. The original instrumental [Rip Current](public/audio/rip-current.mp3) was generated for this game with Sound. The game synthesizes effects using Web Audio. Local fonts are [Jersey 10](public/credits/jersey-10.txt) and [Space Grotesk](public/credits/space-grotesk.txt). The GitHub mark comes from [Octicons](public/credits/octicons.txt). QR codes use [node-qrcode](public/credits/qrcode.txt).
