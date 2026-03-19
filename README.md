<div align="center">
<img width="1200" height="475" alt="GHBanner" src="https://github.com/user-attachments/assets/0aa67016-6eaf-458a-adb2-6e31a0763ed6" />
</div>

# Run and deploy your AI Studio app

This contains everything you need to run your app locally.

View your app in AI Studio: https://ai.studio/apps/drive/1CpnStpVhKo6e_EhNBNVu_ENqdtoQQu7d

## Run Locally

**Prerequisites:**  Node.js

1. Install dependencies:
   `npm install`
2. (Optional but recommended) Configure Supabase:
   - Copy `.env.example` to `.env.local`
   - Set `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY`
   - Run `supabase/schema.sql` in your Supabase SQL editor
3. Run the app:
   `npm run dev`

## Current auth mode

- If Supabase env vars are present, login uses **Supabase Auth + profiles**.
- If not, app falls back to **mock users** from `constants.ts`.

## Phase 1 backend files

- `services/supabaseClient.ts`
- `services/authService.ts`
- `services/tenantService.ts`
- `services/contactsService.ts`
- `supabase/schema.sql`

## What is now connected to Supabase

- Login/session via Supabase Auth (with mock fallback)
- Tenants list sync (read + upsert)
- Contacts module CRUD (read/create/update/delete)
- Team Management connected to `profiles` (list/edit/create user via Auth signup flow)
- Inbox connected to Supabase `conversations` + `messages` (read/send with mock fallback)
- Lead pipeline fields on contacts (`lead_stage`, `last_contact_at`) + follow-up suggested send action from Contacts
- AI Agents connected to Supabase (`ai_agents`) and consumed by Inbox / Agentes AI module
- Daily ops layer: tasks (`contact_tasks`) + timeline events (`contact_events`) in Contacts
- Per-contact automation overrides (`proposal_follow_up_hours`, `onboarding_delay_days`) with global fallback settings
- Dashboard includes internal alert center (overdue tasks, stale leads, proposal follow-up risk)
- Channel setup includes WhatsApp Cloud/Evolution persistence and Embedded Signup backend routes (with real OAuth code exchange support when META env vars are set)
