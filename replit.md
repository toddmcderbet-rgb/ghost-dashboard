# Ghost Leads PPL Hub

## Overview

Ghost Leads PPL Hub is a multi-domain lead management platform designed to replace GoHighLevel functionality. It operates across an internal admin dashboard (`ghostleads.app`) for client, lead, form, and financial management, and a public-facing domain (`localhomepros-contactus.com`) restricted to client-branded forms. The system provides comprehensive client management, lead tracking with assignment/dispute workflows, a dynamic drag-and-drop form builder, and client onboarding capabilities. Its core purpose is to streamline lead generation, distribution, and financial tracking for businesses, offering a robust solution for managing pay-per-lead operations.

## User Preferences

Preferred communication style: Simple, everyday language.

## System Architecture

### Multi-Domain Architecture
The system employs a multi-domain architecture with server-side middleware for domain detection and request routing. The public domain (`localhomepros-contactus.com`) is restricted to form-related routes, while the admin domain (`ghostleads.app`) has full access. Client-side domain configuration is fetched via a dedicated API endpoint.

### Frontend Architecture
The frontend is built with React and Vite, utilizing Wouter for routing and Tailwind CSS v4 for styling with CSS variables. UI components are based on shadcn/ui (New York style) and Radix UI primitives. TanStack React Query manages server state. The admin interface features a dark command-center aesthetic, while public forms are designed for mobile-first, light themes. Inter and JetBrains Mono are used for typography. The form builder incorporates `@dnd-kit` for drag-and-drop functionality.

### Backend Architecture
The backend is an Express.js application running on Node.js, providing RESTful JSON APIs. `esbuild` is used for server bundling, and `tsx` facilitates TypeScript execution during development.

### Data Layer
PostgreSQL serves as the primary database, managed by Drizzle ORM. The database schema is shared between client and server, and Zod schemas are used for validation, generated via `drizzle-zod`. Drizzle Kit handles migrations.

### Key Data Models
- **Clients**: Company profiles with tokens, ad spend, and balance tracking.
- **Leads**: Contact records with assignment status, pricing, and client relationships.
- **Lead Metadata**: Client-specific notes and follow-up status for shared leads.
- **Forms**: Dynamic form definitions including branding, thank-you pages, tracking pixels, and webhooks.
- **Form Elements**: Ordered, draggable fields within forms.
- **Form Submissions**: Captured form data with webhook delivery status.
- **Client Submissions**: Records of onboarding form data.
- **External Integrations**: Data for Facebook/TikTok/Google/YouTube lead sources via Zapier webhooks.
- **Proposals**: Isolated module for creating, viewing, and signing proposals with PDF upload and signature capture.
- **Monthly Ad Spend**: Tracks per-client, per-month ad expenditure.

### Form Builder Features
The form builder includes drag-and-drop field reordering, a live preview for forms and thank-you pages, and extensive branding options (logo, colors, background). Logo uploads use Replit Object Storage. Forms support configurable thank-you pages with tracking pixels and asynchronous webhooks with status tracking. Forms are designed to be mobile-first with large inputs. Required fields include "Source" and "Lead Price" for publishing.

### Security Model
External client dashboards are accessed via unguessable UUID tokens. Public forms are accessible without authentication. Admin routes (`/dashboard/*`) require authentication (though implementation details are pending). Form submissions automatically create leads.

### Project Structure
The project is organized into `client/` (React frontend), `server/` (Express backend), and `shared/` (shared schema and types).

## External Dependencies

### Database
- **PostgreSQL**: Main data store.
- **Drizzle ORM**: Type-safe ORM for database interactions.

### Third-Party Services
- **Webhooks**: For form submissions and external lead integrations.
- **Custom Domains**: `localhomepros-contactus.com` for public-facing forms.
- **Replit Object Storage**: Used for logo and PDF uploads.
- **TextVerified API**: For SMS verification in the Account Factory module.
- **Zapier**: Integrations for lead sources and SMS sequences.
- **Ghost Scraper Bot API**: External Python/Playwright worker communicates exclusively via `/api/ghost-scraper/*`. All routes in this namespace require the `X-GS-API-Key` request header matching the `GHOST_SCRAPER_API_KEY` Replit Secret. Dashboard UI uses `/api/fb/*` (no key needed). Config-read endpoints for the bot live at `/api/ghost-scraper/config/*`.

### Key NPM Packages
- `express`: HTTP server framework.
- `drizzle-orm`, `drizzle-kit`: ORM and migrations.
- `@tanstack/react-query`: Data fetching and caching.
- `@dnd-kit/core`, `@dnd-kit/sortable`: Drag-and-drop.
- `wouter`: Lightweight React router.
- `zod`: Runtime validation.
- `date-fns`: Date formatting.
- `react-signature-canvas`: For drawn signatures.
- `pdf-lib`: For PDF manipulation (appending signatures).
- `puppeteer`: For web automation in the Account Factory.

## Recent Changes

- **Apr 5, 2026**: Group Scout feature — added to Locations → [Market] → Groups tab. New "Scout" mode button launches a form (URL textarea + account + client dropdowns). Backend creates a `fb_scout_jobs` record, proxies a fire-and-forget POST to `VPS_AGENT_URL` (server-side env var), then the VPS calls back `POST /api/ghost-scraper/scout/callback` (protected by X-GS-API-Key) with per-group decisions. Dashboard polls `GET /api/fb/scout/:jobId` every 5s to show live progress. Approved groups show sample posts and a "+ Add to Market" button. New DB tables: `fb_scout_jobs`, `fb_scout_results`. New routes: `POST/GET /api/fb/scout/*` (browser-safe) + `POST /api/ghost-scraper/scout/callback` (VPS-facing). Requires `VPS_AGENT_URL` Replit Secret to be set before use.

