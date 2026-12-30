# Vedalken Opus

Luqmaan Sayed’s portfolio. He is a web designer and developer in Durban, transitioning into product. Vedalken.Dev is the brand: ASCII, glitch, cosmic.

This README is the on-repo brief so a new agent can run, change, and ship without the Vedalken Dev Project chat. Do not invent extra constraints. If a preference and this tree disagree, prefer the code plus the notes below.

**Owner:** Luqmaan Sayed (`vedalken.dev@gmail.com`). Do not merge pull requests unless he asks.

## What the site is

The prerendered site includes a homepage, project case studies, an about page, and a personal book shelf.

- The homepage introduces Luqmaan, shows the interactive ASCII helmet, and lists featured work and AI tools.
- Shipped AI work leads: Neomedic, AI agents for designers, AH Grocers, then Leaflet to feed. PlanCheck, Cosmic Archive ASCII and Toolmac follow. Their data lives in `src/lib/projects.ts`.
- Activate the helmet four times, with less than five seconds between activations, to open the game selector. Cosmic Arcade has 90 waves across ten worlds. Cosmic Knight has 66 missions across six sectors. Each game loads on demand. See [arcade design principles](docs/arcade-design-principles.md).
- The contact form supports direct delivery through `/api/contact` when configured, with a mail-app fallback. See [contact delivery](docs/contact-form.md).
- The shelf has category, author, and series filters and reveals ASCII versions of the book covers.

Routes include `/`, `/work`, `/work/[slug]`, `/work/ai`, `/work/earlier`, `/work/for-recruiters`, `/work/ai-training`, `/shelf`, and `/about`. The site index opens with Ctrl/⌘K and searches projects, pages and CVs (`src/lib/components/GameMenu.svelte`). Its pictures live in `static/index`. Stars are hidden below 960px.

