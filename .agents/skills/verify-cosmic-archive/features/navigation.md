# Navigation and hiring information

Visitors can identify Luqmaan, control sound, browse his experience and get his CV.

## Sub-features

- `navigation.sound` Turn interface sounds on and off.
- `navigation.profile` Choose About and return via Cosmic Archive home.
- `navigation.index` Open the navigation index, dismiss it with Escape and reopen with Ctrl+K.
- `navigation.cv` Choose For recruiters and read the Download CV destination.

## How to get to it (user POV)

Start at home. Use About and the Cosmic Archive home mark. Open the index with its button or Ctrl+K, then choose For recruiters.

## Driving it with Playwright

Preconditions: The homepage has a ROM mark and a sound switch. Follow the parent skill’s Launch instructions.

- **Run.** `"$verify" navigation 1280` and `"$verify" navigation 390` perform these actions in order. Inspect `navigation.zip` and the matching screenshots.
- **Sound.** Turn interface sounds on and off. The switch starts off, shows pressed after the first click and returns to off.
- **Profile.** Choose About and return via Cosmic Archive home. About me appears at /about and the home mark returns to /.
- **Index.** Open the navigation index, dismiss it with Escape and reopen with Ctrl+K. Both captures show the dialog. It disappears between openings.
- **Cv.** Choose For recruiters and read the Download CV destination. The recruiter page opens and its linked response starts with %PDF-.

## Gotchas

The sound check verifies the switch, not speaker output. The PDF check reads bytes without invoking an external viewer. This journey covers the index route to the recruiter page.
