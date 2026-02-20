# Ghost Leads PPL Hub

## Overview

Ghost Leads PPL Hub is a multi-domain lead management command center designed to replace GoHighLevel functionality. The system operates across two domains:

- **ghostleads.app (Admin)**: Internal dashboard with View, Create, and Grow tabs for managing clients, leads, forms, and finances
- **localhomepros-contactus.com (Public)**: Public-facing domain restricted to form routes only (`/f/*` paths), displaying client branding

Core features include client management, lead tracking with assignment/dispute workflows, a dynamic form builder with drag-and-drop, and client onboarding submissions.

## User Preferences

Preferred communication style: Simple, everyday language.

## System Architecture

### Multi-Domain Architecture
- **Domain Detection**: Server-side middleware inspects hostname to route requests
- **Route Restrictions**: Public domain (`localhomepros-contactus.com`) only allows `/f/*`, `/api/forms/*`, and `/api/config/*` routes
- **Admin Domain**: Full access to all routes on `ghostleads.app` and Replit domains
- **Client-Side Detection**: `use-domain.ts` hook fetches domain config from `/api/config/domain`

### Frontend Architecture
- **Framework**: React with Vite
- **Routing**: Wouter for client-side routing
- **Styling**: Tailwind CSS v4 with CSS variables for theming
- **UI Components**: shadcn/ui (New York style) with Radix UI primitives
- **State Management**: TanStack React Query for server state
- **Design**: Dark command-center aesthetic for admin, mobile-first light design for public forms
- **Fonts**: Inter for UI, JetBrains Mono for data/IDs
- **Drag-and-Drop**: @dnd-kit library for form field reordering

### Backend Architecture
- **Runtime**: Node.js with Express
- **API Pattern**: RESTful JSON endpoints under `/api/*`
- **Build System**: esbuild for server bundling, Vite for client
- **Development**: tsx for TypeScript execution, HMR via Vite middleware

### Data Layer
- **Database**: PostgreSQL with Drizzle ORM
- **Schema Location**: `shared/schema.ts` (shared between client and server)
- **Validation**: Zod schemas generated via drizzle-zod
- **Migrations**: Drizzle Kit with `db:push` command

### Key Data Models
- **Clients**: Company profiles with tokens for external access, ad spend, and balance tracking
- **Leads**: Contact records with assignment status, pricing, and client relationships
- **Lead Metadata**: Per-client notes and follow-up status for shared leads
- **Forms**: Dynamic form definitions with branding, thank-you page settings, tracking pixels, webhooks
- **Form Elements**: Ordered form fields with drag-and-drop support
- **Form Submissions**: Captured form data with webhook delivery status tracking
- **Client Submissions**: Onboarding form submissions
- **External Integrations**: Facebook/TikTok/Google/YouTube lead sources via Zapier webhooks with per-integration pricing and lead counters

### Form Builder Features
- **Drag-and-Drop**: Field reordering with @dnd-kit (PointerSensor + KeyboardSensor)
- **Live Preview**: Real-time form and thank-you page preview panels
- **Branding**: Logo, colors, background customization per form
- **Logo Upload**: Drag-and-drop JPEG upload (1MB max) via Replit Object Storage, replaces legacy URL input
- **Thank-You Page**: Custom headline, message, button, and tracking pixel support
- **Webhooks**: Async processing with status tracking (pending, sent, failed)
- **Mobile-First**: Large inputs (h-14), clean design optimized for paid ad traffic

### Security Model
- External client dashboards use unguessable UUID tokens in URL (`/c/:token`)
- Public forms accessible without authentication at `/f/:slug`
- No authentication on external routes; data is read-only
- Admin routes at `/dashboard/*` (authentication not yet implemented)
- Form submissions create leads automatically

### Project Structure
```
client/           # React frontend
  src/
    pages/        # Route components
      form-builder.tsx    # Form builder with drag-and-drop
      public-form.tsx     # Public form renderer
    components/   # UI components (shadcn/ui)
    lib/          # API client, utilities
    hooks/        # Custom React hooks
      use-domain.ts       # Multi-domain detection
server/           # Express backend
  index.ts        # Domain detection middleware
  routes.ts       # API endpoint definitions
  storage.ts      # Database operations interface
  db.ts           # Drizzle database connection
shared/           # Shared code (schema, types)
  schema.ts       # Drizzle schema definitions
```

## External Dependencies

### Database
- **PostgreSQL**: Primary data store via `DATABASE_URL` environment variable
- **Drizzle ORM**: Type-safe database queries and schema management