Local checkout on Luqmaan’s machine is often `~/Documents/projects/vedalken.dev`. Same GitHub repo: [vedalkenDev/vedalken-opus](https://github.com/vedalkenDev/vedalken-opus).

## Stack

- **SvelteKit 3** (`@sveltejs/kit` ^3) + **Svelte 5 runes** (forced in `vite.config.ts`)
- **Prerender** everything (`src/routes/+layout.ts` → `export const prerender = true`)
- **`@sveltejs/adapter-static`** (wired on the SvelteKit Vite plugin in `vite.config.ts`; there is no separate `svelte.config.js`)
- **Scoped styles + Tailwind CSS 4 pilot.** The contact form imports `contact-utilities.css`, which scans only `Contact.svelte` and generates `tw:` utilities without Preflight. The palette stays in CSS variables on `:root`. Helmet and cart art are canvas.
- **GSAP** only if a real sequence needs it. React is not a better host for this site.
- **Node `>=22.17`**
- Imports: `#lib/*` → `src/lib/*`

```sh
npm install
npm run dev          # vite dev
npm run build        # static output in build/
npm run preview
npm run check        # svelte-check
```

Do not send Luqmaan localhost links (he often checks from his phone). Put preview evidence in the Project store `media/` instead.

## Identity

[ROM](static/brand/rom.svg) is the primary mark for the site header and arcade cabinet. Use the [small drawing](static/brand/rom-16.svg) at 16px. Preserve the stepped silhouette and original visor colours. The interactive ASCII helmet remains the homepage artwork. See the [brand study](docs/brand/index.html) for size and colour proofs.

## Palette

CSS variables in `src/routes/+layout.svelte`. Visor gradient is **light only**, never body text. Cream on charcoal is fine; violet/blue on charcoal is not. Page ground is near-black (not charcoal fills). No full-page scanline overlay.

| Token | Hex | Use |
|---|---|---|
| ground | `#050508` | page |
| charcoal | `#242A30` | cartridge plastic, helmet side/neck |
| cream | `#F4F3E8` | text, helmet shell highlight |
| off-white | `#d0ccbe` at 0.8 | even second shell colour next to cream, not a receding shadow |
| violet | `#592AA4` | visor loop (start/end) |
| blue | `#4277A2` | visor |
| teal | `#3FB6AF` | visor |
| sage | `#939E7A` | visor |
| amber | `#C18D5D` | visor |
| coral | `#D96350` | visor |

Helmet canvas also uses cream `[0xf4, 0xf3, 0xe8]` and charcoal `[0x24, 0x2a, 0x30]`.

## Helmet (do not regress)

Source: `src/lib/components/Helmet.svelte` + `src/lib/helmet-cells.ts`.

**Look AT the pointer.** Keyword AT. The visor gazes at the pointer’s **current** screen position. The helmet stays planted; only orientation changes (critically damped yaw/pitch around the visor centroid). After project, the visor glyph centroid is re-centered so the head does not slide.

Do **not**:

- translate / lerp the helmet toward the cursor
- chase cursor velocity / trajectory (“where it’s going”)
- invert look-at axes
- morph ASCII in `Helmet.svelte` as the design source

Color or shape of the helmet goes **Blender CLI on the GLB → forward transparent render → ASCII cells**. `DEPTH_LEVELS` is **exactly 35**.

**Visor glyphs stay fixed** as one flat block each: `▒ ▓ █` (`VISOR_BLOCK`). Glyph type does not change with color. Color walks the palette via a 3×3 vector field (`VISOR_FLOW`) and domain warp. `FLOW_RATE = 3.2` (wall-clock multiplier so the flow reads in about a second; field speeds are 0.12–0.22 rad/s of that time). Reduced motion: yaw/pitch frozen, visor time `t = 0` (static color).

Other helmet rules already in the component:

- Shell fill even `▓` (no full-block `█` on cream). PNG/letters stay on silhouette and visor opening.
- One-cell lip shift on glass only. No second offset glyph on the glass.
- The homepage renders a still of the helmet before JavaScript starts. The live canvas takes over once it has drawn a full frame. Reduced motion uses a still frame throughout.
- Durban weather via Open-Meteo, Celsius only, ~3h cache (`src/lib/weather.ts`). Cues draw in **front of the shell, never on the visor**, and wait until the shell is in.

Disqualified (do not retry): depth-jump rims that brighten or thicken glyphs; rewriting glyph weight or size from depth; full-block `█` on the cream shell. Those flattened the shell into one blob around the visor.

## Featured projects

The homepage lists featured projects from `src/lib/projects.ts` and links to their case studies.

| Slug | Title | Notes |
|---|---|---|
| `toolmac` | Toolmac | Online store. |
| `plancheck` | PlanCheck | Drawing checks for South African architects. |
| `ascii-image-generator` | Cosmic Archive ASCII | [Live generator](https://vedalkendev.github.io/ascii-image-generator/) and [source](https://github.com/vedalkenDev/ascii-image-generator). |

Fatima Studio is a separate project. Do not add it to the homepage without instruction. The `vedalken-dev/vedalken.dev` Origin repository mirrors the old site; do not overwrite it without confirmation.

## Shelf

`/shelf` is Luqmaan's library. It shows the real covers of books he owns, with cover-derived glows and ASCII artwork revealed on hover, touch, or keyboard activation.

1. Add `{ "isbn", "title", "author" }` to `src/lib/shelf.json`. Include `category` and, for books in a series, `series` to make them filterable. ISBNs can include hyphens. Use only books Luqmaan lists. Do not invent any.
2. Optional: put a photo of his own edition at `assets/shelf-sources/<isbn>.jpg`. If there is none, the script uses Amazon's full-size cover (about 1700px wide), then falls back to Open Library (333px).
3. Run `node scripts/shelf.mjs` (add `--force` to rebuild every cover). It writes `static/shelf/<isbn>-600.webp` and `<isbn>-1200.webp`. It needs `cwebp` and `sips` (macOS).

If a listed book has no WebP, prerender fails with a 404. That is on purpose.

## Git workflow

GitHub is at https://github.com/vedalkenDev/vedalken-opus. Check `git status -sb` and fetch before relying on branch status. Do not merge pull requests without Luqmaan's instruction. Keep the GitHub `origin` remote; `origin-cursor` is a separate remote.

XP cursors live as CSS `cursor: url()` in `src/routes/+layout.svelte` (`static/cursors/*.png`). Fine pointer and no reduced motion use custom cursors. Coarse pointer and reduced motion use native cursors.

## Graphify before edits

Before editing this site or the ASCII generator, query the Graphify knowledge graph for dependencies.

- Skill: `.cursor/rules/graphify.mdc` (project-scoped; `graphify cursor install --project`)
- Source: https://github.com/Graphify-Labs/graphify
- If `graphify-out/` is missing, build with `/graphify .` first, then query
- Activate in Cursor with `/graphify`
- Do not skip the query because the files “look small”
- Do not commit `graphify-out/`, secrets, or huge binaries

This cloud checkout may not include `.cursor/rules/graphify.mdc`. If the file is present, follow it. Tracker/docs-only bookkeeping can skip Graphify.

## Prove it works

After any claimed completion (code, UI, motion, export, preview), run **Prove it works** (`/prove-it-works`):

1. Restate every clause of the request.
2. For motion/animation, research current practice this run (start at https://animations.dev and https://www.easing.dev). Save URLs. Do not ship a canned invert, a single-axis scroll, or a default lerp because it was nearby.
3. Exercise the **real** surface. One still is not enough for motion. Drive the named gesture (pointer left/right/up/down; visor over several seconds).
4. Hit edges that used to fail (reduced-motion static visor, opposite cursor axis, high cols, export vs preview).
5. Compare evidence to the request. Missing clause → not done.
6. Evidence files go under the Project store `media/` before telling Luqmaan it is finished.

Helmet look-at is not done unless proof shows the visor **facing** the pointer’s current position (not sliding, not chasing trajectory). Visor flow is not done unless proof shows multi-directional color.

## Layout of the tree

| Path | Role |
|---|---|
| `src/routes/+layout.svelte` | chrome, palette, XP cursors, stars, command palette |
| `src/routes/+page.svelte` | homepage: introduction, helmet, work, arcade entry, contact |
| `src/lib/components/Helmet.svelte` | look-at, visor flow, weather |
| `src/lib/helmet-cells.ts` | `COLS` 100, `ROWS` 68, `DEPTH_LEVELS` 35, cell glyphs |
| `src/lib/projects.ts` | Featured and additional project data |
| `src/lib/cart-covers.ts` | cartridge mosaics |
| `src/lib/weather.ts` | Durban Open-Meteo cache |
| `src/lib/components/Arcade.svelte` | Cosmic Arcade interface |
| `src/lib/arcade/` | Arcade simulation, rendering, progression, and art |
| `src/lib/components/WordVideo.svelte` | hover-video words |
| `src/lib/components/Contact.svelte` | Direct-send contact form with mail-app fallback |
| `static/cursors/` | XP pointer PNGs |
| `static/videos/` | about-line hover clips |

## Ship checklist for a new agent

1. Graphify query if `.cursor/rules/graphify.mdc` exists (build the graph if needed).
2. Check the current branch and choose a base appropriate to the requested work.
3. Change the smallest surface. Do not restyle Vedalken.Dev while working a different product.
4. `npm run check` and exercise the real preview.
5. Prove it works (recording for motion).
6. Commit product work only. Push the PR branch. **Do not merge.**

## Portfolio artwork and CV

Edit [the printable CV](docs/brand/cv.html) and the project entries in [projects.ts](src/lib/projects.ts). Run `node scripts/portfolio-assets.mjs` from the project root with Chrome and the Playwright environment described in [the verification skill](.agents/skills/verify-cosmic-archive/SKILL.md). This writes the PDF, ROM icons and 1200 × 630 sharing images under `static`. Run `npm run build` afterwards. The assets ship with the site, so ordinary builds do not require Chrome.

The static build includes `404.html` for hosts serving an error document, and the SvelteKit error route handles in-app navigation.

## Agent workbench

Go to Studio → Try the agent workbench, or open `/studio#workbench`. The three fictional jobs simulate a production review entirely in the browser. The files and operations are scripted examples. The workbench does not connect to an AI service, save client information or upload artwork.

- Edit briefs, source files and checks in [jobs.ts](src/lib/workbench/jobs.ts).
- Edit the original vector artwork and annotation positions in [Proof.svelte](src/lib/workbench/Proof.svelte). Keep the illustration self-contained so the exported SVG opens outside the site.
- [Workbench.svelte](src/lib/workbench/Workbench.svelte) keeps a separate run per job until the page unmounts. Changing a source resets that job’s draft and revisions.
- Run the [workbench verification](.agents/skills/verify-cosmic-archive/features/workbench.md) after changing approval rules or artwork.
