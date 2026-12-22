# Verification

Tested locally on Windows with Node 24.21, Next.js 16.5.3 and installed Chrome via Playwright. The server used the production build at 127.0.0.1 on port 3218. No public deployment or real guest data was involved.

## Results

| Check | Result |
| --- | --- |
| Production build | Passed. App Router rendered the invitation, calendar, sharing image and RSVP routes. |
| TypeScript and ESLint | Both passed. |
| Automated tests | Six passed. Covered India time formatting, future and elapsed countdown values, wedding-day rollover, UTF-8 iCalendar folding and UTC times, full and minimal configuration, asset presence, validation, demo refusal and mocked storage acknowledgements. |
| Responsive layout | The Family Letter, Sunset and Postcard passed in both languages at six sizes each. The original passed 26 cases. Checked both languages at 320×568, 360×800, 375×812, 390×844, 414×896, 430×932, 667×375, 768×1024, 844×390, 1024×768, 1280×720, 1440×900 and 1920×1080. No horizontal overflow reported. |
| Accessibility | Axe WCAG A and AA tagged checks including 2.1 and 2.2 on the original page in both languages at 390 and 1440 px and the expanded English RSVP form at 390 px reported zero violations. The English editions also passed Axe checks at 390 and 1440 px. Native focus restoration and Escape tested for the gallery. |
| Interaction | Passed cover reveal with and without reduced motion, play and pause, scroll link, menu navigation, expanded story, language retention and section position, calendar download, map URL checks, arrow key and simulated touch swipe, RSVP validation, conditional party size, demo acknowledgement and sharing image response. |
| Media | Full-page exports waited for all non-dialog photos to decode. No page errors, console errors or HTTP failures were observed in the tracked browser checks. |

An earlier Family Letter run in a fresh Chrome context emulating a 390×844 viewport at 2× scale recorded LCP of 1,000 ms, CLS of 0 and 622,078 transferred bytes through the initial observation period. There were no audio requests before interaction. This is a single local lab sample on loopback without network or CPU throttling. It cannot establish field performance, INP, a Lighthouse score or performance on budget phones.

The wedding time is 08:45 in Hyderabad on 16 February 2027. The calendar encodes 03:15 UTC through 05:15 UTC. The fictional booking uses a two-hour calendar slot. Guests are asked to be seated at 08:15 local time on the Main Lawns. The configurable seating time is included in the event description.

## Default edition

Checked on 22 December 2026 against a production build with Chrome. `tests/first.mjs` covers both languages:

- The sealed envelope at 320×568, 390×844, 667×375, 768×1024, 844×390 and 1440×920 with a 48 character guest name. No overflow, and the opening control stays on the first screen.
- Opening by keyboard, focus moving to the names, and the full reveal with motion at 390 and 1440 px. `cover=0` skips it.
- The seating time, both travel notes, the four-event calendar and no photograph used twice across the opening, couple, story, album and closing.
- Axe WCAG A and AA checks on the sealed and opened page.

- [English envelope](screens/sealed-en-390.jpg) and [Telugu](screens/sealed-te-390.jpg)
- [English phone](screens/first-en-390-full.jpg) and [Telugu](screens/first-te-390-full.jpg)

The reveal has not been tried on a physical phone or in Safari.

## Heirloom Edition

The Heirloom invitation was checked in both languages at 320×568, 375×667, 390×844, 430×932, 768×1024, 844×390, 1024×768 and 1440×900. Automated Axe checks were run at 390 and 1440 px in both languages. The bookmark test saves an event, reloads, checks the shortcut and removes the saved event. The recorder test uses a simulated microphone. The English print export was inspected at 1500 × 2100, 300 ppi. No physical print or real microphone test was performed.

The built app's 390 px loopback observation during concurrent checks recorded 2928 ms LCP, 0 CLS, 624095 transferred bytes and no audio requests. This is not a field benchmark.

- [Mobile invitation](screens/heirloom-en-390-full.jpg) and [Telugu](screens/heirloom-te-390-full.jpg)
- [Desktop invitation](screens/heirloom-en-1440-full.jpg) and [Telugu](screens/heirloom-te-1440-full.jpg)
- [Return visit](screens/return-te-390.jpg)
- [English print](screens/card-en.jpg) and [Telugu print](screens/card-te.jpg)

## Family Letter archive

The guest link maker, personalised greeting, JPEG download, four-event calendar and travel disclosure passed in English and Telugu. The wedding-day clock test displayed the 08:15 seating reminder.

- [English phone](screens/family-en-390-full.jpg) and [desktop](screens/family-en-1440-full.jpg)
- [Telugu phone](screens/family-te-390-full.jpg) and [desktop](screens/family-te-1440-full.jpg)


## Original and shared section records

- [Desktop English](screens/en-1440-full.jpg) and [desktop Telugu](screens/te-1440-full.jpg)
- [Mobile English](screens/en-390-full.jpg) and [mobile Telugu](screens/te-390-full.jpg)
- [Tablet](screens/en-768.jpg), [landscape phone](screens/en-667.jpg) and [small phone](screens/te-320.jpg)
- [Mobile cover](screens/cover.jpg), [opened invitation](screens/en-1440-open.jpg), [ceremony and directions](screens/muhurtham.jpg), [reply form](screens/rsvp.jpg), [navigation](screens/menu.jpg) and [share image](screens/share.png)

During review, cover spacing was adjusted for small phones and Telugu landscape layouts. The monogram now uses the visible initials as its accessible name. The invitation remains scrollable even before opening. Browser checks include direct links into the page and the RSVP attendance branches. An early capture raced lazy loading. The saved full-page captures await image decoding. The touch test uses bubbling browser events so React receives the swipe.

## Limits and handoff

Automated checks cannot confirm screen-reader fluency, Telugu wording approval, actual venue routing, native calendar imports or WhatsApp preview delivery. Review on physical iOS and Android devices and in messaging apps before a client launch. No third-party map was opened in the automated run. The address and room names were checked against the venue's published information linked in the README. The optional feature configuration was unit checked. Alternate customer themes and all feature combinations were not separately browser tested.

Live RSVP needs a customer-provided storage service and rate limiting as described in the [provider guide](rsvp.md). The test suite used a mocked provider for positive and negative responses. It did not confirm external persistence. No live customer invitation was published.
