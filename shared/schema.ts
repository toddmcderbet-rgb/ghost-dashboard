import { sql } from "drizzle-orm";
import { pgTable, text, varchar, integer, decimal, timestamp, boolean } from "drizzle-orm/pg-core";
import { relations } from "drizzle-orm";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod";

// Clients table
export const clients = pgTable("clients", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  name: text("name").notNull(),
  company: text("company").notNull(),
  email: text("email").notNull(),
  token: varchar("token").notNull().unique(),
  status: varchar("status", { length: 20 }).notNull().default("active"),
  adSpend: decimal("ad_spend", { precision: 10, scale: 2 }).notNull().default("0"),
  balance: decimal("balance", { precision: 10, scale: 2 }).notNull().default("0"),
});

export const clientsRelations = relations(clients, ({ many }) => ({
  leads: many(leads),
  leadMetadata: many(leadMetadata),
}));

export const insertClientSchema = createInsertSchema(clients).omit({ id: true });
export type InsertClient = z.infer<typeof insertClientSchema>;
export type Client = typeof clients.$inferSelect;

// Leads table
export const leads = pgTable("leads", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  name: text("name").notNull(),
  phone: text("phone").notNull(),
  zip: varchar("zip", { length: 10 }).notNull(),
  service: text("service").notNull(),
  source: text("source").notNull(),
  status: varchar("status", { length: 20 }).notNull().default("unassigned"),
  clientId: varchar("client_id").references(() => clients.id, { onDelete: "set null" }),
  price: decimal("price", { precision: 10, scale: 2 }).notNull().default("50"),
  date: timestamp("date").notNull().defaultNow(),
  isMarketRate: boolean("is_market_rate").notNull().default(false),
  marketRateStatus: varchar("market_rate_status", { length: 20 }).notNull().default("fixed"),
  finalLeadPrice: decimal("final_lead_price", { precision: 10, scale: 2 }),
});

export const leadsRelations = relations(leads, ({ one, many }) => ({
  client: one(clients, {
    fields: [leads.clientId],
    references: [clients.id],
  }),
  metadata: many(leadMetadata),
}));

export const insertLeadSchema = createInsertSchema(leads).omit({ id: true });
export type InsertLead = z.infer<typeof insertLeadSchema>;
export type Lead = typeof leads.$inferSelect;