- **Apr 5, 2026**: Fixed POST /api/ghost-scraper/errors 500 — added `source` default ("bot"), `severity` default ("error"), 400 guard for missing `message`, full error logging in catch.

- **Apr 2, 2026**: Ghost Scraper API key auth — entire `/api/ghost-scraper/*` namespace locked behind `X-GS-API-Key` header (checked against `GHOST_SCRAPER_API_KEY` secret via `app.use` middleware). Dashboard UI migrated to `/api/fb/*` for all reads/mutations (added `GET /api/fb/scraper-stats`, `PATCH /api/fb/leads/:id`, `GET /api/fb/leads/:id/actions`, `GET /api/fb/system-errors`, `PATCH /api/fb/system-errors/:id/resolve`; extended `GET /api/fb/leads` with groupId/status/actionState filters). Bot config-read mirrors at `GET /api/ghost-scraper/config/*` (markets, clients, accounts, groups, qualification-prompt, lead dedup). No `any` casts — FbClient typed fields used directly.

- **Apr 2, 2026**: Ghost Scraper V2 Extension — added opportunity tracking, error center, dashboard stats, and enhanced configuration. Schema extended: `notes` on fb_locations; `status/excludedServices/includeKeywords/excludeKeywords/tierNotes/notes` on fb_clients; `notes/externalReferenceId/lastLinkedAt` on fb_accounts; `category/notes/lastScannedAt/lastSuccessAt/lastErrorAt` on fb_groups; `qualificationScore/qualificationReasonSummary/status/actionState` on fb_leads. New tables: `fb_opportunity_actions`, `fb_system_errors`. New `/api/ghost-scraper/*` endpoints for stats, opportunity ingestion/update, action logging, error ingestion/resolve, and scan-meta updates. dashboard-scraper.tsx rebuilt with 5 nav sections: Dashboard (stats overview + API cheat sheet), Lead Radar (global opportunity feed with full filtering + quick status updates), Locations (sidebar + 5 per-location tabs: Overview/Clients/Accounts/Groups/Opportunities), Errors (error center with severity filtering + resolve), Comment Log (existing). Enhanced ClientsPanel with status toggle + new fields (excludedServices, includeKeywords, excludeKeywords, tierNotes, notes). Enhanced AccountsPanel with externalReferenceId, notes, lastLinkedAt. Enhanced GroupsPanel with category, notes, scan timestamps.

- **Apr 1, 2026**: Purged and rebuilt Ghost Scraper as a Facebook Group monitoring dashboard. New data model: Locations → Clients (with services, phone, qual description, 2-part comment templates), Facebook Accounts, Facebook Groups, FB Leads (UNIQUE post_url for deduplication), FB Comment Logs. New top nav with Locations (sidebar + per-location tabs: Overview, Clients, Accounts, Groups, Leads), Global Activity Feed, and Bot Comment Log sections. Full bot integration API at `/api/fb/*` — config endpoints (bot reads) and data-push endpoints (bot writes leads/comments). Old nextdoor/reddit scraper schema and routes preserved in DB for data safety; new FB schema lives in separate `fb_*` tables.
- **Mar 13, 2026**: Rebuilt Meeting automation as a 6-stage auto-advancing pipeline. Stages: MEETING_SCHEDULED → MEETING_CONFIRMATION_SENT → MEETING_DAY_REMINDER_SENT → MEETING_1HR_REMINDER_SENT → MEETING_5MIN_REMINDER_SENT → MEETING_COMPLETED. Displayed as a separate "Meetings" section in the Kanban (3rd group alongside Sequence and Pause). On "Set Meeting" (date/time ET + link), lead moves to MEETING_SCHEDULED; timer auto-sends confirmation SMS immediately → MEETING_CONFIRMATION_SENT; day-of at 9 AM ET → MEETING_DAY_REMINDER_SENT; 1 hour before → MEETING_1HR_REMINDER_SENT; 5 min before → MEETING_5MIN_REMINDER_SENT; after meeting time → MEETING_COMPLETED. Each transition sends SMS via Zapier using `meeting_webhook_url` (falls back to main webhook). DB columns: `meeting_scheduled_at_et`, `meeting_link`, `meeting_set_at`, `meeting_automation_status` on `internal_leads` (added via direct SQL). 4 editable meeting SMS templates: MEETING_CONFIRMATION, MEETING_DAY_REMINDER, MEETING_ONE_HOUR, MEETING_FIVE_MIN. Meeting stages use `timerStatus=paused` (independent from sequence timer).
- **Mar 5, 2026**: Added Creative Cadence column to Client Roster (replaces Balance column). New DB fields: lastCreativeLaunchDate (varchar), creativeCadenceUpdatedAt (timestamp). One-click confirm modal sets today's date, calendar icon for manual date override, sortable column (nulls first ascending). Admin-only, stripped from public client endpoint.
- **Feb 25, 2026**: Fixed lead credit bug on client dashboard - Use Lead Credit now updates lead status to "Credited" in DB and adjusts budget (previously only updated metadata). Added month selector to client dashboard for filtering leads by month.
- **Feb 25, 2026**: Added "Leads Delivered Over Time" chart to Admin Overview page, scoped to selected month, excludes Credited leads.