# Testing the game

```
npm test                 an everyday patch: what your changes can break, and a short core
npm run test:full        a big release: everything, in every screen size
node test/run.mjs store  one area (or several)
node test/run.mjs ui29   one test
node test/run.mjs failed what failed the last time
```

The areas, and which files of the game belong to each, are the `AREAS` table in `run.mjs`. A new test has to be put in one, or nothing runs: say there what it protects. `npm test` looks at what has changed since your branch left main, and runs the areas those files belong to.

## The test clock

The screen tests open the real game in a browser, click through it and pause for animations, menus and the fight. `lib/clock.mjs` gives the page a clock the test moves on: a pause of three seconds has the game live through three seconds, every timer and frame in its order, as fast as the machine can work them out. Nothing in the game knows about it, and nothing in a test has to be written differently: use `page.waitForTimeout` and `page.waitForFunction` as usual.

- Any test run by itself (`node test/ui29.mjs`) plays in real time. So does `run.mjs` with `--real`. A test that only passes one way is relying on luck.
- Sound plays outside the page's clock, so the sound tests stay in real time (`REAL` in `run.mjs`).
- `r57` times how fast a big fight is calculated. It runs alone, at the end.
- Screenshots that only go to a file are skipped. `OF_SHOTS=1` takes them.

## Measuring is not testing

`curve.mjs`, `difficulty.mjs`, `idle.mjs` and `strats.mjs` fly whole missions with a bot and print numbers. They never fail, so no run includes them. Use them when the balance is what changed.

## Writing one that lasts

- Check what a player would notice, in the game as it is now. Don't check that something old is gone.
- If a check depends on the luck of one map, fly several and judge them together.
- Give a mission the gear and level it would really have. `curve-kits.json` has what a run has bought by each mission.
- Work out where something is on the screen right before clicking it: troops walk.

## What nothing here tests

Passing doesn't say anything about these. Look at them by hand when you change them.

- Real iPhones and Safari. `ios` is Chromium with an iPhone's size and touch.
- The PC download that `tools/package.py` builds.
- Whether the game feels fair or fun. The bots only measure who wins.
- Changing the language while the game is open. The texts themselves are tested.
- Sending feedback for real. The form is tested, the sending is not.
- How the Fleet Carrier and vehicles are drawn. Their rules are tested.
- Heat shimmer over hot ground.
- Foxholes joining up with trenches when you place one.
- The info that opens from the Helldiver bar.
- Trying a dropped Twitch connection again.

The list comes from recording which functions ran during the tests on 0.64.0.
