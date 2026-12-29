# EDMO 360 Campaign Planner

A marketing user describes an event. The planner recommends campaigns, writes the drafts, and launches them once a person has approved every piece. It is a prototype for the fictional Connected University, built for the EDMO software engineering intern assignment. Launches are simulated.

**Live app:** https://edmo-campaign-planner-omega.vercel.app. Gemini writes its drafts on the free tier, and the templates take over when that runs out.

![Choosing campaigns, with the chat open](docs/campaigns.jpg)

## Run it

You need Node.js 22.18 or newer. There is no database to install and no key to set.

```bash
git clone https://github.com/hiirrxnn/edmo-campaign-planner.git
cd edmo-campaign-planner
npm install
npm run dev
```

Open http://localhost:3000 and choose a person:

| Person | Role | What they can do |
|---|---|---|
| Priya Nair, Sam Whitfield | Marketing | Everything |
| Elena Torres | Admissions advisor | Nothing. Every page and API call turns her role away, and the attempt is logged |

Data is saved in `.data/`, so it survives a reload and a restart. To start again, stop the app and delete that folder.

### A five-minute tour

1. On the Plans page, type `Plan a webinar for the Online MBA on Jan 14 with $4,000` and confirm the brief. **New plan** does the same with a form.
2. Change a budget or deselect a campaign, and watch the total against the goal. Approve the plan.
3. Open the Google Search ad and change Headline 1 to `Guaranteed admission to our Online MBA`. It breaks two rules, so you can save it but not approve it. **Regenerate** writes a new draft.
4. Open the registration form and remove the email consent field. That blocks approval too.
5. Approve every draft, then launch. The page lists what went live.
6. Open the audit log. Then switch to Elena.

![What went live after a launch](docs/launch.jpg)

The role check also holds without the UI. This signs in as Elena and gets a `403`:

```bash
curl -c cookies.txt -H "Content-Type: application/json" -d '{"userId":"elena"}' http://localhost:3000/api/session
curl -i -b cookies.txt http://localhost:3000/api/plans
```

## Architecture

Next.js, TypeScript and Postgres. One app serves the screens and the API.

```mermaid
flowchart TD
  screens["Screens<br/>src/components"] -->|"changes"| api
  chat["Chat panel<br/>src/components/chat"] -->|"1. message"| api
  chat -->|"2. confirm button"| api
  api["API routes, each behind the role check<br/>src/app/api, src/server/session.ts"]
  api -->|"message"| interpreter["Chat interpreter<br/>reads only, replies with a proposal<br/>src/chat"]
  api -->|"changes"| plans["Plan operations<br/>src/server/plans.ts"]
  plans --> domain["Recommendations, checks, gates<br/>src/domain"]
  plans --> db[("Postgres")]
  plans --> generator["TextGenerator<br/>src/generation"]
  generator --> template["Templates<br/>offline, the default"]
  generator --> llm["Gemini or Claude<br/>when a key is set"]
```

| Folder | What is in it |
|---|---|
| `src/domain` | The rules, as plain functions with no database or network. The server and the browser both use them |
| `src/server` | Sessions, plan operations, audit log, database |
| `src/generation` | One interface for writing text, with a template writer and an LLM writer. The LLM can be Gemini or Claude |
| `src/chat` | Turns a message into a reply and, if something would change, a proposal |
| `src/app` | Pages and API routes, kept thin |
| `src/components`, `src/client` | The interface |
| `tests` | The rules as plain functions. Gates, roles and the audit log through the real API and a real database |

### Where each rule is enforced

The server enforces all of these. The interface shows the same results early, as a convenience.

