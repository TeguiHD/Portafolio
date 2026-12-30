# devnico.cl

The source of [devnico.cl](https://devnico.cl/en), where I publish my work and run my business: the public site, its browser tools, an open dataset on Chilean public websites, and the private panel behind them (finances, sales, quotes, CVs and a client portal). One Next.js app, in production and maintained by one person.

I built it with AI: I use Claude to write code, tests and copy. I decide what gets built, use it, fix what is wrong and answer for what breaks.

[Español](README.es.md)

![The devnico.cl home page](docs/readme/portada.webp)

## Check it yourself

[What has broken here](https://devnico.cl/en/incidents), with the cause and the fix of each failure. And three things you can verify without trusting me:

```bash
curl -sI https://devnico.cl | grep -i content-security-policy   # which scripts may run
dig +short TXT _dmarc.devnico.cl                                # what happens to forged email
curl https://devnico.cl/.well-known/security.txt                # who to tell about a hole
```

## What's in it

**[Tools](https://devnico.cl/herramientas).** Tools in Spanish that need no account. Most run entirely in the browser. They range from a QR generator and JSON, JWT and Base64 utilities to Chilean payroll and tax calculators: net salary from gross with pension, health and income tax; freelance invoices (*boletas de honorarios*); VAT; UF and UTM indexed units; and RUT (Chile's national ID) validation. The Chilean calculators can be embedded in other sites.

**[Chilean Web Index](https://devnico.cl/indice-web-chilena).** The websites of 761 public institutions and universities in Chile (municipalities, ministries, hospitals, public services, regional governments), measured one by one on seven dimensions: speed, search, AI readiness, security, email, privacy and directories. The data is open under CC BY 4.0 and the [methodology](https://devnico.cl/indice-web-chilena/metodologia) is public.

**[Games](https://devnico.cl/juegos).** Many of them Chilean: rayuela, dudo, taca-taca and kite fighting in 3D, on a small WebGL engine written for this site; *carioca*, the family card game, for up to four; a water-balloon fight across a neighborhood square; and *Turno de noche*, where you fix eight faults on one server from a terminal. They play against bots, two on one device, or with friends through a link; the rooms run on a Cloudflare Worker.

**[AI in the browser](https://devnico.cl/ia).** Speech to text, writing in the air with a finger, humming to notes, depth from a single photo, cutting any object out of an image and a puppet that copies your movements on camera. The models run on the visitor's device. The only thing sent out is the air-writing sketch, so a larger model can read it.

**[Research](https://devnico.cl/investigacion).** Things you can take apart instead of only reading: a PLC and its control panel, a small model that trains in front of you, how sure an AI is of its own answers, and what a browser reveals without asking. Each one links to its papers.

**Desktop mode.** [/escritorio](https://devnico.cl/escritorio) turns the site into a small operating system, where the tools open as windowed apps.

**The private side.** An admin with finances, a sales pipeline, quotes with shareable links and e-signatures, a CV builder, a client portal, push notifications and a security console.

<p>
  <img src="docs/readme/fallas.webp" alt="The public list of failures, each with its cause and its fix" width="49%">
  <img src="docs/readme/indice.webp" alt="Chilean Web Index, December 2026 edition" width="49%">
</p>

## Engineering notes

- **Tested in a real browser.** The Playwright tests in [`tests/e2e`](APP/NEXT_APP/tests/e2e) cover the tools' math, the rules of every game, accessibility at 320 px, hydration, SEO metadata, security headers and the admin flows.
- **Security in layers.** A Content Security Policy with per-request nonces, Auth.js with Argon2id plus a pepper, MFA and role-based permissions checked server-side. A Redis-backed control plane scores threats and applies reversible responses (rate limits, cooldowns, MFA step-up, temporary blocks with TTL). Irreversible actions always go to a human approval queue, and everything lands in an append-only audit log.
- **Privacy by default.** Most tools never send what you type to the server. Analytics keep a keyed hash of the IP, plus the IP without its last part for 30 days. The [privacy page](https://devnico.cl/privacidad) (in Spanish) lists every exception, and [one tested function](APP/NEXT_APP/src/modules/medidas/fila.ts) decides what a visit stores.
- **Supply chain.** One pnpm lockfile, `pnpm audit` before each release, and Dependabot. The CodeQL, Trivy and Gitleaks workflows are in [`.github/workflows`](.github/workflows), paused for now.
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
infra/            Cloudflare Workers: contact-form notifications, edge cache, offline copy, game rooms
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

## License

The code is under the [MIT license](LICENSE). The copy, images and design are mine unless credited to someone else.

## Contact

[contacto@devnico.cl](mailto:contacto@devnico.cl) or [LinkedIn](https://www.linkedin.com/in/nicoholas-lopetegui/).
