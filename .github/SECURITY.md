# Security policy

## Supported versions

| Version | Supported |
| --- | --- |
| 0.y.z (latest minor) | yes |
| older 0.y.z | no |

Pre-1.0: only the latest minor receives fixes.

## Reporting a vulnerability

Do **not** open a public issue, PR, or discussion for a vulnerability.

Use GitHub private vulnerability reporting:
**Security** tab → **Report a vulnerability** on
<https://github.com/basedgod55hjl/abrasax-ui>. Private reporting is enabled on
this repository, so the report stays visible only to the maintainer until an
advisory is published.

Please include the affected surface or file, the steps to reproduce, what an
attacker gains, and — if you have one — a minimal proof.

## What is in scope

- The pages, scripts and styles under `web/` and `overlay/`.
- The Python dashboards in `src/` and the verification scripts in `tools/`.
- Content injection into a served page (XSS), unsafe handling of query
  parameters (`?gateway=`, overlay `src=`), or a secret leaking into a rendered
  page or log.

## What is out of scope

- The ABRASAX backend, bridge (`:8791`) and gateway (`:9001`) — report those in
  their own repositories.
- A node's own `.env`, LM Studio bearer token, or LAN exposure configured by the
  operator. This repository holds no credentials and reads none at build time.
- Findings that require an already-compromised browser or host.

## What we do with a report

Acknowledge within 72 hours, confirm or reject within 7 days, fix in the next
0.y.z release, and credit reporters in the published advisory unless asked not
to. Never include a live credential in a report — rotate and redact first.
