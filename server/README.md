# Optional FLIQ publisher and community gallery

The editor works independently of this process. This is a single-owner server for a trusted group. The APK has no default host or embedded credentials. No public service or Instagram account has been configured for this repository.

## Run

Use Node.js 22 or newer. Run a single instance of `node server/publisher.cjs` behind a TLS reverse proxy with private persistent storage. The listener binds to 127.0.0.1 on PORT (default 8787). Route /fliq/v1/ to it. Allow request bodies up to 41 MB for scheduled slides. Configure timeouts and rate limits at the proxy. Keep the storage directory outside any public directory. Do not cache media responses or log credentials or request bodies.

Set these environment variables through the host's secret manager. Never add secrets to source control.

| Variable | Value |
| --- | --- |
| FLIQ_PUBLIC_URL | Public HTTPS origin without a trailing slash. The publication service needs to retrieve temporary media at this address. |
| FLIQ_DIR | Absolute path to a private writable directory. Holds pending rendered slides, captions, job history and public layouts. |
| FLIQ_KEY | Strong private random owner key of at least 32 characters. Anyone who has this key can schedule posts. |
| GALLERY_KEY | Optional separate random contributor key of at least 32 characters. Can publish public templates only. |
| FLIQ_WEB_ORIGIN | Optional exact origin of a separately hosted web editor for CORS. |
| IG_USER_ID, IG_ACCESS_TOKEN, META_API_VERSION | Optional authorized Instagram account ID, valid publishing token for Instagram Login and Graph API version in vNN.N form. Maintain and renew authorization on the server. Omit these for gallery-only operation. |

Use the [Instagram Platform documentation](https://developers.facebook.com/docs/instagram-platform/) to configure the account and permissions. This companion is for a preauthorized account. It does not implement end-user OAuth onboarding.

## Use

- From **Templates → Community templates → Online gallery**, enter your trusted server origin and connect. Reading is public. Enter a contributor key to publish. The latest 50 layouts are visible to anyone who can reach the server. Review the title before publishing. Public copies use generic text and sample photo IDs.
- From **Export → Caption & schedule → Instagram publishing**, enter the same origin and the private owner key. Confirm the displayed account ID and time before scheduling. The client sends up to 20 rendered JPEGs with a total base64 size of 40 MB or less, plus the caption. Keys are kept in app memory until disconnection or reload.
- Queued jobs can be cancelled. Keep the server running. Scheduled times are sent as absolute timestamps. The server starts processing when due. Actual publication time depends on the external service. Jobs more than one hour late expire. A changed account ID prevents sending an existing job to a different account.
- The server makes media available through temporary unguessable URLs during processing. After a job finishes or is cancelled, the server removes the image files and clears its caption. A crash while publishing leaves the job flagged for manual review after restart. Check Instagram before resubmitting to avoid posting twice.
- The server has no public signup, token rotation service or moderation interface. Only share contributor access with trusted people. A calendar event is an independent reminder and does not queue a server job.

Run `node tests/publisher.cjs` for an isolated test using local requests and a simulated Instagram API. No real content is published.
