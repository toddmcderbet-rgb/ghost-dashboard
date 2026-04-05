import { sql } from "drizzle-orm";
import { pgTable, text, varchar, integer, decimal, timestamp, boolean, uniqueIndex } from "drizzle-orm/pg-core";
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
  leadBudgetCents: integer("lead_budget_cents").notNull().default(0),
  showLeadBudget: boolean("show_lead_budget").notNull().default(true),
  lastCreativeLaunchDate: varchar("last_creative_launch_date", { length: 10 }),
  creativeCadenceUpdatedAt: timestamp("creative_cadence_updated_at"),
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
  ipAddress: text("ip_address"),
  userAgent: text("user_agent"),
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
  timezone: text("timezone"),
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

// ============================================
// INTERNAL LEADS PIPELINE MODULE (Isolated)
// ============================================

// Pipeline stages enum
export const INTERNAL_LEAD_STAGES = {
  OPT_IN: "OPT_IN",
  FOLLOW_UP_1: "FOLLOW_UP_1",
  FOLLOW_UP_2: "FOLLOW_UP_2",
  FOLLOW_UP_3: "FOLLOW_UP_3",
  FOLLOW_UP_4: "FOLLOW_UP_4",
  FOLLOW_UP_5: "FOLLOW_UP_5",
  FINAL_FOLLOW_UP: "FINAL_FOLLOW_UP",
  COLD_LEAD: "COLD_LEAD",
  MANUAL_FOLLOW_UP: "MANUAL_FOLLOW_UP",
  PRIORITY_LEAD: "PRIORITY_LEAD",
  CLOSED: "CLOSED",
  MEETING_SCHEDULED: "MEETING_SCHEDULED",
  MEETING_CONFIRMATION_SENT: "MEETING_CONFIRMATION_SENT",
  MEETING_DAY_REMINDER_SENT: "MEETING_DAY_REMINDER_SENT",
  MEETING_1HR_REMINDER_SENT: "MEETING_1HR_REMINDER_SENT",
  MEETING_5MIN_REMINDER_SENT: "MEETING_5MIN_REMINDER_SENT",
  MEETING_COMPLETED: "MEETING_COMPLETED",
} as const;

export type InternalLeadStage = typeof INTERNAL_LEAD_STAGES[keyof typeof INTERNAL_LEAD_STAGES];

// Sequence stages (automation ON with timers)
export const SEQUENCE_STAGES: InternalLeadStage[] = [
  "OPT_IN", "FOLLOW_UP_1", "FOLLOW_UP_2", "FOLLOW_UP_3", 
  "FOLLOW_UP_4", "FOLLOW_UP_5", "FINAL_FOLLOW_UP", "COLD_LEAD"
];

// Pause/control stages (automation OFF, timers paused)
export const PAUSE_STAGES: InternalLeadStage[] = [
  "MANUAL_FOLLOW_UP", "PRIORITY_LEAD", "CLOSED"
];

// Meeting automation stages (independent group)
export const MEETING_STAGES: InternalLeadStage[] = [
  "MEETING_SCHEDULED", "MEETING_CONFIRMATION_SENT", "MEETING_DAY_REMINDER_SENT",
  "MEETING_1HR_REMINDER_SENT", "MEETING_5MIN_REMINDER_SENT", "MEETING_COMPLETED"
];

// Stage timer durations in milliseconds (from the moment a lead enters that stage)
export const STAGE_DURATIONS: Record<string, number> = {
  OPT_IN: 0, // send immediately
  FOLLOW_UP_1: 30 * 1000, // 30 seconds
  FOLLOW_UP_2: 25 * 60 * 60 * 1000, // 25 hours
  FOLLOW_UP_3: 47 * 60 * 60 * 1000, // 47 hours
  FOLLOW_UP_4: 23 * 60 * 60 * 1000, // 23 hours
  FOLLOW_UP_5: 24 * 60 * 60 * 1000, // 24 hours
  FINAL_FOLLOW_UP: 30 * 24 * 60 * 60 * 1000, // 30 days
  COLD_LEAD: -1, // no automation
};