// Lead metadata (client-specific: follow-up status, notes, credited flag)
export const leadMetadata = pgTable("lead_metadata", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  leadId: varchar("lead_id").notNull().references(() => leads.id, { onDelete: "cascade" }),
  clientId: varchar("client_id").notNull().references(() => clients.id, { onDelete: "cascade" }),
  followUpStatus: varchar("follow_up_status", { length: 20 }).notNull().default("none"),
  notes: text("notes").default(""),
  isCredited: boolean("is_credited").notNull().default(false),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

export const leadMetadataRelations = relations(leadMetadata, ({ one }) => ({
  lead: one(leads, {
    fields: [leadMetadata.leadId],
    references: [leads.id],
  }),
  client: one(clients, {
    fields: [leadMetadata.clientId],
    references: [clients.id],
  }),
}));

export const insertLeadMetadataSchema = createInsertSchema(leadMetadata).omit({ id: true, createdAt: true, updatedAt: true });
export type InsertLeadMetadata = z.infer<typeof insertLeadMetadataSchema>;
export type LeadMetadata = typeof leadMetadata.$inferSelect;

// Forms table - enhanced for form builder
export const forms = pgTable("forms", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  name: text("name").notNull(),
  slug: varchar("slug").notNull().unique(),
  clientId: varchar("client_id").references(() => clients.id, { onDelete: "set null" }),
  status: varchar("status", { length: 20 }).notNull().default("draft"),
  isActive: boolean("is_active").notNull().default(false),
  visits: integer("visits").notNull().default(0),
  submissions: integer("submissions").notNull().default(0),
  logoUrl: text("logo_url"),
  backgroundColor: varchar("background_color", { length: 20 }).default("#0a0a0a"),
  backgroundImage: text("background_image"),
  primaryColor: varchar("primary_color", { length: 20 }).default("#6366f1"),
  customImageUrl: text("custom_image_url"),
  brandName: text("brand_name"),
  headline: text("headline").default("Get A Free Quote!"),
  subheadline: text("subheadline"),
  buttonText: text("button_text").default("GET MY QUOTE"),
  buttonColor: varchar("button_color", { length: 20 }).default("#16a34a"),
  thankYouHeadline: text("thank_you_headline").default("One of our representatives will contact you ASAP!"),
  thankYouMessage: text("thank_you_message").default("Keep an eye out for a text!"),
  thankYouButtonText: text("thank_you_button_text"),
  thankYouButtonUrl: text("thank_you_button_url"),
  trackingCode: text("tracking_code"),
  webhookUrl: text("webhook_url"),
  source: varchar("source", { length: 20 }),
  leadPrice: decimal("lead_price", { precision: 10, scale: 2 }),
  isMarketRate: boolean("is_market_rate").notNull().default(false),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

export const formsRelations = relations(forms, ({ one, many }) => ({
  client: one(clients, {
    fields: [forms.clientId],
    references: [clients.id],
  }),
  elements: many(formElements),
  formSubmissions: many(formSubmissions),
}));

export const insertFormSchema = createInsertSchema(forms).omit({ id: true, createdAt: true, updatedAt: true });
export type InsertForm = z.infer<typeof insertFormSchema>;
export type Form = typeof forms.$inferSelect;

// Form Elements - fields within a form
export const formElements = pgTable("form_elements", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  formId: varchar("form_id").notNull().references(() => forms.id, { onDelete: "cascade" }),
  elementType: varchar("element_type", { length: 30 }).notNull(),
  label: text("label").notNull(),
  placeholder: text("placeholder"),
  helpText: text("help_text"),
  options: text("options").array(),
  isRequired: boolean("is_required").notNull().default(true),
  position: integer("position").notNull().default(0),
});

export const formElementsRelations = relations(formElements, ({ one }) => ({
  form: one(forms, {
    fields: [formElements.formId],
    references: [forms.id],
  }),
}));

export const insertFormElementSchema = createInsertSchema(formElements).omit({ id: true });
export type InsertFormElement = z.infer<typeof insertFormElementSchema>;
export type FormElement = typeof formElements.$inferSelect;

// Form Submissions - lead data from form submissions
export const formSubmissions = pgTable("form_submissions", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  formId: varchar("form_id").notNull().references(() => forms.id, { onDelete: "cascade" }),
  data: text("data").notNull(),
  webhookStatus: varchar("webhook_status", { length: 20 }).default("pending"),
  webhookSentAt: timestamp("webhook_sent_at"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const formSubmissionsRelations = relations(formSubmissions, ({ one }) => ({
  form: one(forms, {
    fields: [formSubmissions.formId],
    references: [forms.id],
  }),
}));

export const insertFormSubmissionSchema = createInsertSchema(formSubmissions).omit({ id: true, createdAt: true });
export type InsertFormSubmission = z.infer<typeof insertFormSubmissionSchema>;
export type FormSubmission = typeof formSubmissions.$inferSelect;

// Client Onboarding Submissions table
export const clientSubmissions = pgTable("client_submissions", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  name: text("name").notNull(),
  companyWebsite: text("company_website"),
  phone: text("phone").notNull(),
  email: text("email").notNull(),
  centralAddress: text("central_address").notNull(),
  radius: integer("radius").notNull(),
  services: text("services").notNull(),
  additionalNotes: text("additional_notes"),
  signatureText: text("signature_text").notNull(),
  signatureDate: text("signature_date"),
  signatureImage: text("signature_image"),
  smsConsent: boolean("sms_consent").notNull().default(false),
  status: varchar("status", { length: 20 }).notNull().default("pending"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

// App Settings for configurable values
export const appSettings = pgTable("app_settings", {
  key: varchar("key", { length: 100 }).primaryKey(),
  value: text("value"),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

export const insertClientSubmissionSchema = createInsertSchema(clientSubmissions).omit({ id: true, createdAt: true });
export type InsertClientSubmission = z.infer<typeof insertClientSubmissionSchema>;
export type ClientSubmission = typeof clientSubmissions.$inferSelect;

// External Lead Integrations - for Facebook/TikTok leads via Zapier
export const externalIntegrations = pgTable("external_integrations", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  name: text("name").notNull(),
  platform: varchar("platform", { length: 20 }).notNull(), // "Facebook" or "TikTok"
  clientId: varchar("client_id").notNull().references(() => clients.id, { onDelete: "cascade" }),
  webhookToken: varchar("webhook_token").notNull().unique(),
  leadPrice: decimal("lead_price", { precision: 10, scale: 2 }).notNull().default("50"),
  isMarketRate: boolean("is_market_rate").notNull().default(false),
  isActive: boolean("is_active").notNull().default(true),
  leadsReceived: integer("leads_received").notNull().default(0),
  fieldMapping: text("field_mapping"), // JSON string: maps internal fields to incoming webhook paths
  testPayload: text("test_payload"), // JSON string: captured test webhook payload
  lastTestAt: timestamp("last_test_at"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

export const externalIntegrationsRelations = relations(externalIntegrations, ({ one }) => ({
  client: one(clients, {
    fields: [externalIntegrations.clientId],
    references: [clients.id],
  }),
}));

export const insertExternalIntegrationSchema = createInsertSchema(externalIntegrations).omit({ id: true, createdAt: true, updatedAt: true, leadsReceived: true });
export type InsertExternalIntegration = z.infer<typeof insertExternalIntegrationSchema>;
export type ExternalIntegration = typeof externalIntegrations.$inferSelect;

// Demo Requests table - for "Book a Demo" form submissions
export const demoRequests = pgTable("demo_requests", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  fullName: text("full_name").notNull(),
  businessName: text("business_name").notNull(),
  phone: text("phone").notNull(),
  email: text("email").notNull(),
  serviceType: text("service_type").notNull(),
  website: text("website"),
  notes: text("notes"),
  userAgent: text("user_agent"),
  status: varchar("status", { length: 20 }).notNull().default("new"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const insertDemoRequestSchema = createInsertSchema(demoRequests).omit({ id: true, createdAt: true });
export type InsertDemoRequest = z.infer<typeof insertDemoRequestSchema>;
export type DemoRequest = typeof demoRequests.$inferSelect;

// ============================================
// GAMIFY MODULE - Isolated Sales Leaderboard System
// ============================================

// Gamify Leaderboards
export const gamifyLeaderboards = pgTable("gamify_leaderboards", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  name: text("name").notNull(),
  slug: varchar("slug").notNull().unique(),
  isActive: boolean("is_active").notNull().default(true),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

export const gamifyLeaderboardsRelations = relations(gamifyLeaderboards, ({ many }) => ({
  salespeople: many(gamifySalespeople),
  sales: many(gamifySales),
}));

export const insertGamifyLeaderboardSchema = createInsertSchema(gamifyLeaderboards).omit({ id: true, createdAt: true, updatedAt: true });
export type InsertGamifyLeaderboard = z.infer<typeof insertGamifyLeaderboardSchema>;
export type GamifyLeaderboard = typeof gamifyLeaderboards.$inferSelect;

// Gamify Salespeople
export const gamifySalespeople = pgTable("gamify_salespeople", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  leaderboardId: varchar("leaderboard_id").notNull().references(() => gamifyLeaderboards.id, { onDelete: "cascade" }),
  displayName: text("display_name").notNull(),
  isActive: boolean("is_active").notNull().default(true),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

export const gamifySalespeopleRelations = relations(gamifySalespeople, ({ one, many }) => ({
  leaderboard: one(gamifyLeaderboards, {
    fields: [gamifySalespeople.leaderboardId],
    references: [gamifyLeaderboards.id],
  }),
  sales: many(gamifySales),
}));

export const insertGamifySalespersonSchema = createInsertSchema(gamifySalespeople).omit({ id: true, createdAt: true, updatedAt: true });
export type InsertGamifySalesperson = z.infer<typeof insertGamifySalespersonSchema>;
export type GamifySalesperson = typeof gamifySalespeople.$inferSelect;

// Gamify Sales
export const gamifySales = pgTable("gamify_sales", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  leaderboardId: varchar("leaderboard_id").notNull().references(() => gamifyLeaderboards.id, { onDelete: "cascade" }),
  salespersonId: varchar("salesperson_id").notNull().references(() => gamifySalespeople.id, { onDelete: "cascade" }),
  prospectName: text("prospect_name").notNull(),
  dealValueCents: integer("deal_value_cents").notNull(),
  monthKey: varchar("month_key", { length: 7 }).notNull(),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

export const gamifySalesRelations = relations(gamifySales, ({ one }) => ({
  leaderboard: one(gamifyLeaderboards, {
    fields: [gamifySales.leaderboardId],
    references: [gamifyLeaderboards.id],
  }),
  salesperson: one(gamifySalespeople, {
    fields: [gamifySales.salespersonId],
    references: [gamifySalespeople.id],
  }),
}));

export const insertGamifySaleSchema = createInsertSchema(gamifySales).omit({ id: true, createdAt: true, updatedAt: true });
export type InsertGamifySale = z.infer<typeof insertGamifySaleSchema>;
export type GamifySale = typeof gamifySales.$inferSelect;

// ============================================
// PROPOSALS MODULE (Isolated)
// ============================================

// Proposals table
export const proposals = pgTable("proposals", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  name: text("name").notNull(),
  slug: varchar("slug").notNull().unique(),
  pdfStorageKey: text("pdf_storage_key").notNull(),
  pdfFilename: text("pdf_filename").notNull(),
  pdfSha256: varchar("pdf_sha256", { length: 64 }).notNull(),
  redirectUrl: text("redirect_url").notNull(),
  internalNotes: text("internal_notes"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  deletedAt: timestamp("deleted_at"),
});

export const proposalsRelations = relations(proposals, ({ many }) => ({
  submissions: many(proposalSubmissions),
}));

export const insertProposalSchema = createInsertSchema(proposals).omit({ id: true, createdAt: true, deletedAt: true });
export type InsertProposal = z.infer<typeof insertProposalSchema>;
export type Proposal = typeof proposals.$inferSelect;

// Proposal Submissions table
export const proposalSubmissions = pgTable("proposal_submissions", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  proposalId: varchar("proposal_id").notNull().references(() => proposals.id, { onDelete: "cascade" }),
  signerName: text("signer_name").notNull(),
  signerDate: varchar("signer_date", { length: 10 }).notNull(),
  signedAt: timestamp("signed_at").notNull().defaultNow(),
  signatureImageStorageKey: text("signature_image_storage_key").notNull(),
  signaturePointsJson: text("signature_points_json"),
  ipAddress: varchar("ip_address", { length: 45 }),
  userAgent: text("user_agent"),
  referrer: text("referrer"),
  acceptLanguage: text("accept_language"),
  signedPdfStorageKey: text("signed_pdf_storage_key"),
  pdfSha256AtSigning: varchar("pdf_sha256_at_signing", { length: 64 }).notNull(),
  redirectUrlAtSigning: text("redirect_url_at_signing").notNull(),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const proposalSubmissionsRelations = relations(proposalSubmissions, ({ one }) => ({
  proposal: one(proposals, {
    fields: [proposalSubmissions.proposalId],
    references: [proposals.id],
  }),
}));

export const insertProposalSubmissionSchema = createInsertSchema(proposalSubmissions).omit({ id: true, signedAt: true, createdAt: true });
export type InsertProposalSubmission = z.infer<typeof insertProposalSubmissionSchema>;
export type ProposalSubmission = typeof proposalSubmissions.$inferSelect;

// ============================================
// INTERNAL LANDING PAGES MODULE (Isolated)
// ============================================

// Internal Landing Pages table
export const internalLandingPages = pgTable("internal_landing_pages", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  name: text("name").notNull(),
  slug: varchar("slug").notNull().unique(),
  status: varchar("status", { length: 20 }).notNull().default("draft"), // draft | live
  heroVideoType: varchar("hero_video_type", { length: 20 }).notNull().default("url"), // upload | url
  heroVideoUrl: text("hero_video_url"),
  heroVideoFilePath: text("hero_video_file_path"),
  heroPosterUrl: text("hero_poster_url"),
  copyJson: text("copy_json").notNull().default(JSON.stringify({
    page1Headline: "See If You Qualify",
    page2Headline: "You Qualify! We'd love to help you get leads!",
    disqualifyMessage: "Not a fit just yet — but keep us in mind as you grow!",
    successMessage: "Submitted! Our team will be in touch with you via text shortly!",
    mainHeadline: "LOCK IN $95 Leads BEFORE",
    mainSubheadline: "Wed | Jan 21",
    ctaText: "EXPIRES SOON | SEE IF YOU QUALIFY"
  })),
  configJson: text("config_json").notNull().default(JSON.stringify({
    revenueOptions: [
      { value: "1-15k", label: "$1K - $15K/mo", qualifies: false },
      { value: "15-50k", label: "$15K - $50K/mo", qualifies: true },
      { value: "50-100k", label: "$50K - $100K/mo", qualifies: true },
      { value: "100k+", label: "$100K+/mo", qualifies: true }
    ],
    nicheChips: ["Hardscaping", "Turf", "Pavers/Patios", "Landscape Lighting", "Sod", "Irrigation"]
  })),
  metaPixelId: text("meta_pixel_id"),
  trackingPixelUrl: text("tracking_pixel_url"),
  webhookEnabled: boolean("webhook_enabled").notNull().default(false),
  webhookUrl: text("webhook_url"),
  webhookSecret: text("webhook_secret"),
  webhookHeaders: text("webhook_headers"), // JSON array [{key, value}]
  visits: integer("visits").notNull().default(0),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

export const internalLandingPagesRelations = relations(internalLandingPages, ({ many }) => ({
  submissions: many(internalLandingSubmissions),
  webhookAttempts: many(landingPageWebhookAttempts),
}));

export const insertInternalLandingPageSchema = createInsertSchema(internalLandingPages).omit({ id: true, createdAt: true, updatedAt: true, visits: true });
export type InsertInternalLandingPage = z.infer<typeof insertInternalLandingPageSchema>;
export type InternalLandingPage = typeof internalLandingPages.$inferSelect;

// Internal Landing Submissions table
export const internalLandingSubmissions = pgTable("internal_landing_submissions", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  landingPageId: varchar("landing_page_id").notNull().references(() => internalLandingPages.id, { onDelete: "cascade" }),
  monthKey: varchar("month_key", { length: 7 }).notNull(), // YYYY-MM
  revenueRange: text("revenue_range").notNull(),
  nicheText: text("niche_text").notNull(),
  qualified: boolean("qualified").notNull(),
  name: text("name"),
  phone: text("phone"),
  ipAddress: varchar("ip_address", { length: 45 }),
  userAgent: text("user_agent"),
  referrer: text("referrer"),
  acceptLanguage: text("accept_language"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const internalLandingSubmissionsRelations = relations(internalLandingSubmissions, ({ one }) => ({
  landingPage: one(internalLandingPages, {
    fields: [internalLandingSubmissions.landingPageId],
    references: [internalLandingPages.id],
  }),
}));

export const insertInternalLandingSubmissionSchema = createInsertSchema(internalLandingSubmissions).omit({ id: true, createdAt: true });
export type InsertInternalLandingSubmission = z.infer<typeof insertInternalLandingSubmissionSchema>;
export type InternalLandingSubmission = typeof internalLandingSubmissions.$inferSelect;

// Landing Page Webhook Attempts table
export const landingPageWebhookAttempts = pgTable("landing_page_webhook_attempts", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  landingPageId: varchar("landing_page_id").notNull().references(() => internalLandingPages.id, { onDelete: "cascade" }),
  submissionId: varchar("submission_id").references(() => internalLandingSubmissions.id, { onDelete: "set null" }),
  targetUrl: text("target_url").notNull(),
  success: boolean("success").notNull(),
  statusCode: integer("status_code"),
  responseSnippet: text("response_snippet"),
  errorMessage: text("error_message"),
  isTest: boolean("is_test").notNull().default(false),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const landingPageWebhookAttemptsRelations = relations(landingPageWebhookAttempts, ({ one }) => ({
  landingPage: one(internalLandingPages, {
    fields: [landingPageWebhookAttempts.landingPageId],
    references: [internalLandingPages.id],
  }),
  submission: one(internalLandingSubmissions, {
    fields: [landingPageWebhookAttempts.submissionId],
    references: [internalLandingSubmissions.id],
  }),
}));

export const insertLandingPageWebhookAttemptSchema = createInsertSchema(landingPageWebhookAttempts).omit({ id: true, createdAt: true });
export type InsertLandingPageWebhookAttempt = z.infer<typeof insertLandingPageWebhookAttemptSchema>;
export type LandingPageWebhookAttempt = typeof landingPageWebhookAttempts.$inferSelect;
