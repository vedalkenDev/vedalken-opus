---
name: verify-cosmic-archive
description: Check vedalken.dev (the Cosmic Archive portfolio) in a real browser before calling a change done. Use after any change to its pages, styles, motion, contact form, shelf, workbench or arcade, and when asked whether a page is broken, slow or ready to push.
---

# Verify Cosmic Archive

The question is always the same: **what would a visitor notice?** From the repository root:

```sh
npm run verify
```

It builds the site if anything changed, works out which journeys your changes can reach, runs those on a desktop and a phone, and opens every page on both. It ends with `N passed, N failed` and exits 1 on any failure. A failure names the last step that worked and saves a picture in `media/verification/latest`, which each run replaces.

| To | Run |
| --- | --- |
| Check one thing while working | `npm run verify -- contact --phone` |
| Check everything, with reduced motion too | `npm run verify -- all` |
| See what it saw | add `--shots` |
| Step through a failure | add `--trace`, then `npx playwright-core show-trace <zip>` |
| Measure what a page costs | `npm run verify -- speed /about` |
| Compare with another build | `npm run verify -- speed /about ../old/build` |

Journeys: `navigation studio workbench work inspection shelf contact arcade lost`. Screens: `--desktop --phone --still`.

## Before you say it works

1. **Run it.** Passing means nothing visitors do in those journeys broke. It does not mean the change is good.
2. **Look.** Run the journey nearest your change with `--shots` and open the pictures. No check here can see ugly, cramped or off-brand.
3. **Cover what you added.** If your change could break without a journey failing, add a step. Then break it on purpose and watch the step fail. A check you have never seen fail is a guess.
4. **Measure motion and anything heavy.** Use `speed`, and compare with the build from before. If it says not to trust the numbers, don't.
5. **Say what you didn't check.**

Also run `npm run check` for types, `npm run test:contact` for the mail function, and `./play verify` for game rules. The journeys only prove both games open, play, pause and close. Saves and the guardian fight have their own script, which needs Google Chrome installed: `PLAYWRIGHT_PATH=node_modules/playwright-core/index.mjs CHROME_CHANNEL=chrome node scripts/arcade-evidence.mjs`.

## When something fails

Decide which is wrong, the site or the check, before touching either.

- The wording or path changed on purpose: update the step in [journeys.mjs](journeys.mjs) in the same commit.
- Otherwise it is a bug. Fix the site. Never loosen a check, add a wait or skip a step to get a pass.
- Fails once, passes the next time: a real visitor can hit that too. Run it with `--trace` and find out why.

## Limits

- Only Chromium. Safari, Firefox and real phones are untested, so say so when it matters.
- `phone` is a 390px touch screen on this computer. `speed` slows it four times to stand in for a mid-range phone.
- No email is ever sent. The driver answers for `/api/contact` and stops anything else a page tries to send. To test real delivery, follow [the contact guide](../../../docs/contact-form.md), with permission.
- It never touches the live site, and always uses a new, empty browser profile.
- It finds Ardia, Chrome or Chromium by itself. For another one, set `VERIFY_BROWSER` to its path.

## Changing it

[journeys.mjs](journeys.mjs) is the only list of what is covered. A journey is a function plus `needs`, the files it is really about. Anything those import counts too, so a change to them picks the journey. Find things by the words and roles a visitor gets, not by class. Call `shot('name')` after each step that changes the page: it also fails if the page scrolls sideways.

Things that have caught people out:

- Try choices in more than one order. The contact letter only broke on phones when a reason was picked before a name was typed.
- The shelf paints every book first, then filters. Wait for the clear button.
- The four helmet taps must land within five seconds of each other.
- Turning the phone during Cosmic Knight pauses it. Press Resume.
