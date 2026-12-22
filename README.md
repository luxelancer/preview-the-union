# The Union

A bilingual Luxelancer invitation built with Next.js App Router, React, strict TypeScript and CSS. The included Ananya and Rishi wedding is fictional. Each build serves one invitation at the site root. This keeps the public configuration, metadata, calendar and RSVP destination together.

## Run locally

Use Node.js 24 and npm with the lockfile. From the project directory run the following commands.

```sh
npm ci
npm run dev
```

Open [The Union](http://localhost:3000), [the Telugu edition](http://localhost:3000/?lang=te) or [a personalised example](http://localhost:3000/?lang=en#to=Ravi%20%26%20Family). In the Family Letter and Heirloom editions, on the wedding date in the configured time zone, arrival and directions move to the opening screen. Guests can also jump to [the Muhurtham](http://localhost:3000/#wedding) and [RSVP](http://localhost:3000/#rsvp). The language query accepts `en` and `te`. A first-party language cookie retains the choice for a year. Music requires a tap.

For the production version run `npm run build` and then `npm start`. The calendar is available at `/wedding.ics?lang=te` or `/wedding.ics?lang=en`. See `/share` for the generated social image.

## Compare the invitations

- [The original](http://localhost:3000/?design=original) opens on an ivory paper cover beside the photograph. Append `&cover=0` to skip it.
- [The Family Letter](http://localhost:3000/?design=letter) pairs the two portraits with an invitation from both families.
- [At Sunset](http://localhost:3000/?design=sunset) puts the invitation over the hills at dusk.
- [The Hyderabad Postcard](http://localhost:3000/?design=postcard) combines a signed note with two prints.

Append `&lang=te` to preview Telugu. All share the same event data, family and guest sections, RSVP handling and social preview. The first photo-led edition is the default. It opens on a sealed envelope carrying the guest’s name. A tap breaks the seal and the photograph rises out to fill the screen. The rest of the invitation and the menu stay hidden until then. The envelope also opens without JavaScript, and a link to one section continues there after opening. Append `&cover=0` to skip the envelope, or set `opening: false` to remove it. With reduced motion the photograph appears at once. The header stays at the top of this edition instead of following the page. Use `node tests/first.mjs` to check it on port 3000. [The Heirloom Edition](http://localhost:3000/?design=heirloom) remains available separately. The scrollbar is visually hidden. Scrolling, the menu and section anchors remain available. Run `node tests/editions.mjs` with TEST_URL set to your local preview origin (default port 3218) for the visual checks.

## The Heirloom Edition

The cover is immediately scrollable. Its seal opens a letter, followed by both families, the ceremony, celebrations, portraits, the story and album, travel, reply and a downloadable keepsake. The 1500 × 2100 JPEG is sized for a 5 × 7 inch print at 300 ppi. Check a proof before bulk printing.

Edit `letter`, the story, bios and closing together in both languages. In particular, replace references to Tuesday and Sunday breakfasts for other couples. The intertwined A and R in `public/cypher.svg` appear on the seal and print for those initials. Replace the artwork and update the initial checks in Heirloom.tsx and keepsake.ts for a new custom monogram. Other initials use text on the seal.

Returning visitors get shortcuts to maps, saved plans or the schedule, and RSVP. Event start timestamps are saved under an invitation-specific localStorage key on this browser only. They are independent of RSVP and calendar downloads. Use a different invitation ID for each couple. If storage is blocked, selections last for this page only.

The guest link maker includes an optional local recorder. On localhost or HTTPS, grant microphone access to record up to 15 seconds, listen and download. The page does not upload audio. For guest playback, add the approved audio under public, check format compatibility, and configure voice and its transcript. Recordings are public once published.

## Address an invitation

Use [the guest link maker](http://localhost:3000/personalise) on the intended host. The greeting is carried in the URL fragment and included in the downloadable keepsake. Anyone with the link can read or change the name. This is a courtesy greeting only. It does not authenticate guests or identify RSVP submissions. Use a public host before sharing outside your device.

Set `travel.arrival` and `travel.stay` in both languages, with an optional HTTPS hotel link. Add an approved `closing.contact` for family support. For a spoken welcome provide `voice.src` as a local audio path and `voice.transcript` in both languages. Omit these optional fields when unavailable. Set each celebration’s duration in `minutes` and mark the wedding event with `ceremony: true`. Verify all four entries in `/wedding.ics?all=1&lang=te` and the corresponding English calendar.

## Personalise a copy

1. Copy [the configuration](src/config/demo.ts) for your records and replace the exported invitation in that file. Keep its export name and [type](src/config/types.ts). Use a unique lowercase ID for storage and calendar identity. The slug names the calendar download. Keep only the active customer's public content in the deployed project.
2. Add approved WebP images to `public/images`. Update the image helper calls, English and Telugu alt text, and desktop and mobile focal points. The hero is a wide landscape with a dark left third and faces together toward the right. Check a 320 px phone, a tablet and a 1440 px laptop. The sharing image uses the English names and the same hero. Supply a custom 1200 × 630 image in `seo.shareImage` to change the composition or lettering.
3. Review the cover line, names, parent details, short quotes from each partner, optional invocation, blessing, personal thank-you and family signature with the family in both languages. Configure the story, optional additional paragraphs, events in display order and closing. The story can be omitted. The default edition takes its own envelope wording, headings, story introduction, RSVP lines, closing and ring text from `first`. Its story weaves the black-and-white `story.weave` over `story.photo` in diagonal strips. For another couple, export a black-and-white copy of the new story photograph with the same crop, ideally 3:2 and at least 1600 px wide. Remove `story.weave` to keep a still photograph. Run `node tests/weave.mjs` with TEST_URL set to check the effect. Mark italic words in `first.coupleTitle` with asterisks. Toggle features under `show`, use `enabled: false` on individual celebrations and set `opening`, `language` and `accent` independently. The two available accents are olive and wine.
4. Set ISO timestamps with explicit offsets, IANA time zone and calendar duration in minutes. The optional `arrival` field is the requested seating time. It must be on the wedding date at or before the Muhurtham. The calendar description includes this note while the event starts at the ceremony time. Reuse the main timestamp for the ceremony entry. Set `venue.city` and `venue.space` for the cover and wedding location. Supply the venue and per-event address, verified HTTPS directions and an accurate venue photograph. The schedule hides an address that matches the main venue. Update `celebrationInvite` to reflect which events guests should attend. Remove excluded content from the customer build for private events. Check the share description separately. Configure a public family contact or attribution link only with permission.
5. Set `music.src` to approved audio in `public`, or disable music. The demo uses `song.mp3`, a commercial recording that needs a licence before publication; `evening.mp3` is the original instrumental. Keep the file under about 3 MB, with no silence at the start. In the default edition the song starts with the tap that opens the envelope and rises while it opens. In the default edition the music button is a small record that turns while the song plays. `music.label` is the picture on it: a square, close crop of the couple. Remove it to show a plain music icon. Run `node tests/record.mjs` with TEST_URL set to check it. Remove unused customer assets from the public directory. Every file there is public, including images from disabled sections.
6. Set `mode` to `production`. Either disable `show.rsvp` or configure the [live provider](docs/rsvp.md). The demonstration validates locally. No demo response is persisted.
7. Run checks, preview both languages with the family and obtain publication approval. Confirm maps on a phone and import the downloaded calendar into a test calendar. Update the demo-specific tests with the new dates, text and destinations when making a customer copy.

## Environment

The demo needs no credentials. For development create a git-ignored `.env.local` only when needed. Use server environment settings for deployment.

| Variable | Purpose |
| --- | --- |
| `SITE_URL` | Absolute public HTTPS origin. Required for live RSVP origin checks. Sets metadata base unless the configuration supplies a canonical URL. Metadata otherwise falls back to Vercel's URL or localhost on port 3000. |
| `RSVP_ENDPOINT` | Server-only HTTPS storage provider accepting the documented JSON contract. Required for live RSVP. |
| `RSVP_SECRET` | Server-only bearer credential scoped to the invitation. Required for live RSVP. |
| `TEST_URL` | Optional browser test origin, default http://127.0.0.1:3000. Use only with the local demo. |
| `BROWSER_CHANNEL` | Optional installed Playwright browser channel, default chrome. |

Never put credentials or guest lists in the customer configuration. The configuration is bundled for guests. Noindex is the default and helps discourage indexing. Anyone with the URL can still visit. For a private invitation use authenticated hosting protection covering the pages, images, API and generated files. Private sharing previews may be unavailable.

## Verify and deploy

Run `npm run typecheck`, `npm run lint`, `npm test` and `npm run build`. Start the built demo with `npm start`. In another terminal run `npm run test:browser` with an installed Chrome. The script overwrites screenshots in [docs/screens](docs/screens) and tests the demo flow. Keep private screenshots out of source control. Run `node tests/heirloom.mjs` for responsive, accessibility, bookmark and simulated microphone checks. Run `node tests/letter.mjs` with the same TEST_URL for guest links, keepsakes, calendars and wedding-day behavior. See [QA notes](docs/verification.md).

For Vercel, import the project directory as a Next.js project. Use Node 24, the committed lockfile, `npm ci` and `npm run build`. Leave the output directory at the Next.js default. Set the server environment separately in preview and production, with isolated test storage in preview. Assign the public domain and set the matching site URL. Use the Node runtime for the image, calendar and RSVP routes. A static export cannot serve this application. After preview checks and owner approval, publish and recheck link previews, directions and RSVP receipt handling on the target origin.

## Customer inputs and asset sources

The demo portraits, event photos, stationery and venue impression were made with built-in Imagegen. [Photography notes and prompts](docs/photography.md) cover the original collection. See [additional artwork](docs/artwork.md) for the jasmine and ceremony imagery. The original invitation score is a short synthesised plucked melody. Local font subsets come from Fontsource packages under the SIL Open Font License. The [hotel address](https://www.tajhotels.com/en-in/hotels/taj-falaknuma-palace-hyderabad) and [event spaces](https://www.tajhotels.com/en-in/hotels/taj-falaknuma-palace-hyderabad/meetings-and-event-venues) informed the fictional setting. The image is illustrative and no reservation is implied.

A real release needs the family's approved translations and media rights, final event details and map links, actual venue imagery, domain and privacy choices, plus a persistence provider if gathering replies. No payment, analytics, mailing list or third-party media embed is included.
