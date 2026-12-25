# Verification

Checked on 22 December 2026 with installed Chrome through Playwright, against a local production build. No public deployment or real guest data was involved.

## Results

| Check                                   | Result                                                                                                                                                                                                                                      |
| --------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Production build, TypeScript and ESLint | Passed.                                                                                                                                                                                                                                     |
| Automated tests                         | Six passed. They cover India time formatting, countdown values, wedding-day rollover, iCalendar folding and UTC times, full and minimal configuration, asset presence, reply validation, demo refusal and mocked storage receipts.          |
| Responsive layout                       | No horizontal overflow in either language at eleven sizes from 320×568 to 1920×1080.                                                                                                                                                        |
| Accessibility                           | Axe WCAG A and AA checks, including 2.1 and 2.2, reported no violations on the sealed page, the opened page and the reply form.                                                                                                             |
| Interaction                             | Language memory, calendar links, map links, photo album by tap, swipe, mouse and keyboard, reply validation, the choice of celebrations and the reply written for WhatsApp, guest link maker, earlier `design` links and the sharing image. |
| Touch and keyboard                      | Links, buttons and photographs show no tap highlight. Keyboard focus keeps its outline.                                                                                                                                                     |
| Media                                   | No page errors, console errors or HTTP failures. No audio is requested before a tap.                                                                                                                                                        |

The wedding time is 08:45 in Hyderabad on 16 February 2027. The calendar encodes 03:15 UTC through 05:15 UTC. The fictional booking uses a two-hour calendar slot. Guests are asked to be seated at 08:15 local time on the Jasmine Lawns. The configurable seating time is included in the event description.

## Telugu switched off

Checked on 22 December 2026 with `show.telugu` off and on. Off, `tests/browser.mjs` confirms that a `?lang=te` link, a remembered choice and the calendar all open in English, with no language button and no Telugu on the page. The results in both languages below apply when it is on.

## Layout and opening

Checked on 22 December 2026 against a production build with Chrome. `tests/first.mjs` covers both languages:

- The sealed envelope at 320×568, 390×844, 667×375, 768×1024, 844×390 and 1440×920 with a 48 character guest name. No overflow, and the opening control stays on the first screen.
- Opening by keyboard, focus moving to the names, and the full reveal with motion at 390 and 1440 px. `cover=0` skips it.
- The two portraits parting from one line and the venue strip opening, each once. Travel answers that never resize the venue photograph, or the section above 680 px.
- The seating time, both travel notes, the four-event calendar and no photograph used twice across the opening, couple, story, album and closing.
- Axe WCAG A and AA checks on the sealed and opened page.

`tests/glass.mjs` covers the misted glass and the water: clearing once and resting on the photograph, touch strokes, scrolling and controls over the water, a turned phone, a lost canvas, the change to fewer pixels and the plain photograph for reduced motion and missing WebGL 2. It draws in software, so it says nothing about speed on a real device.

`tests/text.mjs` covers the text motion at 1440×900, 820×1180 and 390×844: every title opening wholly on the screen, all words resting where they stand with reduced motion, the guest's name in the title, a race to the end of the page, a button or a theme change part way, and an animation that never runs.

`tests/stops.mjs` scrolls down the whole page at 1440×900, 820×1180 and 390×844, stops at every tenth of a screen, and checks that nothing on the screen stays hidden.

`tests/stamp.mjs` covers the closing stamp at 1440×900, 820×1180 and 390×844: a still moment first, the fall, the strike and the press, the same artwork and picture at rest as with reduced motion, the ring gathering speed without a jump, striking once, a turned phone, a new theme, a link or reduced motion part way, and the thud only while the music plays. Not tried on a real phone or in Safari.

`tests/first.mjs` also changes the visible height as a phone's address bar does, on five phone sizes, and checks that nothing on the page moves. Give sections `svh` heights rather than `dvh`, and avoid height queries that a phone can cross while scrolling.

- [English envelope](screens/sealed-en-390.jpg) and [Telugu](screens/sealed-te-390.jpg)
- [English phone](screens/first-en-390-full.jpg) and [Telugu](screens/first-te-390-full.jpg)

The opening has not been tried on a physical phone or in Safari.

## Limits and handoff

Automated checks cannot confirm screen-reader fluency, Telugu wording approval, actual venue routing, native calendar imports or WhatsApp preview delivery. Review on physical iOS and Android devices and in messaging apps before a client launch. No third-party map was opened in the automated run. The address and room names were checked against the venue's published information linked in the README. The optional feature configuration was unit checked. Other feature combinations were not separately browser tested.

Replies open in WhatsApp. The demo number is made of zeros, so sending one was not tested. Without `reply.whatsapp`, live replies need a customer-provided storage service and rate limiting as described in the [provider guide](replies.md). The test suite used a mocked provider for positive and negative responses. It did not confirm external persistence. No live customer invitation was published.
