# Contact validation

A visitor can correct missing details before any enquiry leaves the page.

## Sub-features

- `contact.anchor` Choose Contact.
- `contact.required` Press Open email app (or Send message for direct delivery) without filling anything.
- `contact.email` Enter invalid in Email.

## How to get to it (user POV)

Choose Contact in the primary navigation. Use the form under “What shall we make?”.

## Driving it with Playwright

Preconditions: The homepage form is empty. No SMTP credentials are required. Follow the parent skill’s Launch instructions.

- **Run.** `"$verify" contact 1280` and `"$verify" contact 390` perform these actions in order. Inspect `contact.zip` and the matching screenshots.
- **Anchor.** Choose Contact. The address ends in #contact and the form is visible.
- **Required.** Press Open email app (or Send message for direct delivery) without filling anything. All three required fields are invalid and the first receives focus.
- **Email.** Enter invalid in Email. The email-specific error replaces the required error. The direct link still points to hello@vedalken.dev and no write occurs.

- **Letter.** Add a personal note, change the reason for writing through each option and remove the note. The company field disappears, the email stays and the page fits the viewport.

## Gotchas

Never submit valid details. The preview can use a mail app or a configured API. Inspect the trace for blocked writes, mail-app navigation or an unexpected success state. No real delivery is tested.