// Stage transition mapping (after a stage fires/sends successfully)
export const STAGE_TRANSITIONS: Record<string, string | null> = {
  OPT_IN: "FOLLOW_UP_1",
  FOLLOW_UP_1: "FOLLOW_UP_2",
  FOLLOW_UP_2: "FOLLOW_UP_3",
  FOLLOW_UP_3: "FOLLOW_UP_4",
  FOLLOW_UP_4: "FOLLOW_UP_5",
  FOLLOW_UP_5: "FINAL_FOLLOW_UP",
  FINAL_FOLLOW_UP: "COLD_LEAD",
  COLD_LEAD: null,
};

// Internal Leads table (Pipeline cards)
export const internalLeads = pgTable("internal_leads", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  fullName: text("full_name").notNull(),
  firstName: text("first_name"),
  lastName: text("last_name"),
  phone: text("phone").notNull(),
  revenueRange: text("revenue_range"),
  serviceType: text("service_type"),
  timezone: text("timezone"),
  sourcePage: text("source_page"),
  submissionId: varchar("submission_id").references(() => internalLandingSubmissions.id, { onDelete: "set null" }),
  stage: varchar("stage", { length: 30 }).notNull().default("OPT_IN"),
  timerStatus: varchar("timer_status", { length: 20 }).notNull().default("running"), // running | paused
  stageEnteredAt: timestamp("stage_entered_at").notNull().defaultNow(),
  nextFireAt: timestamp("next_fire_at"),
  lastSentAt: timestamp("last_sent_at"),
  lastSentStage: varchar("last_sent_stage", { length: 30 }),
  isSending: boolean("is_sending").notNull().default(false), // Lock flag to prevent double-send
  meetingScheduledAtET: timestamp("meeting_scheduled_at_et"),
  meetingLink: text("meeting_link"),
  meetingSetAt: timestamp("meeting_set_at"),
  meetingAutomationStatus: varchar("meeting_automation_status", { length: 30 }),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

export const internalLeadsRelations = relations(internalLeads, ({ one, many }) => ({
  submission: one(internalLandingSubmissions, {
    fields: [internalLeads.submissionId],
    references: [internalLandingSubmissions.id],
  }),
  messageLogs: many(internalLeadMessageLog),
}));

export const insertInternalLeadSchema = createInsertSchema(internalLeads).omit({ id: true, createdAt: true, updatedAt: true });
export type InsertInternalLead = z.infer<typeof insertInternalLeadSchema>;
export type InternalLead = typeof internalLeads.$inferSelect;

// Internal Lead Message Log table
export const internalLeadMessageLog = pgTable("internal_lead_message_log", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  leadId: varchar("lead_id").notNull().references(() => internalLeads.id, { onDelete: "cascade" }),
  stage: varchar("stage", { length: 30 }).notNull(),
  messageBody: text("message_body").notNull(),
  phone: text("phone").notNull(),
  status: varchar("status", { length: 20 }).notNull().default("pending"), // pending | sent | failed
  webhookStatusCode: integer("webhook_status_code"),
  webhookResponse: text("webhook_response"),
  errorMessage: text("error_message"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const internalLeadMessageLogRelations = relations(internalLeadMessageLog, ({ one }) => ({
  lead: one(internalLeads, {
    fields: [internalLeadMessageLog.leadId],
    references: [internalLeads.id],
  }),
}));

export const insertInternalLeadMessageLogSchema = createInsertSchema(internalLeadMessageLog).omit({ id: true, createdAt: true });
export type InsertInternalLeadMessageLog = z.infer<typeof insertInternalLeadMessageLogSchema>;
export type InternalLeadMessageLog = typeof internalLeadMessageLog.$inferSelect;

// Internal SMS Templates table
export const internalSmsTemplates = pgTable("internal_sms_templates", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  stage: varchar("stage", { length: 30 }).notNull().unique(),
  template: text("template").notNull().default(""),
  isActive: boolean("is_active").notNull().default(true),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

export const insertInternalSmsTemplateSchema = createInsertSchema(internalSmsTemplates).omit({ id: true, createdAt: true, updatedAt: true });
export type InsertInternalSmsTemplate = z.infer<typeof insertInternalSmsTemplateSchema>;
export type InternalSmsTemplate = typeof internalSmsTemplates.$inferSelect;

// Internal Pipeline Settings table (global settings)
export const internalPipelineSettings = pgTable("internal_pipeline_settings", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  key: varchar("key", { length: 100 }).notNull().unique(),
  value: text("value").notNull(),
  description: text("description"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

export const insertInternalPipelineSettingSchema = createInsertSchema(internalPipelineSettings).omit({ id: true, createdAt: true, updatedAt: true });
export type InsertInternalPipelineSetting = z.infer<typeof insertInternalPipelineSettingSchema>;
export type InternalPipelineSetting = typeof internalPipelineSettings.$inferSelect;

// ============================================
// GHOST SCRAPER MODULE
// ============================================

// Scraper Bots - Bot identities with proxy pairing
export const scraperBots = pgTable("scraper_bots", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  name: text("name").notNull(),
  platform: varchar("platform", { length: 30 }).notNull(), // nextdoor, reddit
  username: text("username").notNull(),
  password: text("password").notNull(), // encrypted in production
  proxyString: text("proxy_string").notNull(), // http://user:pass@host:port
  status: varchar("status", { length: 20 }).notNull().default("active"), // active, paused, error
  errorMessage: text("error_message"),
  cookies: text("cookies"), // JSON for session persistence
  lastActiveAt: timestamp("last_active_at"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

export const scraperBotsRelations = relations(scraperBots, ({ many }) => ({
  sources: many(scraperSources),
  leads: many(scraperLeads),
  messageLogs: many(scraperMessageLogs),
}));

export const insertScraperBotSchema = createInsertSchema(scraperBots).omit({ id: true, createdAt: true, updatedAt: true });
export type InsertScraperBot = z.infer<typeof insertScraperBotSchema>;
export type ScraperBot = typeof scraperBots.$inferSelect;

// Scraper Sources - Monitored URLs
export const scraperSources = pgTable("scraper_sources", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  botId: varchar("bot_id").references(() => scraperBots.id, { onDelete: "set null" }),
  platform: varchar("platform", { length: 30 }).notNull(), // nextdoor, reddit
  sourceType: varchar("source_type", { length: 30 }).notNull(), // feed, group, subreddit
  name: text("name").notNull(),
  url: text("url").notNull(),
  keywords: text("keywords").array(), // trigger keywords
  isActive: boolean("is_active").notNull().default(true),
  lastScrapedAt: timestamp("last_scraped_at"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

export const scraperSourcesRelations = relations(scraperSources, ({ one, many }) => ({
  bot: one(scraperBots, {
    fields: [scraperSources.botId],
    references: [scraperBots.id],
  }),
  leads: many(scraperLeads),
}));

export const insertScraperSourceSchema = createInsertSchema(scraperSources).omit({ id: true, createdAt: true, updatedAt: true });
export type InsertScraperSource = z.infer<typeof insertScraperSourceSchema>;
export type ScraperSource = typeof scraperSources.$inferSelect;

// Scraper Leads - Captured leads from scraping
export const scraperLeads = pgTable("scraper_leads", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  sourceId: varchar("source_id").references(() => scraperSources.id, { onDelete: "set null" }),
  botId: varchar("bot_id").references(() => scraperBots.id, { onDelete: "set null" }),
  platform: varchar("platform", { length: 30 }), // nextdoor, reddit
  externalId: text("external_id"), // post ID from source platform for deduplication
  postUrl: text("post_url").notNull(),
  postContent: text("post_content").notNull(),
  authorName: text("author_name"),
  authorProfileUrl: text("author_profile_url"),
  detectedKeywords: text("detected_keywords").array(),
  detectedLocation: text("detected_location"), // detected city/zip from post
  intentScore: integer("intent_score").notNull().default(0), // 0-100
  status: varchar("status", { length: 20 }).notNull().default("new"), // new, replied, ignored, converted
  campaignId: varchar("campaign_id").references(() => scraperCampaigns.id, { onDelete: "set null" }),
  capturedAt: timestamp("captured_at").notNull().defaultNow(),
  repliedAt: timestamp("replied_at"),
});

export const scraperLeadsRelations = relations(scraperLeads, ({ one, many }) => ({
  source: one(scraperSources, {
    fields: [scraperLeads.sourceId],
    references: [scraperSources.id],
  }),
  bot: one(scraperBots, {
    fields: [scraperLeads.botId],
    references: [scraperBots.id],
  }),
  campaign: one(scraperCampaigns, {
    fields: [scraperLeads.campaignId],
    references: [scraperCampaigns.id],
  }),
  messageLogs: many(scraperMessageLogs),
}));

export const insertScraperLeadSchema = createInsertSchema(scraperLeads).omit({ id: true, capturedAt: true });
export type InsertScraperLead = z.infer<typeof insertScraperLeadSchema>;
export type ScraperLead = typeof scraperLeads.$inferSelect;

// Scraper Campaigns - Message flow definitions
export const scraperCampaigns = pgTable("scraper_campaigns", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  name: text("name").notNull(),
  tone: varchar("tone", { length: 30 }).notNull().default("helpful_neighbor"), // helpful_neighbor, professional, casual
  triggerKeywords: text("trigger_keywords").array(),
  isActive: boolean("is_active").notNull().default(true),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

export const scraperCampaignsRelations = relations(scraperCampaigns, ({ many }) => ({
  steps: many(scraperCampaignSteps),
  leads: many(scraperLeads),
}));

export const insertScraperCampaignSchema = createInsertSchema(scraperCampaigns).omit({ id: true, createdAt: true, updatedAt: true });
export type InsertScraperCampaign = z.infer<typeof insertScraperCampaignSchema>;
export type ScraperCampaign = typeof scraperCampaigns.$inferSelect;

// Scraper Campaign Steps - Individual steps in a flow
export const scraperCampaignSteps = pgTable("scraper_campaign_steps", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  campaignId: varchar("campaign_id").notNull().references(() => scraperCampaigns.id, { onDelete: "cascade" }),
  stepOrder: integer("step_order").notNull(),
  actionType: varchar("action_type", { length: 20 }).notNull(), // reply, wait, followup
  messageTemplate: text("message_template"),
  delayMinutes: integer("delay_minutes").notNull().default(0),
  jitterPercent: integer("jitter_percent").notNull().default(15), // ±15% randomization
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const scraperCampaignStepsRelations = relations(scraperCampaignSteps, ({ one }) => ({
  campaign: one(scraperCampaigns, {
    fields: [scraperCampaignSteps.campaignId],
    references: [scraperCampaigns.id],
  }),
}));

export const insertScraperCampaignStepSchema = createInsertSchema(scraperCampaignSteps).omit({ id: true, createdAt: true });
export type InsertScraperCampaignStep = z.infer<typeof insertScraperCampaignStepSchema>;
export type ScraperCampaignStep = typeof scraperCampaignSteps.$inferSelect;

// Scraper Message Logs - Audit trail of sent messages
export const scraperMessageLogs = pgTable("scraper_message_logs", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  leadId: varchar("lead_id").references(() => scraperLeads.id, { onDelete: "cascade" }),
  campaignId: varchar("campaign_id").references(() => scraperCampaigns.id, { onDelete: "set null" }),
  stepId: varchar("step_id").references(() => scraperCampaignSteps.id, { onDelete: "set null" }),
  botId: varchar("bot_id").references(() => scraperBots.id, { onDelete: "set null" }),
  messageSent: text("message_sent").notNull(),
  status: varchar("status", { length: 20 }).notNull().default("sent"), // sent, failed, pending
  errorMessage: text("error_message"),
  sentAt: timestamp("sent_at").notNull().defaultNow(),
});

export const scraperMessageLogsRelations = relations(scraperMessageLogs, ({ one }) => ({
  lead: one(scraperLeads, {
    fields: [scraperMessageLogs.leadId],
    references: [scraperLeads.id],
  }),
  campaign: one(scraperCampaigns, {
    fields: [scraperMessageLogs.campaignId],
    references: [scraperCampaigns.id],
  }),
  step: one(scraperCampaignSteps, {
    fields: [scraperMessageLogs.stepId],
    references: [scraperCampaignSteps.id],
  }),
  bot: one(scraperBots, {
    fields: [scraperMessageLogs.botId],
    references: [scraperBots.id],
  }),
}));

export const insertScraperMessageLogSchema = createInsertSchema(scraperMessageLogs).omit({ id: true, sentAt: true });
export type InsertScraperMessageLog = z.infer<typeof insertScraperMessageLogSchema>;
export type ScraperMessageLog = typeof scraperMessageLogs.$inferSelect;

// Account Factory Jobs - Track automated account creation
export const accountFactoryJobs = pgTable("account_factory_jobs", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  status: varchar("status", { length: 30 }).notNull().default("pending"), // pending, in_progress, verifying, completed, failed
  currentStep: varchar("current_step", { length: 50 }).default("waiting"), // waiting, step1_email, step2_name, step3_address, step4_phone, done
  proxyString: text("proxy_string").notNull(),
  baseEmail: text("base_email").notNull(),
  generatedEmail: text("generated_email").notNull(),
  firstName: text("first_name").notNull(),
  lastName: text("last_name").notNull(),
  password: text("password").notNull(),
  address: text("address").notNull().default(""), // Street address for Nextdoor signup
  city: text("city").notNull().default(""), // City for Nextdoor
  state: text("state").notNull().default(""), // State for Nextdoor
  zipCode: text("zip_code").notNull().default(""), // ZIP for Nextdoor
  phoneNumber: text("phone_number"), // rented from TextVerified
  verificationId: text("verification_id"), // TextVerified verification ID
  smsCode: text("sms_code"), // received SMS code
  cookies: text("cookies"), // exported session cookies (JSON)
  botId: varchar("bot_id").references(() => scraperBots.id, { onDelete: "set null" }), // created bot record
  errorMessage: text("error_message"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
  completedAt: timestamp("completed_at"),
});

export const accountFactoryJobsRelations = relations(accountFactoryJobs, ({ one }) => ({
  bot: one(scraperBots, {
    fields: [accountFactoryJobs.botId],
    references: [scraperBots.id],
  }),
}));

export const insertAccountFactoryJobSchema = createInsertSchema(accountFactoryJobs).omit({ id: true, createdAt: true, updatedAt: true, completedAt: true });
export type InsertAccountFactoryJob = z.infer<typeof insertAccountFactoryJobSchema>;
export type AccountFactoryJob = typeof accountFactoryJobs.$inferSelect;

// Monthly Ad Spend - per-client per-month tracking
export const monthlyAdSpend = pgTable("monthly_ad_spend", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  clientId: varchar("client_id").notNull().references(() => clients.id, { onDelete: "cascade" }),
  month: varchar("month", { length: 7 }).notNull(), // "YYYY-MM" format
  amount: decimal("amount", { precision: 10, scale: 2 }).notNull().default("0"),
});

export const insertMonthlyAdSpendSchema = createInsertSchema(monthlyAdSpend).omit({ id: true });
export type InsertMonthlyAdSpend = z.infer<typeof insertMonthlyAdSpendSchema>;
export type MonthlyAdSpend = typeof monthlyAdSpend.$inferSelect;

// Monthly Financials - per-month VA Payroll and Software Stack costs
export const monthlyFinancials = pgTable("monthly_financials", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  month: varchar("month", { length: 7 }).notNull().unique(), // "YYYY-MM" format
  vaPayroll: decimal("va_payroll", { precision: 10, scale: 2 }).notNull().default("0"),
  softwareStack: decimal("software_stack", { precision: 10, scale: 2 }).notNull().default("0"),
});

export const insertMonthlyFinancialsSchema = createInsertSchema(monthlyFinancials).omit({ id: true });
export type InsertMonthlyFinancials = z.infer<typeof insertMonthlyFinancialsSchema>;
export type MonthlyFinancials = typeof monthlyFinancials.$inferSelect;

// ============================================
// GHOST SCRAPER V2 — Facebook Group Monitor
// ============================================

// Locations — top-level market/city groupings
export const fbLocations = pgTable("fb_locations", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  name: text("name").notNull(),
  city: text("city").notNull(),
  state: varchar("state", { length: 50 }).notNull(),
  notes: text("notes").notNull().default(""),
  isActive: boolean("is_active").notNull().default(true),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});
export const insertFbLocationSchema = createInsertSchema(fbLocations).omit({ id: true, createdAt: true });
export type InsertFbLocation = z.infer<typeof insertFbLocationSchema>;
export type FbLocation = typeof fbLocations.$inferSelect;

// Clients — companies serving a location
export const fbClients = pgTable("fb_clients", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  locationId: varchar("location_id").notNull().references(() => fbLocations.id, { onDelete: "cascade" }),
  name: text("name").notNull(),
  status: varchar("status", { length: 20 }).notNull().default("active"),
  phoneNumber: text("phone_number").notNull().default(""),
  qualificationDescription: text("qualification_description").notNull().default(""),
  excludedServices: text("excluded_services").notNull().default(""),
  includeKeywords: text("include_keywords").notNull().default(""),
  excludeKeywords: text("exclude_keywords").notNull().default(""),
  tierNotes: text("tier_notes").notNull().default(""),
  notes: text("notes").notNull().default(""),
  comment1: text("comment_1").notNull().default(""),
  comment2: text("comment_2").notNull().default(""),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});
export const insertFbClientSchema = createInsertSchema(fbClients).omit({ id: true, createdAt: true, updatedAt: true });
export type InsertFbClient = z.infer<typeof insertFbClientSchema>;
export type FbClient = typeof fbClients.$inferSelect;

// Client Services — service tags per client
export const fbClientServices = pgTable("fb_client_services", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  clientId: varchar("client_id").notNull().references(() => fbClients.id, { onDelete: "cascade" }),
  service: text("service").notNull(),
});
export const insertFbClientServiceSchema = createInsertSchema(fbClientServices).omit({ id: true });
export type InsertFbClientService = z.infer<typeof insertFbClientServiceSchema>;
export type FbClientService = typeof fbClientServices.$inferSelect;

// Facebook Accounts / Operator Account Slots — accounts used for scraping/commenting per location
export const fbAccounts = pgTable("fb_accounts", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  locationId: varchar("location_id").notNull().references(() => fbLocations.id, { onDelete: "cascade" }),
  displayName: text("display_name").notNull(),
  username: text("username").notNull(),
  status: varchar("status", { length: 20 }).notNull().default("active"), // active, paused
  notes: text("notes").notNull().default(""),
  externalReferenceId: varchar("external_reference_id", { length: 255 }),
  lastLinkedAt: timestamp("last_linked_at"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});
export const insertFbAccountSchema = createInsertSchema(fbAccounts).omit({ id: true, createdAt: true });
export type InsertFbAccount = z.infer<typeof insertFbAccountSchema>;
export type FbAccount = typeof fbAccounts.$inferSelect;

// Facebook Groups — monitored groups per location
export const fbGroups = pgTable("fb_groups", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  locationId: varchar("location_id").notNull().references(() => fbLocations.id, { onDelete: "cascade" }),
  name: text("name").notNull(),
  groupUrl: text("group_url").notNull(),
  category: varchar("category", { length: 30 }).notNull().default("other"), // contractor, homeowner, community, niche, other
  status: varchar("status", { length: 20 }).notNull().default("active"), // active, paused
  notes: text("notes").notNull().default(""),
  leadsFound: integer("leads_found").notNull().default(0),
  lastScannedAt: timestamp("last_scanned_at"),
  lastSuccessAt: timestamp("last_success_at"),
  lastErrorAt: timestamp("last_error_at"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});
export const insertFbGroupSchema = createInsertSchema(fbGroups).omit({ id: true, createdAt: true });
export type InsertFbGroup = z.infer<typeof insertFbGroupSchema>;
export type FbGroup = typeof fbGroups.$inferSelect;

// Facebook Leads / Opportunities — qualified posts found by the bot
export const fbLeads = pgTable("fb_leads", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  locationId: varchar("location_id").notNull().references(() => fbLocations.id, { onDelete: "cascade" }),
  groupId: varchar("group_id").references(() => fbGroups.id, { onDelete: "set null" }),
  clientId: varchar("client_id").references(() => fbClients.id, { onDelete: "set null" }),
  accountId: varchar("account_id").references(() => fbAccounts.id, { onDelete: "set null" }),
  serviceDetected: text("service_detected"),
  postContent: text("post_content").notNull(),
  postAuthor: text("post_author"),
  postUrl: text("post_url").notNull().unique(),
  postTimestamp: timestamp("post_timestamp"),
  llmSummary: text("llm_summary"),
  qualificationScore: integer("qualification_score"),
  qualificationReasonSummary: text("qualification_reason_summary"),
  status: varchar("status", { length: 30 }).notNull().default("new"), // new, qualified, reviewed, action_pending, action_completed, not_a_fit, error, closed
  actionState: varchar("action_state", { length: 20 }).notNull().default("none"), // none, queued, attempted, completed, failed
  commentStatus: varchar("comment_status", { length: 20 }).notNull().default("pending"), // pending, commented, failed
  comment1Text: text("comment_1_text"),
  comment1Timestamp: timestamp("comment_1_timestamp"),
  comment2Text: text("comment_2_text"),
  comment2Timestamp: timestamp("comment_2_timestamp"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});
export const insertFbLeadSchema = createInsertSchema(fbLeads).omit({ id: true, createdAt: true });
export type InsertFbLead = z.infer<typeof insertFbLeadSchema>;
export type FbLead = typeof fbLeads.$inferSelect;

// Facebook Comment Log — every comment the bot has posted
export const fbCommentLogs = pgTable("fb_comment_logs", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  leadId: varchar("lead_id").references(() => fbLeads.id, { onDelete: "cascade" }),
  locationId: varchar("location_id").references(() => fbLocations.id, { onDelete: "set null" }),
  groupName: text("group_name"),
  postAuthor: text("post_author"),
  clientId: varchar("client_id").references(() => fbClients.id, { onDelete: "set null" }),
  accountId: varchar("account_id").references(() => fbAccounts.id, { onDelete: "set null" }),
  commentNumber: integer("comment_number").notNull(), // 1 or 2
  commentText: text("comment_text").notNull(),
  postUrl: text("post_url"),
  postedAt: timestamp("posted_at").notNull().defaultNow(),
});
export const insertFbCommentLogSchema = createInsertSchema(fbCommentLogs).omit({ id: true, postedAt: true });
export type InsertFbCommentLog = z.infer<typeof insertFbCommentLogSchema>;
export type FbCommentLog = typeof fbCommentLogs.$inferSelect;

// Opportunity Actions — action attempt logs per opportunity
export const fbOpportunityActions = pgTable("fb_opportunity_actions", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  opportunityId: varchar("opportunity_id").notNull().references(() => fbLeads.id, { onDelete: "cascade" }),
  actionType: varchar("action_type", { length: 50 }).notNull(), // comment1, comment2, dm, manual
  outcome: varchar("outcome", { length: 30 }), // success, failed, skipped
  notes: text("notes"),
  errorMessage: text("error_message"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});
export const insertFbOpportunityActionSchema = createInsertSchema(fbOpportunityActions).omit({ id: true, createdAt: true });
export type InsertFbOpportunityAction = z.infer<typeof insertFbOpportunityActionSchema>;
export type FbOpportunityAction = typeof fbOpportunityActions.$inferSelect;

// System Errors — Ghost Scraper error tracking
export const fbSystemErrors = pgTable("fb_system_errors", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  marketId: varchar("market_id").references(() => fbLocations.id, { onDelete: "set null" }),
  clientId: varchar("client_id").references(() => fbClients.id, { onDelete: "set null" }),
  groupId: varchar("group_id").references(() => fbGroups.id, { onDelete: "set null" }),
  source: varchar("source", { length: 100 }).notNull(),
  severity: varchar("severity", { length: 20 }).notNull().default("error"), // info, warning, error, critical
  errorType: varchar("error_type", { length: 100 }),
  message: text("message").notNull(),
  retryable: boolean("retryable").notNull().default(false),
  resolved: boolean("resolved").notNull().default(false),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});
export const insertFbSystemErrorSchema = createInsertSchema(fbSystemErrors).omit({ id: true, createdAt: true, updatedAt: true });
export type InsertFbSystemError = z.infer<typeof insertFbSystemErrorSchema>;
export type FbSystemError = typeof fbSystemErrors.$inferSelect;

// Scout Jobs — Group Scout workflow triggered from the dashboard
export const fbScoutJobs = pgTable("fb_scout_jobs", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  marketId: varchar("market_id").notNull().references(() => fbLocations.id, { onDelete: "cascade" }),
  clientId: varchar("client_id").references(() => fbClients.id, { onDelete: "set null" }),
  accountId: varchar("account_id").references(() => fbAccounts.id, { onDelete: "set null" }),
  status: varchar("status", { length: 20 }).notNull().default("running"), // running, complete, error
  groupUrls: text("group_urls").array().notNull(),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  completedAt: timestamp("completed_at"),
});
export const insertFbScoutJobSchema = createInsertSchema(fbScoutJobs).omit({ id: true, createdAt: true });
export type InsertFbScoutJob = z.infer<typeof insertFbScoutJobSchema>;
export type FbScoutJob = typeof fbScoutJobs.$inferSelect;

// Scout Results — per-group decisions pushed back by the VPS agent
export const fbScoutResults = pgTable("fb_scout_results", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  jobId: varchar("job_id").notNull().references(() => fbScoutJobs.id, { onDelete: "cascade" }),
  groupUrl: text("group_url").notNull(),
  decision: varchar("decision", { length: 10 }), // approve, skip
  reason: text("reason"),
  samplePosts: text("sample_posts").array(),
  createdAt: timestamp("created_at").notNull().defaultNow(),
}, (t) => [uniqueIndex("fb_scout_results_job_url_idx").on(t.jobId, t.groupUrl)]);
export const insertFbScoutResultSchema = createInsertSchema(fbScoutResults).omit({ id: true, createdAt: true });
export type InsertFbScoutResult = z.infer<typeof insertFbScoutResultSchema>;
export type FbScoutResult = typeof fbScoutResults.$inferSelect;
