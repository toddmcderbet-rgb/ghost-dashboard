# Ghost Media PPL Hub

## Overview

Ghost Media PPL Hub is a lead management command center designed to replace GoHighLevel functionality. The application manages lead and client data with two distinct areas:

- **Internal (Admin)**: Dashboard with View, Create, and Grow tabs for managing clients, leads, and custom forms
- **External (Client)**: Read-only dashboards accessible via secure tokenized URLs (no authentication required)

Core features include client management, lead tracking with assignment/dispute workflows, a dynamic form builder, and client onboarding submissions.

## User Preferences

Preferred communication style: Simple, everyday language.

## System Architecture

### Frontend Architecture
- **Framework**: React with Vite (not Next.js despite initial spec)
- **Routing**: Wouter for client-side routing
- **Styling**: Tailwind CSS v4 with CSS variables for theming
- **UI Components**: shadcn/ui (New York style) with Radix UI primitives
- **State Management**: TanStack React Query for server state
- **Design**: Dark mode first, minimal command-center aesthetic with Inter font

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
- **Forms**: Dynamic form definitions with ordered elements
- **Form Submissions**: Captured form data with optional webhook delivery
- **Client Submissions**: Onboarding form submissions

### Security Model
- External client dashboards use unguessable UUID tokens in URL (`/c/:token`)
- No authentication on external routes; data is read-only
- Admin routes at `/dashboard/*` (authentication not yet implemented)
- Form submissions create leads automatically

### Project Structure
```
client/           # React frontend
  src/
    pages/        # Route components
    components/   # UI components (shadcn/ui)
    lib/          # API client, utilities
    hooks/        # Custom React hooks
server/           # Express backend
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

### Key NPM Packages
- `express`: HTTP server framework
- `drizzle-orm` / `drizzle-kit`: Database ORM and migrations
- `@tanstack/react-query`: Data fetching and caching
- `wouter`: Lightweight React router
- `zod`: Runtime validation
- `date-fns`: Date formatting
- Radix UI primitives: Accessible UI components