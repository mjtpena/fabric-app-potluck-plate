# Potluck Plate

Everyone claims a dish; Potluck Plate tracks coverage by course against how many people are really coming (a "maybe" counts as half), checks that each dietary group has a safe main, flags near-duplicate dishes in the same course, and suggests what the next person should bring.

![Screenshot](apps/potluck-plate/docs/screenshot.png)


## This repository

```text
apps/potluck-plate/   the app: React + Vite frontend, Rayfin data model (rayfin/), tests, demo walkthrough
shared/         shared package (@x10/shared): data store, sign-in runtime, UI kit, charts
tools/          deploy, seed, SQL and secrets-check scripts
```

Quick start (no Fabric tenant needed, runs in demo mode with sample data):

```bash
npm install
npm run dev
```

## The problem & rules

Unbalanced potlucks end up with seven desserts, one main, nothing vegan, two identical salads, and guests with dietary requirements left with crisps. Potluck Plate enforces five deterministic planning rules:

1. **Weighted headcount & course coverage:** `yes = 1`, `maybe = 0.5`, `no = 0`; required servings per expected person are starter `0.7`, main `1.0`, side `1.3`, salad `0.8`, bread `0.6`, dessert `1.0`, drink `1.5`. Display coverage is capped at `130%`.
2. **Dietary coverage:** every dietary group with `n` expected guests needs at least one safe main (and `>= 1.5 × n` qualifying servings across mains/sides). Multi-constraint guests require a single dish that satisfies all of their constraints.
3. **Duplicate detection:** dish names are normalised (lowercase, stop words stripped) and flagged when Jaccard token similarity is `>= 0.6` within the same course.
4. **Next-dish suggestion:** prioritises any dietary group without a safe main, then the course with the largest deficit, never suggesting a course already over `110%`.
5. **Kitchen logistics & lock:** warns when dishes needing heat exceed `OVEN_SLOTS` or dishes needing refrigeration exceed `FRIDGE_SHELVES`; once locked, only the host can add dishes.

## What it looks like

A large ceramic dinner plate seen from above on woven linen, divided into seven radial course zones with meniscus coverage rings (notched at 100%), proportional drawn food silhouettes, stitched seams between duplicate dishes, and lit/hollow dietary tokens around the rim. Five lenses (`Coverage`, `Diets`, `Bringers`, `Heat & fridge`, `Duplicates`), a `Host` / `Guest` view switch, a `Today` action panel, and an accessible `List` view showing the exact same coverage percentages and diet matrix. Five tools: **Sign-up Sheet**, **Dietary Roster**, **Warmer Board**, **Run of the Table**, and **About**.

## Prerequisites

- Microsoft Fabric Apps workload in a workspace on a capacity with Edit permission
- Node.js 20+

## Run locally

```bash
# From repo root
npm install

# Demo mode (in-memory store, deterministic seed, persona switcher)
cd apps/potluck-plate
npm run dev

# Fabric-connected local dev
npm run dev:fabric
```

## Deploy

```bash
cd apps/potluck-plate
npx rayfin up --workspace-id <workspace-id>
```

## Seed

```bash
cd apps/potluck-plate
npm run seed:fabric -- --admin-email you@org.com
```

To make another user a host (admin), set `isAdmin: true` on their `Person` record.

## How it works

| Entity | Purpose | Row security |
| --- | --- | --- |
| `Potluck` | Event date, status (`open`/`locked`), oven & fridge capacity | Read open; writes `claims.sub.eq(item.hostSub)` |
| `Guest` | RSVP (`yes`/`maybe`/`no`), party size, dietary tags | Read open; writes `claims.sub.eq(item.guestSub)` |
| `Dish` | Course, servings, diets, heat/fridge flags, arrival status | Read open; writes `claims.sub.eq(item.bringerSub)` |

Pure rules live in `src/domain/rules.ts` with thresholds in `src/domain/config.ts`. All data access goes through `src/domain/store.ts`.

## Known limits

- Table-lock enforcement (blocking non-host dish creation when `status === 'locked'`) and host-override edits are enforced in `src/domain/store.ts` rather than in Rayfin row-level policy predicates.
- Dietary matching relies on self-reported tags and does not replace ingredient-level allergen verification.

## Later

- Recipe card attachments and ingredient allergen lists
- Automated reminder messages for unconfirmed dishes 48 hours before the potluck

## Gallery

**Title:** 12 Days of Fabric Apps: Day 4.5 – Potluck Plate

**Blurb:** Potluck Plate turns group meal planning into a ceramic dinner plate seen from above. As guests claim dishes, radial meniscus rings track course coverage against weighted RSVPs (maybes count as half), rim tokens light up only when each dietary group has a safe main, and stitched seams flag duplicate salads. Built on Microsoft Fabric Apps for AI at Work, it pairs a calm SVG centrepiece with a Sign-up Sheet, Dietary Roster, Warmer Board, and printable Run of the Table.

**Tags:** `Partner | 12 Days of Fabric Apps`

## License

MIT. See [LICENSE](LICENSE).
