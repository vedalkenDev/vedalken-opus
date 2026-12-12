# Bookshelf

Readers can keep a filtered collection across a reload and reveal the ASCII edition of a cover.

## Sub-features

- `shelf.author` Select the first named author.
- `shelf.reload` Reload the filtered URL.
- `shelf.cover` Press Enter on the first cover or tap it on touch.
- `shelf.reset` Choose Clear filters.

## How to get to it (user POV)

Use Shelf in the primary navigation. After filtering, reopen the same URL by reloading.

## Driving it with Playwright

Preconditions: The book list contains multiple authors and the selected book has an ASCII cover. Follow the parent skill’s Launch instructions.

- **Run.** `"$verify" shelf 1280` and `"$verify" shelf 390` perform these actions in order. Inspect `shelf.zip` and the matching screenshots.
- **Author.** Select the first named author. The author appears in the URL and the number of books falls without reaching zero.
- **Reload.** Reload the filtered URL. The chosen author and the reduced count survive.
- **Cover.** Press Enter on the first cover or tap it on touch. The cover is pressed and its ASCII image decodes.
- **Reset.** Choose Clear filters. The query disappears and the original number of books returns.

## Gotchas

Wait for the clear button after reload. The first paint can contain the unfiltered collection. A missing cover or single-author collection is a failure.
