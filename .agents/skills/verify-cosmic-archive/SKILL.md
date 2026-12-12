---
name: verify-cosmic-archive
description: Drive Luqmaan Sayed’s Cosmic Archive portfolio in Chrome after web UI, branding, routing, contact, shelf or helmet arcade changes. Capture desktop and touch evidence from a private production preview.
---

# Verify Cosmic Archive

Read [the feature map](features/README.md) first. This checks the SvelteKit portfolio, including starting, pausing and resuming both games. It does not certify campaign completion, delivery of mail or third-party destinations.

## Launch

From the repository root, use Node 22.17 or newer, npm and installed Google Chrome. On a fresh checkout run `npm ci`. Build once with `npm run build`. Do not rebuild, run sync or change files mid-verification. Concurrent builds need separate checkouts. Multiple drivers can share a finished build because each owns a loopback port and a new browser context. The public pages need no credentials, database or seeds. Books and projects ship in the checkout.

Follow the existing arcade scripts’ Playwright convention. If Playwright is not installed, run these lines in the same shell. They install the driver outside the project and use your existing Chrome.

```sh
verify_deps=$(mktemp -d)
npm install --prefix "$verify_deps" --no-audit --no-fund playwright-core@1.66.0
export PLAYWRIGHT_PATH="$verify_deps/node_modules/playwright-core/index.mjs"
export CHROME_CHANNEL=chrome
verify=.agents/skills/verify-cosmic-archive/verify.mjs
"$verify" doctor 1280
```

With a local Playwright installation and its Chromium, omit the install and both exports. Set the same `verify` variable. Every command starts and tears down its own Vite preview. A ready instance prints `Ready`, the journey, loopback URL and build fingerprint after rendering the homepage.

## Doctor

Run `"$verify" doctor 1280` first when anything looks wrong. It only reads the site. Require HTTP 200, local build entry files, Luqmaan’s heading, a decoded ROM logo and the painted helmet. A process listening on a port alone is insufficient. Read the report and failure screenshot before retrying. Rebuild if assets are stale. Do not point the helper at a developer’s server.

## Drive

```sh
"$verify" all 1280
"$verify" all 390
```

Replace `all` with an ID from the map for focused checks. Widths below 700 use touch and reduced motion. Larger widths use a desktop pointer and keyboard. Each journey begins at home in a fresh context. For a change spanning both layouts run both. Use `npm run check` for Svelte diagnostics and `npm run test:contact` for the API contract. The local preview has no deployed mail service. Never submit a valid enquiry during verification.

## Evidence

Each run prints its new `media/verification/<feature>-<width>-<suffix>/` folder. Keep the JSON report, screenshots and Playwright trace ZIPs together. Inspect the trace’s actions and DOM snapshots alongside the resulting screenshots. With the temporary installation, use `node "$verify_deps/node_modules/playwright-core/cli.js" show-trace path/to/navigation.zip` with the actual ZIP path. Report the exact journey, width and any missing preconditions. A screenshot alone cannot prove a click worked.

Check user-visible effects independently. Reload a filtered shelf, inspect PDF bytes, and verify that validation never sends data. The driver blocks and fails non-GET/HEAD requests, collects page errors and fails local HTTP errors except the host-only Vercel Insights script. It never substitutes a successful response. Existing arcade evidence scripts inject fixtures for visual states. Keep that evidence separate from unseeded play.

## Cleanup

The driver closes each disposable context, Chrome and its own Vite server in `finally`, including after assertion failures. Confirm exit code zero, an empty failures list, `cleaned: true`, and nonempty screenshots and trace files after exit. Never kill processes by name. After reviewing the traces, remove only the temporary install you created with `rm -rf -- "${verify_deps:?}"` and unset its exports. Preserve the evidence and do not commit browser traces.

## Helpers

[verify.mjs](verify.mjs) is executable. Its arguments are journey ID and viewport width. `"$verify" navigation 390` runs the navigation journey on touch. See [features](features/README.md) for the supported paths.
