# Working on vedalken.dev

Luqmaan's portfolio. SvelteKit, Svelte 5 runes, plain scoped CSS. [README.md](README.md) covers running, shipping, the helmet and the games.

## Don't guess. Look it up.

| You need | It's in |
| --- | --- |
| A colour, text size, easing or radius | `src/lib/design/tokens.css` |
| A component | `src/lib/design/components.ts` |
| A project's facts, numbers and order | `src/lib/projects.ts` |
| A project’s colours | `src/lib/edition/accent.ts`. Put `style={paint(slug)}` on an element, then use `--plate`, `--ink` and `--accent` inside it |
| Page titles and descriptions | `src/lib/metadata.ts` |

Open `/design` to see it all drawn. If what you need isn't there, say so before adding it.

## Look

- Near-black ground, cream text, one accent per project. Colour comes from the work and the helmet's visor, not from decoration.
- Square corners. Only things that float, like the index, are rounded.
- Big Space Grotesk names, Inter for reading, mono only for small facts. No `:: labels ::`, terminal prompts or fake code.
- Show the real thing: a screen, a 3D object, a batch playing. Not icons, not gradients behind text, not grids of identical cards.
- Breakpoint for new work is 760px. Check 390px and 1280px.

## Motion

- Move only transform, opacity and clip-path. Use the easing tokens.
- Nothing animates when opened from the keyboard. Everything can be interrupted.
- Reduced motion removes movement and keeps the content.

## Words

- First person, plain and specific. Short sentences. No sales talk.
- Never invent or round a number, client, quote or date. If `projects.ts` or a case study doesn't say it, ask.
- Demos say they're fictional. Quotes stay word for word.
- AI work leads. Toolmac doesn't.

## Before you say it's done

```sh
npm run design    # made-up tokens, hand-typed brand values, new one-offs
npm run check     # types
npm run verify    # the site in a real browser
```

Then look at the screenshots. Fix what fails. Only use `npm run design -- --accept` for real artwork, and say that you did.