| Rule | Code | Tests |
|---|---|---|
| Only marketing users get in | `authorizePlanner()` in `src/server/session.ts` | `roles.test.ts` |
| A plan needs at least one campaign and must fit the budget | `planApprovalGate()` in `src/domain/plan.ts` | `gates.test.ts` |
| Copy fits the channel, promises nothing, and the form asks for email consent | `checkAsset()` in `src/domain/checks.ts` | `checks.test.ts`, `promises.test.ts` |
| Launch needs every draft approved and a confirmation | `launchGate()` in `src/domain/plan.ts` | `gates.test.ts` |
| Every approval, edit and launch is logged | `changePlan()` in `src/server/plans.ts` | `audit.test.ts` |

![A draft that breaks two rules can't be approved](docs/drafts.jpg)

## Data model

```mermaid
erDiagram
  users ||--o{ plans : "creates, approves, launches"
  users ||--o{ audit_events : "acts"
  plans ||--|{ campaign_options : "recommends"
  plans ||--o{ assets : "has drafts"
  plans |o--o{ audit_events : "is about"

  users {
    text id PK
    text name
    text role "marketing or advisor"
  }
  plans {
    text id PK
    text status "planning, in_review, launched"
    int revision "goes up on every change"
    text brief "eight columns, one per question"
    text approved_by FK
    text launched_by FK
  }
  campaign_options {
    text id PK
    text channel
    int budget
    int cost_per_registration
    bool selected
    text campaign_ref "set at launch"
  }
  assets {
    text id PK
    text kind "ad, landing_page, form"
    json content
    int version "goes up on every edit"
    text status "draft or approved"
    text approved_by FK
  }
  audit_events {
    int id PK
    timestamp at
    text user_name
    text action
    text summary
    json detail "before and after"
  }
```

The database backs up the code in two places. A draft can't be marked approved without a name and a time, and a trigger rejects any change to the audit log.

## Key decisions

- **A forgotten role check doesn't compile.** Every planner function asks for a `PlannerUser`, and `authorizePlanner()` is the only place that makes one. The role is read from the database on each request and is never stored in the cookie.
- **An approval names the version it is for.** If a colleague changes a draft while you read it, your approval is refused and you see the new text. Any edit takes an existing approval away.
- **One way to change a plan.** `changePlan()` locks the plan, checks it, makes the change and writes the log entry in one transaction. Two people launching at the same moment launch once.
- **A draft may break the rules, but it can't be approved.** Blocking the save would lose people's work.
- **Promises are matched as phrases, not keywords.** "Attending does not guarantee admission" is a sentence the university wants, so a search for "guarantee" would be wrong. Each rule in `src/domain/promise-rules.ts` describes one way of making a promise, and names what excuses it. Rules can't understand a sentence, so an unusual wording can still get through. That is one reason a person approves every draft.
- **The chat has no power of its own.** It understands patterns, so it works offline and can be tested, but it understands less than an LLM would. It only proposes. The button on the card calls the same API as the screens, and typing "yes" is not enough.
- **LLM text is not trusted.** It has to match the content schema and pass the same checks as a person's edit. It gets one chance to fix what the checks found, and then the template takes over.
- **Postgres everywhere.** Locally it is [PGlite](https://pglite.dev), which is Postgres compiled to WebAssembly and runs inside the app. Setup stays short, and tests run the same SQL as production.

## Where the numbers come from

Estimated registrations are the budget divided by the cost per registration, rounded down.

| Channel | Cost | Basis |
|---|---|---|
| Google Search | $77 | Education average of $77.48 per lead, from [WordStream and LocaliQ, quoted by Webtonic](https://www.webtonic.io/blog/education-coaching-google-ads-statistics) |
| LinkedIn | $64 | Education average per lead, from [FoundryCRO, quoted by Webtonic](https://www.webtonic.io/blog/education-coaching-linkedin-ads-statistics) |
| Meta | $28 | Education average of $28.22 per lead, from [WordStream, quoted by The Ad Spend](https://theadspend.com/blog/facebook-leads-education) |
| Retargeting | $20 | Assumption |
| Organic social | $12 | Assumption |
| Email | $6 | Assumption |

The benchmarks are costs per lead, the closest published figure to an event registration. No published figure turned up for the last three, so the app labels them as assumptions. They all live in `src/domain/channels.ts`.

Limits follow [Google Search](https://support.google.com/google-ads/answer/1704389) (30 and 90 characters) and [Google display ads](https://support.google.com/google-ads/answer/7005917) for retargeting. [LinkedIn](https://business.linkedin.com/marketing-solutions/success/ads-guide/single-image-ads) and [Meta](https://en-gb.facebook.com/business/ads-guide/update/image/facebook-feed/?locale=en_GB) accept longer text but cut it off, so their recommended lengths are used. Email, organic and landing page limits are house rules.

Two of the checks have a legal background. US rules on [misrepresentation by colleges](https://www.law.cornell.edu/cfr/text/34/668.71) and the [FTC's notice on job and earnings claims](https://www.ftc.gov/news-events/news/press-releases/2021/10/ftc-targets-false-claims-profit-colleges) are why promises are blocked. [CAN-SPAM](https://www.ftc.gov/business-guidance/resources/can-spam-act-compliance-guide-business) requires a postal address and a way to unsubscribe, so every email carries both in its footer. Asking for consent first goes further than that law does.

## Tests

```bash
npm test
```

There are 271 tests, and they take about ten seconds. Gates, roles and the audit log are tested through the real API routes, with a fresh in-memory Postgres for each file. The wording rules are tested phrase by phrase, which accounts for 141 of the tests. The template writer is checked for every combination of program, event, audience and variant.

The wording rules were also tried on 100 sentences written after them. They caught 30 of 40 promises and wrongly blocked 1 of 60 honest sentences. The clearest misses were then fixed, and the tests list four kinds of wording that still get through.

To test the tests, rules were broken on purpose, one at a time: nine across the app, and the wording rules in 49 ways. The suite failed every time. The LLM writer is tested with stand-ins for Gemini and Claude. Gemini has also been run on the live site with a real key. Claude has not.

GitHub Actions runs them on every push to `main` and every pull request, along with `npm run lint`, `npm run typecheck` and `npm run build`.

## Settings

All of these are optional on your machine. [`.env.example`](.env.example) describes them. With neither API key, the templates write the drafts.

| Variable | Effect |
|---|---|
| `GEMINI_API_KEY` | Gemini writes the drafts. A [free key](https://aistudio.google.com/api-keys) is enough |
| `GEMINI_MODEL` | The Gemini model to use. The default is `gemini-3.5-flash-lite` |
| `ANTHROPIC_API_KEY` | Claude writes the drafts, if there is no Gemini key |
| `ANTHROPIC_MODEL` | The Claude model to use. The default is `claude-opus-5-6` |
| `DATABASE_URL` | Uses this Postgres instead of the embedded one. Required in production |
| `SESSION_SECRET` | Signs the session cookie. Required in production |

### Deploy to Vercel

The build applies the database migrations and stops with a clear message if a setting is missing.

```bash
npx vercel link
npx vercel integration add neon --no-env-pull
openssl rand -hex 32 | npx vercel env add SESSION_SECRET --environment production,preview
npx vercel deploy --prod
```

## What I'd build next

1. **Learn from results.** Record real registrations per channel and replace the benchmark costs with the university's own.
2. **Real launches.** `src/server/ad-platforms.ts` is where the ad platforms would connect. A real launch can fail halfway, so each campaign needs its own status and a retry.
3. **Real sign-in.** The university's single sign-on instead of a list of demo people.
4. **A second reader for promises.** An LLM check beside the patterns to catch paraphrases. It could add a warning but never clear one.
5. **A chat that understands more.** An LLM to read the message, with the same proposals and buttons.
6. **Overlap between channels.** One person can see three campaigns and register once, so the total is optimistic today.

## How AI tools were used

I conducted the research, made the key design decisions, and verified the application across phone, tablet, and desktop screen sizes. Claude Code assisted with the coding and testing.
