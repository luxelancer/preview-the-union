# The Union

A bilingual Luxelancer invitation built with Next.js App Router, React, strict TypeScript and CSS. The included Ananya and Rishi wedding is fictional. Each build serves one invitation at the site root. This keeps the public configuration, metadata, calendar and RSVP destination together.

## Run locally

Use Node.js 24 and npm with the lockfile. From the project directory run the following commands.

```sh
npm ci
npm run dev
```

Open [The Union](http://localhost:3000) or [a personalised example](http://localhost:3000/?lang=en#to=Ravi%20%26%20Family). Music requires a tap.

For the production version run `npm run build` and then `npm start`. The calendar is available at `/wedding.ics`. See `/share` for the generated social image.

## Languages

Telugu is switched off for now. Everyone sees English, whatever their link or an earlier visit says, and there is no language button. All the Telugu wording and fonts stay in the project. To bring it back, set `show.telugu` to `true` in [the configuration](src/config/demo.ts). The button then returns to the top of the page, [the Telugu page](http://localhost:3000/?lang=te) and `/wedding.ics?lang=te` open again, and the guest link maker offers both languages. `language` sets the one a new guest sees first, and a first-party cookie keeps a guest's own choice for a year. The browser checks follow the setting.

## How it opens

The page opens on a sealed envelope carrying the guest’s name. A tap breaks the seal and the photograph rises out to fill the screen. The rest of the invitation and the menu stay hidden until then. The envelope is tall on upright phones and tablets and wide on other screens. Both shapes are drawn in [EnvelopePaper.tsx](src/components/EnvelopePaper.tsx) and sized in [envelope.css](src/app/envelope.css). The envelope also opens without JavaScript. The page always rests on the photograph after opening, even when the link names a section. Append `&cover=0` to skip the envelope, or set `opening: false` to remove it. With reduced motion the photograph appears at once.

The photograph arrives behind misted glass. The mist clears from the faces outwards, and after that a touch or a sideways stroke ripples the photograph like water. Swiping up and down scrolls as usual. The names, shade and buttons lie above the glass and never move. It is one WebGL 2 canvas over the complete photograph ([OpeningGlass.tsx](src/components/OpeningGlass.tsx), [glass.ts](src/lib/glass.ts), [glass-shaders.ts](src/lib/glass-shaders.ts)). It stops drawing when the water is calm or off screen, draws fewer pixels on a slower device, and leaves the plain photograph with reduced motion, without WebGL 2 or on a device that can't keep up. It needs no setup for a new photograph. For the best result, mark the faces in `hero.faces`, and in `hero.portraitFaces` for `hero.portraitSrc`, the separate photograph for upright screens: the mist then opens exactly there, and ripples stay calm over them. Each mark is the centre across, the centre down and the radius, as parts of the photograph from 0 to 1, with the radius measured against its width. Run `node tests/glass.mjs` with TEST_URL set to check it.

Without a `hero` photograph, the couple's initials take its place: raised from the theme's paper inside a wreath, they rise out of the envelope in the same way. To see this in a demo without changing the settings, add `?photo=0` to the link. The letters follow `bride.name.en` and `groom.name.en` and are drawn by [monogram.ts](src/lib/monogram.ts); the paper and placing are in [monogram.css](src/app/monogram.css). Run `node tests/monogram.mjs` with TEST_URL set to check it.

The photo album hangs as one wall of uncropped photographs. It starts close to the first one and draws back once until all are in view. A tap moves the view in on a photograph, a sideways swipe or an arrow carries it to the next, and Escape or another tap returns to the whole wall ([album.ts](src/lib/album.ts), [album.css](src/app/album.css), [Gallery.tsx](src/components/Gallery.tsx)). Swiping up and down scrolls as usual, and the section keeps its height. With reduced motion the views change at once. Run `node tests/album.mjs` with TEST_URL set to check it. On an upright phone or tablet the wall runs from edge to edge and takes up to about four fifths of the screen, so the photographs are larger. The portraits and the story photograph also run to the edges there; their heights are `--height` and `--photo` in [first.css](src/app/first.css).

Each section plays once as a guest reaches it. Its title opens large and draws back into its place, and then the other words slide out from behind the photograph they belong to. Where no photograph is beside them, they come out from the title, the timeline, the countdown or the form. [scenes.ts](src/lib/scenes.ts) holds the order and timing of each section, [text-motion.ts](src/lib/text-motion.ts) the two movements, and [motion.css](src/app/motion.css) and [celebrations.css](src/app/celebrations.css) the photographs' own. A section waits until it fills about three fifths of the screen, and a photograph until most of it shows; half is enough once the guest has stopped. While the page flies past nothing starts, and a guest who is already moving on gets the photographs and words more quickly, in step. Using a link or a field brings its section to rest. Without JavaScript or with reduced motion all of it is still. To give a new section a title, add it to `plan` in scenes.ts. Run `node tests/text.mjs` with TEST_URL set to check it.

Only the menu button stays on screen while the page scrolls. Its lines turn dark over paper and light over photographs. The other controls stay at the top of the page. The scrollbar is visually hidden. Scrolling, the menu and section anchors remain available.

There is one design. Links that still carry an earlier `design` parameter open this invitation.

## Themes

Set `theme` in [the configuration](src/config/demo.ts) to `olive`, `burgundy`, `sand` or `midnight`. The whole invitation takes its colours and materials: envelope, wax, date section, menu, form and dialogs. The layout, wording, photographs and music are the same in each.

With `show.themes` on, a button at the top of the page lets a family try every theme. Its list closes when one is picked, and then the page fades to the new colours. A link such as `/?theme=burgundy` opens in one theme. The choice is remembered in a first-party cookie for a year. Turn `show.themes` off for a real wedding: guests then see only the couple's theme, whatever their link or cookie says.

The colours are variables in [themes.css](src/app/themes.css). Names and swatches are in [themes.ts](src/config/themes.ts), and the envelope's printing is in [stationery.tsx](src/components/stationery.tsx). Use a variable for any new colour, and check a new section in all four themes. Guests download only the materials of the theme they see. Run `node tests/themes.mjs` with TEST_URL set to check them.

## Address an invitation

Use [the guest link maker](http://localhost:3000/personalise) on the intended host. The greeting is carried in the URL fragment. Anyone with the link can read or change the name. This is a courtesy greeting only. It does not authenticate guests or identify RSVP submissions. Use a public host before sharing outside your device.

Set `travel.arrival` and `travel.stay` in both languages, with an optional HTTPS hotel link. On phones each answer opens under its question. Wider screens always show one answer, and the longer one sets the height, so keep both brief. Add an approved `closing.contact` for family support. Omit these optional fields when unavailable. Set each celebration’s duration in `minutes` and mark the wedding event with `ceremony: true`. Verify all four entries in `/wedding.ics?all=1`, and with `&lang=te` when Telugu is on.

## Personalise a copy

1. Copy [the configuration](src/config/demo.ts) for your records and replace the exported invitation in that file. Keep its export name and [type](src/config/types.ts). Use a unique lowercase ID for storage and calendar identity. The slug names the calendar download. Keep only the active customer's public content in the deployed project.
2. Add approved WebP images to `public/images`. Update the image helper calls, English and Telugu alt text, and desktop and mobile focal points. The hero is a wide landscape with a dark left third and faces together toward the right. Check a 320 px phone, a tablet and a 1440 px laptop. If the couple has no such photograph, remove `hero`: the opening then shows their raised initials. The sharing image uses the English names and the same hero, or the theme's deep colour without one. Supply a custom 1200 × 630 image in `seo.shareImage` to change the composition or lettering.
3. Review the names, parent details, short quotes from each partner and the blessing with the family in both languages. The envelope wording, headings, story introduction, RSVP lines, closing and ring text are in `first`. The letter behind “Read our story” is `story.milestones`. Put the events in display order: their photographs take turns above and below one line, or left and right of it on a phone, and the layout follows the number of events ([celebrations.css](src/app/celebrations.css)). List the album in `gallery`, in the order it should hang. Any mix of upright and wide photographs works, without cropping, and up to about 20 stay easy to see. Give each a short `caption` in both languages; without one, the album shows the longer `alt` text. The story can be omitted. It weaves the black-and-white `story.weave` over `story.photo` in diagonal strips. For another couple, export a black-and-white copy of the new story photograph with the same crop, ideally 3:2 and at least 1600 px wide. Remove `story.weave` to keep a still photograph. Run `node tests/weave.mjs` with TEST_URL set to check the effect. Mark italic words in `first.coupleTitle` with asterisks. Toggle features under `show`, use `enabled: false` on individual celebrations and set `opening`, `language` and `theme` independently. The letters on the wax seal follow `bride.name.en` and `groom.name.en`: [relief.ts](src/lib/relief.ts) raises the two initials from the wax when the site is built. The initials in the closing ring follow the same names.
4. Set ISO timestamps with explicit offsets, IANA time zone and calendar duration in minutes. The optional `arrival` field is the requested seating time. It must be on the wedding date at or before the Muhurtham. The calendar description includes this note while the event starts at the ceremony time. Reuse the main timestamp for the ceremony entry. Set `venue.city` for the travel notes and `venue.space` for the calendar. Supply the venue and per-event address, verified HTTPS directions and an accurate venue photograph. The schedule hides an address that matches the main venue. Remove excluded content from the customer build for private events. Check the share description separately. Configure a public family contact or attribution link only with permission.
5. Set `music.src` to approved audio in `public`, or disable music. The demo uses `song.mp3`, a commercial recording that needs a licence before publication; `evening.mp3` is the original instrumental. Keep the file under about 3 MB, with no silence at the start. The song starts with the tap that opens the envelope and rises while it opens. The music button is a small record that turns while the song plays. `music.label` is the picture on it: a square, close crop of the couple. Remove it to show a plain music icon. Run `node tests/record.mjs` with TEST_URL set to check it. Remove unused customer assets from the public directory. Every file there is public, including images from disabled sections.
6. Set `mode` to `production`. Either disable `show.rsvp` or configure the [live provider](docs/rsvp.md). The demonstration validates locally. No demo response is persisted.
7. Run checks, preview both languages with the family and obtain publication approval. Confirm maps on a phone and import the downloaded calendar into a test calendar. Update the demo-specific tests with the new dates, text and destinations when making a customer copy.

## Environment

The demo needs no credentials. For development create a git-ignored `.env.local` only when needed. Use server environment settings for deployment.

| Variable          | Purpose                                                                                                                                                                                                            |
| ----------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `SITE_URL`        | Absolute public HTTPS origin. Required for live RSVP origin checks. Sets metadata base unless the configuration supplies a canonical URL. Metadata otherwise falls back to Vercel's URL or localhost on port 3000. |
| `RSVP_ENDPOINT`   | Server-only HTTPS storage provider accepting the documented JSON contract. Required for live RSVP.                                                                                                                 |
| `RSVP_SECRET`     | Server-only bearer credential scoped to the invitation. Required for live RSVP.                                                                                                                                    |
| `TEST_URL`        | Optional browser test origin, default http://127.0.0.1:3000. Use only with the local demo.                                                                                                                         |
| `BROWSER_CHANNEL` | Optional installed Playwright browser channel, default chrome.                                                                                                                                                     |

Never put credentials or guest lists in the customer configuration. The configuration is bundled for guests. Noindex is the default and helps discourage indexing. Anyone with the URL can still visit. For a private invitation use authenticated hosting protection covering the pages, images, API and generated files. Private sharing previews may be unavailable.

## Verify and deploy

Run `npm run typecheck`, `npm run lint`, `npm test` and `npm run build`. Start the built demo with `npm start`. In another terminal run `npm run test:browser` with an installed Chrome. It tests the demo flow, the guest link maker, older links and accessibility. Run `node tests/first.mjs` for the envelope, menu and layouts, `node tests/text.mjs` for the titles and text, `node tests/album.mjs` for the photo album, `node tests/themes.mjs` for the four themes, `node tests/weave.mjs` for the story photograph and `node tests/record.mjs` for the music record, with TEST_URL set to your local origin. These overwrite screenshots in [docs/screens](docs/screens). Keep private screenshots out of source control. See [QA notes](docs/verification.md).

For Vercel, import the project directory as a Next.js project. Use Node 24, the committed lockfile, `npm ci` and `npm run build`. Leave the output directory at the Next.js default. Set the server environment separately in preview and production, with isolated test storage in preview. Assign the public domain and set the matching site URL. Use the Node runtime for the image, calendar and RSVP routes. A static export cannot serve this application. After preview checks and owner approval, publish and recheck link previews, directions and RSVP receipt handling on the target origin.

## Customer inputs and asset sources

The demo portraits, event photos, stationery and venue impression were made with built-in Imagegen. [Photography notes and prompts](docs/photography.md) cover the original collection. See [additional artwork](docs/artwork.md) for the envelope paper, story and record images. The original invitation score is a short synthesised plucked melody. Local font subsets come from Fontsource packages under the SIL Open Font License. The [hotel address](https://www.tajhotels.com/en-in/hotels/taj-falaknuma-palace-hyderabad) and [event spaces](https://www.tajhotels.com/en-in/hotels/taj-falaknuma-palace-hyderabad/meetings-and-event-venues) informed the fictional setting. The image is illustrative and no reservation is implied.

A real release needs the family's approved translations and media rights, final event details and map links, actual venue imagery, domain and privacy choices, plus a persistence provider if gathering replies. No payment, analytics, mailing list or third-party media embed is included.
