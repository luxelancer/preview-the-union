# Guest replies

## Replies on WhatsApp

With `reply.whatsapp` set in [data.json](../data.json), nothing below is used. The button opens WhatsApp with the reply written out ([whatsapp.ts](../src/lib/whatsapp.ts)), addressed to that number, and the guest presses send there. The site never learns whether they did, so it only says that the reply is ready. Replies arrive as separate chats, and the site keeps no copy.

## Replies through the site

This applies when `reply.whatsapp` is left out.

Demo mode checks form fields on the device. It never sends replies to the provider. The demo POST endpoint returns 404. The production API has no public method for fetching guest replies.

### Provider contract

The client posts to the same-origin `/api/reply` route. The handler checks the origin against `SITE_URL`, requires JSON and a content length of 1–8192 bytes, validates the guest data and takes the invitation ID from server configuration. Keep the content length header intact at the reverse proxy. A decline has a zero guest count. A positive answer includes the respondent in the total and names at least one celebration by its English title. `celebrations` is empty for a decline, and when the page shows fewer than two celebrations.

The handler sends an HTTPS POST to `REPLY_ENDPOINT` with a bearer credential from `REPLY_SECRET` and an `Idempotency-Key` of `{invitationId}-{requestId}`. The following fictional request illustrates the payload.

```json
{
  "invitationId": "union-ar-2027",
  "requestId": "ab75c326-e1ce-4a45-a92b-a9a838550ec6",
  "name": "Example guest",
  "attending": true,
  "guests": 2,
  "celebrations": ["Sangeet", "Wedding"],
  "message": "Looking forward to it."
}
```

The provider must authenticate the credential and authorise writes exclusively for its assigned invitation, apply per-invitation rate limits, and use an atomic unique key on invitation ID and request ID. Return the original receipt for retries with identical content. Reject conflicting requests. Send a 2xx JSON response only after committing the record.

```json
{"persisted":true,"requestId":"ab75c326-e1ce-4a45-a92b-a9a838550ec6"}
```

Only a matching positive receipt produces a 204 response to the browser. Redirects, missing or mismatched receipts, timeouts, rate limits and storage errors show an unsuccessful confirmation. Unedited retries on the same page reuse the key. An edited form, new visit or device creates a new reply. Names alone do not identify unique guests.

### Operational checks

- Before accepting live replies, configure a shared per-client request limit at the hosting edge for POST /api/reply. Use provider-side quotas and monitor rate-limit responses. The app's origin and size checks alone cannot stop scripted submissions.
- Restrict provider reads and exports to authorised organisers. Set a deletion date and retention process. Avoid logging request bodies, names, messages and bearer credentials. Do not grant the client database access.
- Check the preview origin with a staging credential and synthetic replies. Verify a decline, a full party, a duplicate retry, mismatched invitation, backend outage, malformed receipt, throttling and timeout. Confirm the data in the authorised storage console and remove staging data before launch.
- No live provider was supplied or provisioned. Keep replies disabled in production until these controls are in place.