### Third-Party Services
- **Webhooks**: Form submissions can trigger POST requests to configured URLs
- **Custom Domains**: localhomepros-contactus.com is the public white-label domain for forms

### Key NPM Packages
- `express`: HTTP server framework
- `drizzle-orm` / `drizzle-kit`: Database ORM and migrations
- `@tanstack/react-query`: Data fetching and caching
- `@dnd-kit/core`, `@dnd-kit/sortable`: Drag-and-drop functionality
- `wouter`: Lightweight React router
- `zod`: Runtime validation
- `date-fns`: Date formatting
- Radix UI primitives: Accessible UI components

### Webhook Payload Structure
Form submission webhooks send a dynamic JSON payload with:
- **Stable metadata**: `event`, `formId`, `formSlug`, `formName`, `submissionId`, `submittedAt`
- **Lead tracking**: `leadSource` (Google/Facebook/TikTok/YouTube/Other), `leadPrice` (string decimal)
- **Client info** (when form linked): `clientId`, `clientToken`
- **Normalized top-level fields**: `fullName`, `phone` (E.164 +1XXXXXXXXXX), `zip` (5 digits), `serviceType`, `details`
- **fields object**: All submitted fields keyed by camelCase names
- **presentFields/missingFields arrays**: For Zap optional field handling

### Form-Level Required Settings
Forms require these fields before publishing:
- **Source**: Google, Facebook, TikTok, YouTube, or Other (traffic source)
- **Lead Price**: Decimal price charged per lead from this form

### External Lead Integrations & Webhook Mapper
- **Integration Endpoint**: `POST /api/external-leads/{webhookToken}` accepts JSON from Zapier
- **Test Mode**: Append `?test=true` to capture payload without creating a lead
- **Field Mapping**: Configure via Settings button to map incoming webhook fields to internal lead schema
  - Supports dot notation for nested paths (e.g., `lead.firstName`, `data.contact.phone`)
  - Required fields: Name (or firstName + lastName combined) and Phone
  - Optional fields: ZIP Code, Service Type
- **Polling Listener**: UI polls every 2s when listening for test webhooks
- **Automatic Normalization**: Phone numbers normalized to E.164 format, ZIP codes cleaned to 5 digits
- **Schema Columns**: `fieldMapping` (JSON), `testPayload` (JSON), `lastTestAt` (timestamp)

### Client Onboarding Features
- **Signature Collection**: Step 2 collects typed full name, date picker (default today), and drawn signature pad with clear button
- **Signature Storage**: signatureDate and signatureImage fields in clientSubmissions table
- **Post-Onboarding Redirect**: Configurable redirect URL via admin UI under Client Onboarding Form card
- **App Settings**: Key-value store in app_settings table for configurable values (e.g., `onboarding_redirect_url`)

### Send a Proposal Module (Isolated)
- **Architecture**: Completely isolated module with no dependencies on lead/client systems
- **Database**: `proposals` table (soft delete via deletedAt) and `proposal_submissions` table
- **Admin Route**: `/dashboard/proposals` - create, view, delete proposals, track signatures
- **Public Route**: `/p/:slug` - view PDF and sign proposal with signature capture
- **PDF Upload**: Drag-and-drop PDF upload (max 10MB) via Replit Object Storage
- **Signature Capture**: react-signature-canvas for drawn signatures on public page
- **Signed PDF Generation**: pdf-lib appends signature page with signer info, timestamp, IP address to original PDF
- **Audit Trail**: Captures IP address, user agent, referrer, accept-language on each submission
- **Redirect**: Configurable post-signing redirect URL per proposal

### Monthly Admin Overview Metrics
- **Database**: `monthly_ad_spend` table stores per-client per-month ad spend (clientId, month YYYY-MM, amount)
- **Aggregation**: Server-side `getMonthlyOverviewMetrics()` computes monthly totals across all clients
- **Revenue Rule**: Sum of finalLeadPrice for "sold" leads only; excludes "Credited" leads and pending market rate leads
- **Active Clients**: Clients with at least 1 delivered lead (sold/Credited) in the selected month
- **Month Selector**: Admin Overview page has prev/next month navigation, defaults to current month
- **Ad Spend**: Per-client per-month input in client table; no carry-over between months
- **Admin-Only Endpoints**: `/api/admin/overview-metrics`, `/api/admin/monthly-ad-spend`

## Recent Changes

