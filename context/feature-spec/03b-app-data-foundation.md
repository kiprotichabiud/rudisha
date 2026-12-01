# 03b · App data foundation

**Status:** Approved by user on 2026-12-01 as the prerequisite for Feature 04
**Phase:** 3 · Schema and app shell
**Purpose:** Add only the data prerequisites required by Spec 04; Spec 04 must not recreate these models.
**Depends on:** spec 00 (Prisma setup), spec 03 (onboarding and its eight area slugs)

## Goal

Create the app's `User`, `Area`, and `UserArea` data foundation, seed the eight Nairobi pilot areas, and provide a shared server helper that maps the signed-in Clerk user to the app's `User` row. Keep the selected onboarding areas in sync with `UserArea` so the lost-report wizard can read the user's areas from the database.

This foundation does not add `Category` or `Report`; those belong to Spec 04.

## Requirements from existing project rules

- Clerk remains the only source of identity. The helper reads the signed-in Clerk ID with Clerk server helpers; it never accepts a user ID from the browser.
- `User.clerkUserId` is unique. Do not add password or custom-session fields.
- The app roles are `USER` and `ADMIN`; new app users default to `USER`.
- IDs are UUID strings.
- `UserArea` connects a `User` to an `Area` and prevents duplicate pairs.
- The eight seeded area slugs and labels match `lib/areas.ts`: Westlands, CBD, Kilimani, Kasarani, Karen, Eastleigh, Ngong Rd, South B.
- Area seeding is idempotent and does not create duplicates when run repeatedly.
- The shared helper creates or finds the app user by Clerk ID and returns only fields the caller needs.
- Completing onboarding persists the selected area slugs to `UserArea` and keeps Clerk `publicMetadata` in sync, following Spec 03's existing metadata requirement. Saving the same selection twice is safe.
- Schema changes use a new Prisma migration. Review the generated SQL before applying it. Do not edit generated Prisma output by hand.
- No `Category`, `Report`, matching, photo, verification, handover, staff, partner, or help-desk model is added here.

## Approved minimal schema

- `User`: UUID primary key, unique `clerkUserId`, `role` with `USER`/`ADMIN` values and default `USER`, `isSuspended` boolean default false, `createdAt`, `updatedAt`.
- `Area`: UUID primary key, unique stable `slug`, and display `name`.
- `UserArea`: `userId` and `areaId` foreign keys with a composite primary key and an index by `areaId`.

Do not add email, phone, coordinates, or other fields without an approved requirement.

## Implementation units

### 3b.1 Schema, migration, and area seed

Add the three models and role enum to `prisma/schema.prisma`; create an additive migration; add or extend the existing seed entry point to upsert the eight areas by slug. No existing models or migrations may be recreated or rewritten.

**Check:** Prisma validation and client generation pass; migration applies to a fresh and existing database; seed can run twice without duplicates; typecheck, lint, and build pass.

### 3b.2 Clerk-to-app user helper and onboarding area sync

Add a shared server-only helper under `server/services/` that uses `auth()` and Prisma to upsert the current app user by Clerk ID. It must not accept an identity from client input. Update the onboarding completion action to synchronize the selected slugs to `UserArea` and retain the `publicMetadata` update from Spec 03. Empty selection removes any prior `UserArea` selections. Keep writes idempotent and report a save failure to the existing onboarding UI.

**Check:** an authenticated Clerk user maps to one app row across repeat calls; unknown area slugs are rejected or dropped using the existing fixed area source; area selection, replacement, and empty selection persist; typecheck, lint, and build pass.

## Approved assumptions

- `Area.slug` is the stable key that matches the IDs in `lib/areas.ts`; the database `Area.id` remains a UUID as required by code standards.
- `UserArea` has no separate UUID because the `(userId, areaId)` pair is unique and fully identifies the relation.
- `User.isSuspended` is the boolean suspension state; it defaults to false. Services that perform protected actions must reject suspended users.
- The configured remote PostgreSQL service is available; the migration and area seed were applied and checked there. The local Docker database remains unused, as requested.

## Open questions

- Verify the Clerk-to-database mapping and onboarding sync with a live signed-in Clerk session.

## Out of scope

The report/category models and lost-report flow in Spec 04, dashboard data, additional area management, and any auth system other than Clerk.
