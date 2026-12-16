# Announcing an Embergrave update

Finish each owner-requested [main-site release](DEPLOYMENT.md) with one
public update on each of the three game accounts below. This is part of
the publishing task. Running tests, pushing code or building a preview
doesn't send anything.

## 1. Verify what players can open

Use the existing public Sites project. Confirm the current successful
deployment matches the game commit you shipped. Open
[embergravegame.com](https://embergravegame.com/), check the game loads
and try the change you plan to describe. If the host is still serving the
old build, wait for the new one and verify it before posting.

Save the release verification as `tmp/embergrave-release-N.json` using the
Sites version number for N. Use the same fields as the site release record.

| Field | Evidence |
| --- | --- |
| `git.branch`, `git.commit` | `main` and the full deployed game SHA |
| `site.version`, `site.project_id`, `site.version_id`, `site.deployment_id` | The live Sites version and deployment identifiers |
| `site.game`, `site.content_hash`, `site.updated_at` | The matching game SHA, deployed SHA-256 and deployment timestamp |
| `site.url`, `site.access`, `site.status`, `site.domain`, `site.ssl` | `https://embergravegame.com`, `public`, `succeeded`, `active`, `active` |
| `verification.verifiedAt`, `verification.tests.live` | Time of the successful live check in ISO 8601 and `true` or a positive count of passed checks |

Run `npm run release:socials -- N` from the project root. The command reads
the local verification and [public post log](release-posts.json). It cannot
check the live site, authenticate or send posts. Always confirm the current
site version again if resuming later. Review the displayed Git range for
player-visible changes since the last release and leave out housekeeping.

## 2. Publish with the game accounts

For each pending channel, inspect the public feed for this update first.
If the post is already there, record its link and move on. If a submit times
out, check the feed before retrying. Use only the authorized game account.

| Destination | What to publish |
| --- | --- |
| [Embergrave on Ko-fi](https://ko-fi.com/embergrave) | A public post about one player-visible difference. Show it in a gameplay screenshot when useful. Invite a specific piece of feedback. Keep tips optional and leave the welcome post pinned. |
| [Embergrave on itch.io](https://embergravegame.itch.io/embergrave/devlog) | A public devlog explaining the change and where to try it. Link to the website build and explain that website and itch.io saves are separate. Leave the itch.io game package alone unless separately requested. |
| [@EmbergraveGame on YouTube](https://www.youtube.com/@EmbergraveGame) | A public Community post when the owner composer is available. Lead with a short question or a detail worth noticing. If YouTube shows external URLs as plain text, also direct players to the game link in the channel profile. Leave viewer discussions and account settings unchanged. If Posts is unavailable, keep the draft and report the gap. Do not substitute a video upload. |

Link to **https://embergravegame.com/** and use specific, verified details
from this release. A short disclosure for the current game is “Embergrave
uses AI-assisted art and code, plus synthetic character voices.” Identify
staged captures. Include [optional Ko-fi support](https://ko-fi.com/embergrave)
where it fits. Keep the free play link easy to find.

## 3. Verify and save the links

Open each published post, check its author, public visibility, copy, images
and play link, then save the canonical permalink immediately. Replace N and
URL with the deployed version and the corresponding public post URL.

```sh
npm run release:socials -- N record kofi URL
npm run release:socials -- N record itch URL
npm run release:socials -- N record youtube URL
npm run release:socials -- N check
```

The final check exits 0 with all three links, 1 with pending channels and
2 for invalid data. A retry of the same build reuses its links. If one
channel is inaccessible, finish the others, keep the draft locally and
report the exact gap with the verified links. Never record a placeholder,
editor link, sign-in detail or private receipt.

Keep `docs/release-posts.json` with the project, separate from the deployed
game files. Include it in release follow-up commits when pushing is in
scope. Updating the log does not call for redeployment.