- **Feb 20, 2026**: Added monthly admin overview metrics - month selector with live DB-aggregated KPIs (revenue, leads, avg cost, ad spend, profit, active clients), per-client per-month ad spend table, revenue excludes credited/unpriced leads
- **Jan 27, 2026**: Added Account Factory Learning Mode - records user interactions during manual signup to learn CSS selectors for form fields, saves learned selectors to database for future automated runs, UI toggle (mutually exclusive with Training Mode), API routes for getting/clearing learned selectors
- **Jan 25, 2026**: Completed Account Factory Phase 2 - Puppeteer automation with stealth plugin, TextVerified API service for SMS code polling, human-like typing delays, proxy authentication, success state verification via URL/cookies/DOM checks, automatic bot record creation on success, rental cancellation on failure
- **Jan 25, 2026**: Added Account Factory module to Ghost Scraper - automated Nextdoor account creation with TextVerified SMS verification, identity generator (American names, Gmail aliases, secure passwords), job queue with status tracking, database table `account_factory_jobs`
- **Jan 25, 2026**: Added Ghost Scraper module Phase 1 - database schema (6 tables: scraper_bots, scraper_sources, scraper_leads, scraper_campaigns, scraper_campaign_steps, scraper_message_logs), full CRUD operations, dashboard with 5 tabs (Live Feed, Bot Army, Sources, Campaigns, Logs)
- **Jan 18, 2026**: Moved Internal Leads Pipeline to Internal Leads page as the PRIMARY view with Pipeline/List toggle; Pipeline shows Kanban with SMS templates and settings tabs, List shows submission table; updated Create & Build to link to Internal Leads page
- **Jan 18, 2026**: Added Internal Leads Pipeline - CRM-style Kanban with automated SMS follow-up sequences, 11 stages (8 sequence + 3 pause), server-side timer engine (10s polling), Zapier webhook integration for SMS, message logging, and configurable templates with token replacement
- **Jan 12, 2026**: Enhanced Send a Proposal module - dark theme public page with Ghost branding, fixed proposal link copying using PUBLIC_APP_URL env var, updated post-sign redirect message, added comprehensive signature audit modal in admin with PDF preview, signature image, signer details, timestamps, IP, user agent, redirect URL, and referrer
- **Jan 12, 2026**: Added Send a Proposal module - isolated proposal system with PDF upload via Object Storage, signature capture with react-signature-canvas, signed PDF generation via pdf-lib (appends signature page), audit trail (IP, user agent, referrer), and configurable post-signing redirect
- **Dec 31, 2025**: Added post-onboarding redirect URL setting with admin UI input field under Client Onboarding Form card, URL validation, and automatic redirect 3 seconds after successful submission
- **Dec 31, 2025**: Enhanced signature collection in Step 2 with three inputs (full name, date picker, signature pad) and validation; green "Place Order" button in Step 3
- **Dec 31, 2025**: Improved mobile UI for public forms - reduced header visual weight (smaller logo h-12, text-lg brand name, text-xl headline), added skeleton loader for faster perceived loading, tightened spacing throughout, increased side padding to px-6
- **Dec 31, 2025**: Replaced Logo URL input with drag-and-drop file upload (JPEG only, 1MB max) using Replit Object Storage; added LogoUploader component with preview, success/error states, and "Remove logo" button
- **Dec 30, 2025**: Added Webhook Mapper for external lead integrations with test webhook capture, field mapping UI, nested path support, and automatic data normalization
- **Dec 26, 2025**: Added external lead integrations for Facebook/TikTok/Google/YouTube via Zapier webhooks with unique webhook tokens per integration, lead price settings, and leads counter
- **Dec 26, 2025**: Added form duplication feature with deep clone of all settings, elements, and branding (unique name/slug generation)
- **Dec 26, 2025**: Added required Source and Lead Price fields to forms, with validation before publish
- **Dec 26, 2025**: Updated client dashboard with stable columns: Date, Source+Price (with emoji icons), Name, Phone, ZIP, Service, Status, Follow Up & Notes
- **Dec 26, 2025**: Webhook payload now includes leadSource and leadPrice from form settings
- **Dec 26, 2025**: Enhanced webhook payload with dynamic fields, E.164 phone format, presentFields/missingFields arrays
- **Dec 24, 2025**: Fixed form save functionality by filtering read-only fields before API calls
- **Dec 24, 2025**: Added live thank-you page preview panel in form builder
- **Dec 24, 2025**: Implemented drag-and-drop field reordering with @dnd-kit
- **Dec 24, 2025**: Built multi-domain architecture with route restrictions
- **Dec 24, 2025**: Mobile-first public form design with large inputs and clean styling
