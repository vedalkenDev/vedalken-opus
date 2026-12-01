# Cosmic Arcade design principles

Recorded 1 December 2026. This is design guidance, not a claim that every principle is already implemented or validated.

Cosmic Arcade is a readable, skill-based space shooter inside the Cosmic Archive. Its character comes from glyph-built creatures, distinct attack patterns, and a ship that develops through the run. New features should strengthen those qualities.

The references below inform our direction. They are not a claim that every existing mechanic was originally developed from those games. The rules for Cosmic Arcade are our interpretation.

## Arcade foundations

### Start playing quickly; keep learning for longer

Basic movement, firing, threats, and rewards should be understandable in the first encounter. Depth should come from timing, positioning, enemy combinations, and build decisions. Extra menus and controls need to earn the attention they cost.

### Make failure explainable

The player should be able to identify what hit them and what they could do differently. Distinct silhouettes, visible projectiles, attack preparation, and reachable escape routes matter more than spectacle. Difficulty should ask for better decisions before it asks for faster reactions.

### Reward mastery without requiring grinding

A new player needs useful tools and interesting decisions immediately. Persistent unlocks can widen the ways to play, but should not be required to make the opening runs enjoyable. Score should reward deliberate play and support another attempt.

### Give the run a rhythm

Alternate pressure, recovery, and anticipation. A new enemy, a concentrated attack, a reward choice, and a boss should feel different. Adding more simultaneous hazards is not a substitute for encounter design.

These are the arcade principles we choose for this project, not universal rules followed by every historical arcade game.

## What we take from Galaga

Bandai Namco's Galaga instructions describe formation combat, attacking enemies, the capture-and-rescue route to Dual Fighter, and periodic Challenging Stages. Those stages reward accurate shooting through fixed patterns. See the [official game instructions](https://www.bandainamcoent.co.jp/cs/download/virtual_consolearcade/detail/detail06/06.html) and [official Nintendo-hosted manual](https://www.nintendo.co.jp/clv/manuals/en/pdf/CLV-P-NABNE.pdf).

### Choreography makes enemies memorable

A formation has a readable order; an enemy leaving it creates a new problem. Our enemies should have recognisable entrances, attack preparation, dives, and recovery. Introduce a behavior clearly before combining it with other threats. Randomness should rearrange understandable situations.

### A power-up can change the way you play

Galaga's rescued fighter becomes a visible change in firepower. Our major upgrades should also be apparent in play. A new firing pattern, defensive response, or pickup interaction can be more memorable than another small stat increase.

We borrow the importance of a consequential power-up. A capture-and-rescue mechanic is not an automatic requirement for Cosmic Arcade.

### Relief can still test skill

Challenging Stages offer a different kind of encounter. Our pacing should also make room for precision and reward without constant survival pressure. A dedicated bonus stage is a possible future application, not a feature promised by this document.

## Lessons from newer games

### Nova Drift: let combinations create a build

Nova Drift explicitly combines arcade combat with modular upgrades, short experiments, and transformative combinations. Its developer-authored description includes upgrades that alter projectile behavior and ship roles. [Nova Drift on Steam](https://store.steampowered.com/app/858210/Nova_Drift/)

Our rule: a player should be able to describe their build through behavior. Examples include a ship that clears danger through pickups or one that rewards deliberate firing positions. These are design examples, not promises that those exact builds exist. New upgrades should strengthen or redirect a build without making every run converge on the same answer.

### Hades: make the current build matter to the next choice

Hades combines weapons and temporary Boons into different combat styles. Its official PlayStation guide also emphasizes recognising enemy tells and distinguishes run rewards from persistent progression. [Official Hades guide](https://www.playstation.com/en-us/games/hades/tips-and-tricks-to-survive-your-first-hades-encounters/)

Our rule: offers should include useful choices for the ship and abilities the player actually has. A choice that needs an unavailable ability is not meaningful variety. Synergy should be understandable from concise descriptions, and strong builds must still leave enemy warnings readable.

### Vampire Survivors: make growth perceptible

Vampire Survivors foregrounds escalating power through choices. Its developer-authored tips encourage concentrating weapon upgrades and freely refunding persistent upgrades to try another path. [Vampire Survivors on Steam](https://store.steampowered.com/app/1794680/Vampire_Survivors/)

Our rule: later rewards should still produce a noticeable benefit. We borrow the satisfaction of growth and experimentation while keeping enough visual space to steer, aim, and read threats.

## Progression must stay interesting after level three

Luqmaan's feedback is that later upgrades feel useless once the early upgrades hit their caps. This is an experience problem, not merely a request for a larger number.

A cap needs a reason such as controllability, projectile density, survivability, or a damage budget. Three is not a sacred maximum. Raising every cap without checking those constraints is not a solution either.

When an upgrade reaches its useful limit, the reward system should offer another meaningful direction. Depending on the mechanic, that can mean a new behavior, a build synergy, a situational defense, a useful recovery option, or a further tier that remains safe to stack. Transformations and capstones are design options, not implemented claims.

Small repeatable bonuses are acceptable when their benefit remains perceptible. They should not become the normal late-run reward simply because the interesting pool has run out.

Offer selection should favour distinct, applicable decisions while still allowing a player to deepen a chosen build. Three visible choices and three upgrade levels are separate decisions. This document does not require changing the number of choices.

A late-run validation pass should answer:

- After the common upgrades cap, are the remaining offers still useful against the encounters ahead?
- Does each option work with the player's current ship, resources, and abilities?
- Can the player see or feel the effect without opening a statistics screen?
- Can different choices produce meaningfully different runs?
- Do high-level combinations preserve control, readable threats, and boss counterplay?

Automated checks can establish effects, eligibility, caps, and offer coverage. Playtesting must establish whether the reward feels worthwhile. Passing tests alone cannot prove that.

## Keep the Cosmic Archive identity

Glyphs are the artwork, not a decorative layer on a modern dashboard. Use near-black space, cream monospace text, restrained visor colours, and simple selection cues. Menus, ships, enemies, and upgrade icons should belong to the same world.

Micro-animation gives glyph creatures character. Engine pulses and staggered idle frames stay subordinate to attack tells. Decorative motion stops during pause and has a static reduced-motion treatment. Visual embellishment must not imply a different hitbox.

## Decide what earns a place

Before adding an enemy, upgrade, effect, or screen, name the player decision it creates. Then verify its behavior in play. If it adds visual noise or another number without a useful decision, revise or remove it.

Current priorities are meaningful late-run rewards, diverse applicable offers, readable combat, and the restored ASCII identity. These principles guide the work; they do not authorize unrelated new systems or a larger content roadmap.
