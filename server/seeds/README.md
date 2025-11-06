# Tenant Seed Data

This directory contains seed scripts for multi-tenant demo data.

## Running the Tenant Seed

To populate the database with demo shops, subscriptions, and hierarchical users:

```bash
tsx server/seeds/tenant-seed.ts
```

Or alternatively:

```bash
npx tsx server/seeds/tenant-seed.ts
```

## What Gets Created

The seed script creates:

### 3 Demo Shops
1. **TechRepair Paris** (Professional Plan - Active)
2. **Mobile Solutions Lyon** (Starter Plan - Active)
3. **SmartPhone Expert Marseille** (Enterprise Plan - Trial)

### Hierarchical User Structure

Each shop has a complete organizational hierarchy:

**Shop 1: TechRepair Paris**
- Admin: `admin_paris` / `paris123`
- Manager (North): `manager_paris_north` / `paris123`
- Manager (South): `manager_paris_south` / `paris123`
- 3 Commercials reporting to different managers

**Shop 2: Mobile Solutions Lyon**
- Admin: `admin_lyon` / `lyon123`
- Manager: `manager_lyon` / `lyon123`
- 2 Commercials

**Shop 3: SmartPhone Expert Marseille**
- Admin: `admin_marseille` / `marseille123`

### Subscriptions

Each shop has a subscription with different statuses:
- Shop 1: Active professional plan
- Shop 2: Active starter plan
- Shop 3: Trial enterprise plan

## Prerequisites

- Database must be running and accessible
- Database schema must be pushed (run `npm run db:push` first)

## Notes

- All passwords follow the pattern: `{city}123` (e.g., `paris123`)
- The script is idempotent-safe with proper error handling
- Users are created with email verification enabled
