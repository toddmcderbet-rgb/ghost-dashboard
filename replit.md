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

- **Mar 13, 2026**: Added Meeting Set pipeline stage and automated meeting SMS flow. New `MEETING_SET` pause stage in Internal Leads Pipeline. When moving a lead to Meeting Set, admin selects date/time (interpreted as Eastern Time) and meeting link via modal. System stores `meetingScheduledAtET`, `meetingLink`, `meetingSetAt` on the lead record and fires a Zapier webhook with lead info, meeting time (ET + local if timezone known), meeting link, and all 4 editable meeting SMS templates (Confirmation, Day Reminder, One Hour, Five Minute). Separate `meeting_webhook_url` setting available (falls back to main webhook). Re-setting a meeting overwrites previous data and re-fires webhook. DB columns added via direct SQL.
- **Mar 5, 2026**: Added Creative Cadence column to Client Roster (replaces Balance column). New DB fields: lastCreativeLaunchDate (varchar), creativeCadenceUpdatedAt (timestamp). One-click confirm modal sets today's date, calendar icon for manual date override, sortable column (nulls first ascending). Admin-only, stripped from public client endpoint.
- **Feb 25, 2026**: Fixed lead credit bug on client dashboard - Use Lead Credit now updates lead status to "Credited" in DB and adjusts budget (previously only updated metadata). Added month selector to client dashboard for filtering leads by month.
- **Feb 25, 2026**: Added "Leads Delivered Over Time" chart to Admin Overview page, scoped to selected month, excludes Credited leads.