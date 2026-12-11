# Xinhao Dong — personal website

This repository contains the static site published at
[`xinhaodong.github.io`](https://xinhaodong.github.io/).

## Structure

- `index.html` — academic homepage and research
- `photography/index.html` — photography collection and lightbox
- `assets/css/site.css` — shared visual system and responsive layout
- `assets/js/site.js` — mobile navigation and gallery interaction
- `assets/photos/` — responsive WebP and JPEG derivatives
- `assets/cv/` — current public CV
- `assets/papers/` — public versions of research PDFs
- `assets/slides/` — presentation PDFs linked from the research page
- `scripts/build_cv.py` — editable CV source; rebuilds the public PDF
- `scripts/add_public_authors.py` — adds author details to a public copy of an anonymous manuscript

Paper and CV links use relative paths, so GitHub Pages serves the files from
this repository without Dropbox uploads. The anonymous submission PDFs in the
research directories are preserved; the public versions here add author details
to their first pages. The pension and migration paper retains its collaborator
link. To update the CV, rebuild `assets/cv/CV_XinhaoDong.pdf` and also replace
the local administrative copy.

## Updating the credit-card paper

The homepage and CV retain the stable public URL
[`assets/papers/existing-credit-new-credit-monetary-transmission.pdf`](https://xinhaodong.github.io/assets/papers/existing-credit-new-credit-monetary-transmission.pdf).
The current title is *Monetary Policy and Borrowing Limits: New versus Existing Credit Cards*.
The current public PDF is the 46-page reading copy built on 27 November 2026,
copied without modification from the research project's
`LATEST_DRAFT/Paper_A_latest.pdf` on 27 November 2026.
`LATEST_DRAFT/VERSION.txt` identifies the source revision as
`rewrite_20261117_nominal`. Replace the public PDF from `LATEST_DRAFT/` for
future updates, verify the copy, and synchronize the title and summaries in
`index.html` and `scripts/build_cv.py`. No earlier-title annotation is displayed.
The EWMES 2026 slides remain linked below the paper.

## Updating the CHIP paper

The homepage title, Paper button, and CV share the stable public URL
[`assets/papers/who-gets-protection.pdf`](https://xinhaodong.github.io/assets/papers/who-gets-protection.pdf).
The current file is the 51-page v9 manuscript dated 4 October 2026, with the
author's name and affiliation added to the first page. It remains listed as a
working paper; submission status is not displayed.

The research repository is private. Its source changes and Actions artifacts do
not automatically update this public copy. Keep that repository private and publish
only the intended public manuscript here. GitHub Pages serves a replacement at the
same URL once the website's `main` branch deploys; existing links need no changes.

To refresh this copy from a local checkout, first build the research PDFs with
`bash scripts/build_pdfs.sh` from the CHIP repository. Then, from this website
checkout (Python requires `pypdf` and `reportlab`):

```bash
python3 scripts/add_public_authors.py \
  /path/to/CHIP_Project/.build/pdf/manuscript-v9.pdf \
  assets/papers/who-gets-protection.pdf \
  --title 'Who Gets Protection? Interprovincial Inequality in Social Protection after Land Expropriation in China' \
  --authors 'Xinhao Dong' \
  --affiliation 'Department of Economics, Simon Fraser University' \
  --author-top 184
python3 scripts/build_cv.py assets/cv/CV_XinhaoDong.pdf
```

Check the first-page author placement if the manuscript layout changes, verify
that all original pages are retained, and update the title and summary in
`index.html` and `scripts/build_cv.py` when needed. Publish the resulting
files to the website's `main` branch and verify the live PDFs after deployment.

Camera originals are intentionally not committed. Keep originals outside the
repository, remove private EXIF/GPS metadata, and generate responsive web
derivatives before publishing. The current collection uses 640, 1280, and up
to 2400-pixel widths so browsers can choose an appropriate file.

## Regional analytics and session replay

**Paused on 11 December 2026 at the owner's request. Only Statcounter is active.**
Both HTML loaders, the complete `assets/js/session-replay.js` implementation, and
the `.replay-*` CSS block are commented out. Newly loaded or refreshed pages do
not run PostHog analytics, regional checks, recording, or the settings UI.
Statcounter's snippets are unchanged. Saved code, regional configuration, tests,
SQL, the private dashboard, and historical data are retained for future use.

To restore PostHog, remove the marked pause comments around the script body,
its CSS block, and the loader in both `index.html` and `photography/index.html`.
Then update the script/style cache versions in both pages, synchronize the script
version assertion in `scripts/test-session-replay.mjs`, review the regional policy
and cloud settings, and run the saved checks before publishing. The integration
tests below exercise the original enabled implementation; restore it before
running them. Keep Statcounter in place unless the owner separately requests removal.

The sections below document the **saved, inactive setup**, not current collection.

The operator confirmed this is a Canadian personal website and requested a
**known-restrictions strategy**, replacing the original five-region allowlist.
As of 1 December 2026, recognized non-US countries outside the configured
consent/review lists automatically enable replay. The US is evaluated separately:
40 states plus DC are automatic; ten states and unknown state codes keep opt-in.
Unknown country codes also keep opt-in. The exact configuration is in
[config/regional-replay-policy.json](config/regional-replay-policy.json), and
the reasons and unresolved questions are in
[the regional policy note](docs/regional-replay-policy.md).

This is the owner's selected deployment policy, **not a finding that every other
jurisdiction has been legally cleared**. The rule distinguishes consent grounds
from review holds; it must not be described as a complete worldwide legal map.
Public navigation only, masked inputs, no identity joining, private analysis, and
the ability to turn recording off remain essential to the current scope.
Manage the rule at
[session-replay-auto-region](https://us.posthog.com/project/781540/feature-flags/1154967).
The two boolean conditions use the generated country regex or `^US$` plus the
documented subdivision regex, with 100% rollout inside either condition.
The `regional-replay-v1` payload identifies the client/server contract, not the
date of the legal review. Changing the site to commercial or institutional use
requires reviewing the policy again. PostHog internal AI training was disabled
in organization settings; this choice applies prospectively. Review this policy
before **1 May 2027**, including India's scheduled legal changes.

The runtime contract is:

- An explicit `basic`, `granted`, or `denied` visitor choice takes priority over
  regional defaults. Existing choices keep their meaning. Browser GPC/DNT
  signals disable replay. Automatic recording is never saved as visitor consent.
- With no saved choice, the page asks PostHog's public `/flags?v=2` endpoint to
  evaluate the current request's IP against the regional rule. The request uses
  the same non-identifying string for everyone, sends no page URL, and uses no
  cookies or stored identifier. Never create a PostHog person for
  `regional-replay-policy-check` or use that string for analytics events.
- Only a successful `condition_match` with a boolean `enabled: true` and payload
  `{"policy":"regional-replay-v1"}` permits automatic replay. The recognized
  country regex is generated from ISO codes minus the configured exclusions.
  Keep the US subdivision condition separate, so the non-US default cannot
  override a restricted or unknown US state. Missing GeoIP is never an auto grant.
- Missing locations, disabled rules, invalid responses, quota limits, network
  errors, and a two-second timeout fall back to cookieless basic analytics.
  The recording SDK is initialized only after this decision, so very short
  visits can leave before analytics starts. IP geolocation is approximate and
  can reflect a VPN or proxy rather than a visitor's actual location.
- Basic mode counts visits and PDF clicks but disables replay, autocapture,
  heatmaps, and person profiles. Replay mode retains PostHog's IP capture and
  masks form inputs. Events include `site_analytics_mode` for comparison.
- Footer settings allow visitors to change their choice. Revocation stops
  recording immediately and invalidates queued callbacks. No consent prompt
  opens automatically. A cached page rechecks its settings on return.

Some specifically reviewed automatic regions have the following primary
guidance. These examples do not certify every country covered by the wider
default. Canada's OPC
explains that Canadian privacy laws generally do not cover individuals'
non-commercial websites and blogs
([OPC](https://www.priv.gc.ca/en/report-a-concern/leg_info_201405/)). Australia's OAIC
describes the personal-capacity exclusion
([OAIC](https://www.oaic.gov.au/privacy/your-privacy-rights/social-media-and-online-privacy/social-media)).
New Zealand's commissioner describes the personal/domestic exception, while
lawful collection remains required
([NZ OPC](https://www.privacy.org.nz/responsibilities/your-obligations/)). Hong
Kong's PCPD recommends transparent notice, opt-out, and respect for tracking
preferences, including for non-marketing behavioural tracking
([PCPD](https://www.pcpd.org.hk/english/publications/files/online_tracking_e.pdf)).
Singapore's PDPA section 4(1)(a) excludes individuals acting in a personal or
domestic capacity from the data-protection obligations; the PDPC describes
personal capacity as acting for one's own purposes
([PDPC, paragraphs 6.8–6.9](https://www.pdpc.gov.sg/-/media/Files/PDPC/PDF-Files/Advisory-Guidelines/AG-on-Key-Concepts/Advisory-Guidelines-on-Key-Concepts-in-the-PDPA-17-May-2022.ashx#page=23)).
Public navigation only, masked inputs, a visible replay status in the footer,
and an accessible off switch are part of this implementation. Do not silently
expand it to logged-in pages, sensitive forms, or other data uses.

Run the simulated integration tests for both HTML consumers with
`node scripts/test-session-replay.mjs`. These check client decisions and races;
they do not certify legal eligibility, real-world GeoIP accuracy, or successful
recording ingestion. For client recording changes, verify actual-IP fallback and
playback before publication. Regional-rule edits require positive and negative
server evaluations. Test country overrides must never be added to the production
request body.
For regional-rule changes, run `python3 scripts/check-regional-flag.py` to verify
the local code partitions and the live public flag endpoint against the recorded
configuration. Its synthetic country overrides are confined to the test script;
it creates no analytics events or person profiles. A successful rule test proves
the implementation matches the configuration, not that its legal assumptions
are correct. The recording path itself is unchanged by a server-only rule edit.
The expanded rules passed 79 of 80 initial live cases. The remaining case exposed
case-insensitive US matching; after switching it to `^US$`, all three focused
checks (lowercase `us/NY`, valid `US/NY`, and `CN/NY`) passed. The local partition
check covers all 249 recognized country codes, 50 US states, and DC.

## Private analytics dashboard

The dashboard is retained, but the paused website integration sends no new data
from pages loaded after the pause. Previously open pages must refresh to adopt it.

Open [网站访客总览](https://us.posthog.com/project/781540/dashboard/2440277)
after signing in to PostHog. Public sharing is disabled. The dashboard defaults
to **Today** and filters events to `xinhaodong.github.io`, excluding local preview
traffic. It contains visitor and session counts, pageviews, pages per session,
traffic channels, popular pages, referrers, a location map, and an IP/path/replay
detail table. The first card is today's unique visitors when viewing Today and
the average daily unique visitors for a multi-day range, not distinct people
across that entire range.

The project time zone is `America/Cambridge_Bay`, matching the existing
Statcounter project for daily comparisons. Keep it synchronized with the explicit
display time zone in [the detail query](scripts/posthog-visit-details.sql).
The detail table follows dashboard date filters and lists the latest 100
pageviews. Replay links open the corresponding session, including its page
navigation timeline; a link does not guarantee that an uploaded recording is
still available. Basic cookieless events show `未采集` for IP/location and have no
replay link.

The dashboard refreshes every 15 minutes while open in the configured browser;
**Refresh** updates it on demand. The description includes quick links to the
full-width [visit details](https://us.posthog.com/project/781540/insights/dt0bIxs7),
[live activity](https://us.posthog.com/project/781540/activity/events), and
[session replay](https://us.posthog.com/project/781540/replay/home). These project-wide
activity/replay pages may also include setup tests; the dashboard itself filters
to the production host. No API read credential is embedded in the public site.

Verification on 1 December 2026: 58 simulated client integration cases passed,
an intentionally broken fallback was rejected by the tests, regional flag
positive/negative/actual-IP evaluations passed, and a real masked recording of
homepage-to-photography navigation was played back from PostHog. The deployed
HTML and shared script matched the committed files. Statcounter was preserved.
