# Work and case studies

Visitors can follow a project decision into a case study and try a training exercise.

## Sub-features

- `work.featured` Play and pause the demo, inspect alternate images, then open PlanCheck and jump to The report.
- `work.next` Choose Next · Toolmac.
- `work.lesson` Open AI agents for designers from Work. Check that Job kit, Session 1 and Session 2 fit the viewer at their original proportions. Choose Try the context demonstration and 02 / Focused folder.

## How to get to it (user POV)

Start in Selected work on the homepage. Use the PlanCheck case link, its next-project link and the primary Work link.

## Driving it with Playwright

Preconditions: PlanCheck, Toolmac and AI agents for designers are published. Follow the parent skill’s Launch instructions.

- **Run.** `"$verify" work 1280` and `"$verify" work 390` perform these actions in order. Inspect `work.zip` and the matching screenshots.
- **Featured.** Play and pause the demo, inspect alternate images, then open PlanCheck and jump to The report. Catalogue, Workshop 01 and Proofs each show a second image. The report opens at /work/plancheck#report.
- **Next.** Choose Next · Toolmac. The URL and heading both change to Toolmac.
- **Lesson.** Open AI agents for designers from Work. Check that Job kit, Session 1 and Session 2 fit the viewer at their original proportions. Choose Try the context demonstration and 02 / Focused folder. The focused-folder control is pressed and the demonstration appears in the capture.

## Gotchas

The inline PlanCheck mention and the gallery entry are separate links. This check uses the gallery. External waitlists and client sites are outside its scope.
