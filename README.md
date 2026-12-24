# devnico.cl

The source of [devnico.cl](https://devnico.cl), the site of Nicoholas Lopetegui, a full-stack developer in Chile. One Next.js app holds the public site, 53 free browser tools, 18 games, an open dataset on the health of Chilean public websites, and the private platform behind it (admin, client portal, quotes, finances).

[Español](README.es.md)

[![Next.js](https://img.shields.io/badge/Next.js-16-black?logo=nextdotjs)](APP/NEXT_APP)
[![Playwright](https://img.shields.io/badge/Playwright-2%2C250%20tests-2ead33?logo=playwright&logoColor=white)](APP/NEXT_APP/tests/e2e)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue)](LICENSE)

![The devnico.cl home page](docs/readme/portada.png)

## What's in it

**[Tools](https://devnico.cl/herramientas).** 53 tools in Spanish that need no account, and 48 of them run entirely in the browser. They range from a QR generator and JSON, JWT and Base64 utilities to Chilean payroll and tax calculators: net salary from gross with pension, health and income tax; freelance invoices (*boletas de honorarios*); VAT; UF and UTM indexed units; and RUT (Chile's national ID) validation. The Chilean calculators can be embedded in other sites.

**[Chilean Web Index](https://devnico.cl/indice-web-chilena).** The websites of 809 public institutions and universities in Chile (municipalities, ministries, hospitals, public services, regional governments), measured one by one on seven dimensions: speed, search, AI readiness, security, email, privacy and directories. The data is open under CC BY 4.0 and the [methodology](https://devnico.cl/indice-web-chilena/metodologia) is public.

**[Games](https://devnico.cl/juegos).** 21 games, many of them Chilean: rayuela, dudo, taca-taca and kite fighting in 3D, on a small WebGL engine written for this site; *carioca*, the family card game, for up to four; a water-balloon fight across a neighborhood square; and *Turno de noche*, where you fix five broken servers from a terminal. They play against bots, two on one device, or with friends through a link; the rooms run on a Cloudflare Worker.

**[AI in the browser](https://devnico.cl/ia).** Speech to text, writing in the air with a finger, humming to notes, depth from a single photo, cutting any object out of an image and a puppet that copies your movements on camera. The models run on the visitor's device and nothing is uploaded.

**[Research](https://devnico.cl/investigacion).** Things you can take apart instead of only reading: a PLC and its control panel, a small model that trains in front of you, how sure an AI is of its own answers, and what a browser reveals without asking. Each one links to its papers.

**Desktop mode.** [/escritorio](https://devnico.cl/escritorio) turns the site into a small operating system, where the tools open as windowed apps.

**The private side.** An admin with finances, a sales pipeline, quotes with shareable links and e-signatures, a CV builder, a client portal, push notifications and a security console.

<p>
  <img src="docs/readme/herramienta.png" alt="Net salary calculator" width="49%">
  <img src="docs/readme/indice.png" alt="Chilean Web Index, December 2026 edition" width="49%">
</p>

## Engineering notes

- **Tested in a real browser.** 2,436 Playwright tests across 220 files cover the tools' math, the rules of every game, accessibility at 320 px, hydration, SEO metadata, security headers and the admin flows.
- **Security in layers.** A Content Security Policy with per-request nonces, Auth.js with Argon2id plus a pepper, MFA and role-based permissions checked server-side. A Redis-backed control plane scores threats and applies reversible responses (rate limits, cooldowns, MFA step-up, temporary blocks with TTL). Irreversible actions always go to a human approval queue, and everything lands in an append-only audit log.
- **Privacy by default.** Most tools never send what you type to the server. Analytics store hashed IPs only.
- **Supply chain.** One pnpm lockfile, with CodeQL, Trivy, Gitleaks and Dependabot in CI.
- **Built for search and AI answers.** Structured data on every page, a generated sitemap, `llms.txt`, and an IndexNow script that notifies search engines of new pages.

```mermaid
flowchart LR
  visitor[Visitor] --> public[Site, tools, index]
  client[Client] --> portal[Portal and quotes]
  admin[Admin] --> backoffice[Backoffice]
  public --> api[Route handlers]
  portal --> api
  backoffice --> api
  api --> pg[(PostgreSQL)]
  api --> redis[(Redis control plane)]
  backoffice --> security[Security console]
  security --> redis
  security --> audit[(Audit log)]
```

## Stack

| Layer | Choice |
| --- | --- |
| App | Next.js 16 (App Router), React 19, TypeScript |
| Data | PostgreSQL with Prisma 7, Redis (AOF, `noeviction`) |
| UI | Tailwind CSS 4, hand-written CSS for the tools |
| Auth | Auth.js v5, Argon2id, TOTP MFA, RBAC |
| Tests | Playwright |
| Deploy | Docker Compose behind Cloudflare |

## Repository layout

```text
APP/NEXT_APP/
  src/app/        routes, pages and route handlers
  src/modules/    domains: landing, tools, games, 3D street, AI cases, desktop mode, finance, CV, quotes
  src/lib/        auth, Prisma, Redis, security, Chilean payroll and tax rules
  prisma/         schema and migrations
  tests/e2e/      Playwright
DOCKER/           production Docker Compose stack
infra/            Cloudflare Workers: contact-form notifications, edge cache, game rooms
```

## Running it locally

```bash
cd APP/NEXT_APP
cp .env.example .env        # fill in the database, Redis and auth secrets
pnpm install
pnpm prisma migrate deploy
pnpm build && pnpm start
pnpm test:e2e               # against the running server
```

## Contact

[contacto@devnico.cl](mailto:contacto@devnico.cl) or [LinkedIn](https://www.linkedin.com/in/nicoholas-lopetegui/).
