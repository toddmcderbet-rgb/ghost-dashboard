// Reference: blueprint:javascript_database integration for database implementation
import { 
  clients, 
  leads, 
  leadMetadata, 
  forms,
  formElements,
  formSubmissions,
  clientSubmissions,
  externalIntegrations,
  appSettings,
  demoRequests,
  gamifyLeaderboards,
  gamifySalespeople,
  gamifySales,
  proposals,
  proposalSubmissions,
  internalLandingPages,
  internalLandingSubmissions,
  landingPageWebhookAttempts,
  internalLeads,
  internalLeadMessageLog,
  internalSmsTemplates,
  internalPipelineSettings,
  scraperBots,
  scraperSources,
  scraperLeads,
  scraperCampaigns,
  scraperCampaignSteps,
  scraperMessageLogs,
  accountFactoryJobs,
  type Client, 
  type Lead, 
  type LeadMetadata, 
  type Form,
  type FormElement,
  type FormSubmission,
  type ClientSubmission,
  type ExternalIntegration,
  type DemoRequest,
  type GamifyLeaderboard,
  type GamifySalesperson,
  type GamifySale,
  type Proposal,
  type ProposalSubmission,
  type InternalLandingPage,
  type InternalLandingSubmission,
  type LandingPageWebhookAttempt,
  type InternalLead,
  type InternalLeadMessageLog,
  type InternalSmsTemplate,
  type InternalPipelineSetting,
  type ScraperBot,
  type ScraperSource,
  type ScraperLead,
  type ScraperCampaign,
  type ScraperCampaignStep,
  type ScraperMessageLog,
  type AccountFactoryJob,
  type InsertClient, 
  type InsertLead, 
  type InsertLeadMetadata, 
  type InsertForm,
  type InsertFormElement,
  type InsertFormSubmission,
  type InsertClientSubmission,
  type InsertExternalIntegration,
  type InsertDemoRequest,
  type InsertGamifyLeaderboard,
  type InsertGamifySalesperson,
  type InsertGamifySale,
  type InsertProposal,
  type InsertProposalSubmission,
  type InsertInternalLandingPage,
  type InsertInternalLandingSubmission,
  type InsertLandingPageWebhookAttempt,
  type InsertInternalLead,
  type InsertInternalLeadMessageLog,
  type InsertInternalSmsTemplate,
  type InsertInternalPipelineSetting,
  type InsertScraperBot,
  type InsertScraperSource,
  type InsertScraperLead,
  type InsertScraperCampaign,
  type InsertScraperCampaignStep,
  type InsertScraperMessageLog,
  type InsertAccountFactoryJob,
  monthlyAdSpend,
  monthlyFinancials,
  type MonthlyAdSpend,
  type MonthlyFinancials,
  fbLocations,
  fbClients,
  fbClientServices,
  fbAccounts,
  fbGroups,
  fbLeads,
  fbCommentLogs,
  fbOpportunityActions,
  fbSystemErrors,
  fbScoutJobs,
  fbScoutResults,
  type FbLocation,
  type FbClient,
  type FbClientService,
  type FbAccount,
  type FbGroup,
  type FbLead,
  type FbCommentLog,
  type FbOpportunityAction,
  type FbSystemError,
  type FbScoutJob,
  type FbScoutResult,
  type InsertFbLocation,
  type InsertFbClient,
  type InsertFbClientService,
  type InsertFbAccount,
  type InsertFbGroup,
  type InsertFbLead,
  type InsertFbCommentLog,
  type InsertFbOpportunityAction,
  type InsertFbSystemError,
  type InsertFbScoutJob,
  type InsertFbScoutResult,
} from "@shared/schema";
import { db } from "./db";
import { eq, and, desc, sql, asc } from "drizzle-orm";

export interface IStorage {
  // Client operations
  getAllClients(): Promise<Client[]>;
  getClientById(id: string): Promise<Client | undefined>;
  getClientByToken(token: string): Promise<Client | undefined>;
  createClient(client: InsertClient): Promise<Client>;
  updateClientStatus(id: string, status: string): Promise<void>;
  updateClientAdSpend(id: string, adSpend: string): Promise<void>;
  updateClientBalance(id: string, balance: string): Promise<void>;
  updateClientLeadBudget(id: string, deltaCents: number): Promise<void>;
  setClientLeadBudget(id: string, cents: number): Promise<void>;
  updateClient(id: string, data: Partial<{ showLeadBudget: boolean; lastCreativeLaunchDate: string | null; creativeCadenceUpdatedAt: Date }>): Promise<void>;

  // Lead operations
  getAllLeads(): Promise<Lead[]>;
  getLeadById(id: string): Promise<Lead | undefined>;
  getLeadsByClientId(clientId: string): Promise<Lead[]>;
  createLead(lead: InsertLead): Promise<Lead>;
  updateLeadStatus(id: string, status: string): Promise<void>;
  updateLead(id: string, data: { name?: string; phone?: string; zip?: string; service?: string; status?: string }): Promise<Lead>;
  deleteLead(id: string): Promise<void>;
  assignLeadToClient(leadId: string, clientId: string | null): Promise<void>;

  // Lead metadata operations
  getLeadMetadata(leadId: string, clientId: string): Promise<LeadMetadata | undefined>;
  getLeadMetadataByClientId(clientId: string): Promise<LeadMetadata[]>;
  upsertLeadMetadata(metadata: InsertLeadMetadata): Promise<LeadMetadata>;

  // Form operations
  getAllForms(): Promise<Form[]>;
  getFormById(id: string): Promise<Form | undefined>;
  getFormBySlug(slug: string): Promise<Form | undefined>;
  createForm(form: InsertForm): Promise<Form>;
  updateForm(id: string, form: Partial<InsertForm>): Promise<Form>;
  deleteForm(id: string): Promise<void>;

  // Form element operations
  getFormElements(formId: string): Promise<FormElement[]>;
  createFormElement(element: InsertFormElement): Promise<FormElement>;
  updateFormElement(id: string, element: Partial<InsertFormElement>): Promise<FormElement>;
  deleteFormElement(id: string): Promise<void>;
  reorderFormElements(formId: string, elementIds: string[]): Promise<void>;

  // Form submission operations
  createFormSubmission(submission: InsertFormSubmission): Promise<FormSubmission>;
  updateFormSubmissionWebhookStatus(id: string, status: string): Promise<void>;
  incrementFormVisits(formId: string): Promise<void>;
  incrementFormSubmissions(formId: string): Promise<void>;

  // Client submission operations
  getAllClientSubmissions(): Promise<ClientSubmission[]>;
  getClientSubmissionById(id: string): Promise<ClientSubmission | undefined>;
  createClientSubmission(submission: InsertClientSubmission): Promise<ClientSubmission>;
  updateClientSubmissionStatus(id: string, status: string): Promise<void>;
  approveClientSubmission(id: string): Promise<Client>;

  // External integration operations
  getAllExternalIntegrations(): Promise<ExternalIntegration[]>;
  getExternalIntegrationById(id: string): Promise<ExternalIntegration | undefined>;
  getExternalIntegrationByToken(token: string): Promise<ExternalIntegration | undefined>;
  createExternalIntegration(integration: InsertExternalIntegration): Promise<ExternalIntegration>;
  updateExternalIntegration(id: string, data: Partial<InsertExternalIntegration>): Promise<ExternalIntegration>;
  deleteExternalIntegration(id: string): Promise<void>;
  incrementIntegrationLeads(id: string): Promise<void>;
  saveTestPayload(id: string, payload: object): Promise<ExternalIntegration>;
  saveFieldMapping(id: string, mapping: object): Promise<ExternalIntegration>;

  // App settings operations
  getAppSetting(key: string): Promise<string | null>;
  setAppSetting(key: string, value: string): Promise<void>;

  // Demo request operations
  getAllDemoRequests(): Promise<DemoRequest[]>;
  searchDemoRequests(query: string, page: number, pageSize: number): Promise<{ requests: DemoRequest[]; total: number }>;
  createDemoRequest(request: InsertDemoRequest): Promise<DemoRequest>;
  deleteDemoRequest(id: string): Promise<void>;

  // Gamify operations
  getAllGamifyLeaderboards(): Promise<GamifyLeaderboard[]>;
  getGamifyLeaderboardById(id: string): Promise<GamifyLeaderboard | undefined>;
  getGamifyLeaderboardBySlug(slug: string): Promise<GamifyLeaderboard | undefined>;
  createGamifyLeaderboard(leaderboard: InsertGamifyLeaderboard): Promise<GamifyLeaderboard>;
  deleteGamifyLeaderboard(id: string): Promise<void>;
  getSalespeopleByLeaderboard(leaderboardId: string): Promise<GamifySalesperson[]>;
  createSalesperson(salesperson: InsertGamifySalesperson): Promise<GamifySalesperson>;
  deleteSalesperson(id: string): Promise<void>;
  getSalesByLeaderboardAndMonth(leaderboardId: string, monthKey: string): Promise<GamifySale[]>;
  getAvailableMonths(leaderboardId: string): Promise<string[]>;
  createSale(sale: InsertGamifySale): Promise<GamifySale>;
  updateSale(id: string, updates: { prospectName?: string; dealValueCents?: number; salespersonId?: string }): Promise<GamifySale>;
  deleteSale(id: string): Promise<void>;

  // Proposal operations
  getAllProposals(): Promise<Proposal[]>;
  getProposalById(id: string): Promise<Proposal | undefined>;
  getProposalBySlug(slug: string): Promise<Proposal | undefined>;
  createProposal(proposal: InsertProposal): Promise<Proposal>;
  softDeleteProposal(id: string): Promise<void>;
  getProposalSubmissions(proposalId: string): Promise<ProposalSubmission[]>;
  getProposalSubmissionById(id: string): Promise<ProposalSubmission | undefined>;
  createProposalSubmission(submission: InsertProposalSubmission): Promise<ProposalSubmission>;
  updateProposalSubmissionSignedPdf(id: string, signedPdfStorageKey: string): Promise<void>;

  // Landing page webhook attempt operations
  createWebhookAttempt(attempt: InsertLandingPageWebhookAttempt): Promise<LandingPageWebhookAttempt>;
  getWebhookAttempts(landingPageId: string, limit?: number): Promise<LandingPageWebhookAttempt[]>;

  // Internal Leads Pipeline operations
  getAllInternalLeads(): Promise<InternalLead[]>;
  getInternalLeadsByStage(stage: string): Promise<InternalLead[]>;
  getInternalLeadById(id: string): Promise<InternalLead | undefined>;
  getInternalLeadByPhone(phone: string): Promise<InternalLead | undefined>;
  createInternalLead(lead: InsertInternalLead): Promise<InternalLead>;
  updateInternalLead(id: string, updates: Partial<InsertInternalLead>): Promise<InternalLead>;
  updateInternalLeadStage(id: string, stage: string): Promise<InternalLead>;
  deleteInternalLead(id: string): Promise<void>;
  getLeadsReadyToFire(): Promise<InternalLead[]>;
  setLeadSending(id: string, isSending: boolean): Promise<void>;

  // Internal Lead Message Log operations
  getMessageLogsByLeadId(leadId: string): Promise<InternalLeadMessageLog[]>;
  createMessageLog(log: InsertInternalLeadMessageLog): Promise<InternalLeadMessageLog>;
  updateMessageLogStatus(id: string, status: string, webhookStatusCode?: number, webhookResponse?: string, errorMessage?: string): Promise<void>;

  // Internal SMS Template operations
  getAllSmsTemplates(): Promise<InternalSmsTemplate[]>;
  getSmsTemplateByStage(stage: string): Promise<InternalSmsTemplate | undefined>;
  updateSmsTemplate(stage: string, template: string, isActive?: boolean): Promise<InternalSmsTemplate>;

  // Internal Pipeline Settings operations
  getAllPipelineSettings(): Promise<InternalPipelineSetting[]>;
  getPipelineSetting(key: string): Promise<string | null>;
  setPipelineSetting(key: string, value: string, description?: string): Promise<void>;

  // Ghost Scraper - Bot operations
  getAllScraperBots(): Promise<ScraperBot[]>;
  getScraperBotById(id: string): Promise<ScraperBot | undefined>;
  createScraperBot(bot: InsertScraperBot): Promise<ScraperBot>;
  updateScraperBot(id: string, updates: Partial<InsertScraperBot>): Promise<ScraperBot>;
  deleteScraperBot(id: string): Promise<void>;
  updateScraperBotStatus(id: string, status: string, errorMessage?: string): Promise<void>;

  // Ghost Scraper - Source operations
  getAllScraperSources(): Promise<ScraperSource[]>;
  getScraperSourceById(id: string): Promise<ScraperSource | undefined>;
  getScraperSourcesByBotId(botId: string): Promise<ScraperSource[]>;
  createScraperSource(source: InsertScraperSource): Promise<ScraperSource>;
  updateScraperSource(id: string, updates: Partial<InsertScraperSource>): Promise<ScraperSource>;
  deleteScraperSource(id: string): Promise<void>;
  updateSourceLastScraped(id: string): Promise<void>;

  // Ghost Scraper - Lead operations
  getAllScraperLeads(): Promise<ScraperLead[]>;
  getScraperLeadById(id: string): Promise<ScraperLead | undefined>;
  getScraperLeadByExternalId(externalId: string): Promise<ScraperLead | undefined>;
  getScraperLeadsBySourceId(sourceId: string): Promise<ScraperLead[]>;
  createScraperLead(lead: InsertScraperLead): Promise<ScraperLead>;
  updateScraperLeadStatus(id: string, status: string): Promise<void>;
  deleteScraperLead(id: string): Promise<void>;

  // Ghost Scraper - Campaign operations
  getAllScraperCampaigns(): Promise<ScraperCampaign[]>;
  getScraperCampaignById(id: string): Promise<ScraperCampaign | undefined>;
  createScraperCampaign(campaign: InsertScraperCampaign): Promise<ScraperCampaign>;
  updateScraperCampaign(id: string, updates: Partial<InsertScraperCampaign>): Promise<ScraperCampaign>;
  deleteScraperCampaign(id: string): Promise<void>;

  // Ghost Scraper - Campaign Step operations
  getScraperCampaignSteps(campaignId: string): Promise<ScraperCampaignStep[]>;
  createScraperCampaignStep(step: InsertScraperCampaignStep): Promise<ScraperCampaignStep>;
  updateScraperCampaignStep(id: string, updates: Partial<InsertScraperCampaignStep>): Promise<ScraperCampaignStep>;
  deleteScraperCampaignStep(id: string): Promise<void>;

  // Ghost Scraper - Message Log operations
  getScraperMessageLogs(leadId?: string): Promise<ScraperMessageLog[]>;
  createScraperMessageLog(log: InsertScraperMessageLog): Promise<ScraperMessageLog>;

  // Account Factory operations
  getAllAccountFactoryJobs(): Promise<AccountFactoryJob[]>;
  getAccountFactoryJobById(id: string): Promise<AccountFactoryJob | undefined>;
  createAccountFactoryJob(job: InsertAccountFactoryJob): Promise<AccountFactoryJob>;
  updateAccountFactoryJob(id: string, updates: Partial<InsertAccountFactoryJob>): Promise<AccountFactoryJob>;
  deleteAccountFactoryJob(id: string): Promise<void>;

  // Ghost Scraper V2 — Facebook Group Monitor
  getAllFbLocations(): Promise<FbLocation[]>;
  getFbLocationById(id: string): Promise<FbLocation | undefined>;
  createFbLocation(loc: InsertFbLocation): Promise<FbLocation>;
  updateFbLocation(id: string, updates: Partial<InsertFbLocation>): Promise<FbLocation>;
  deleteFbLocation(id: string): Promise<void>;

  getFbClientsByLocation(locationId: string): Promise<(FbClient & { services: FbClientService[] })[]>;
  getFbClientById(id: string): Promise<FbClient | undefined>;
  createFbClient(client: InsertFbClient): Promise<FbClient>;
  updateFbClient(id: string, updates: Partial<InsertFbClient>): Promise<FbClient>;
  deleteFbClient(id: string): Promise<void>;
  setFbClientServices(clientId: string, services: string[]): Promise<void>;

  getFbAccountsByLocation(locationId: string): Promise<FbAccount[]>;
  createFbAccount(account: InsertFbAccount): Promise<FbAccount>;
  updateFbAccount(id: string, updates: Partial<InsertFbAccount>): Promise<FbAccount>;
  deleteFbAccount(id: string): Promise<void>;

  getFbGroupsByLocation(locationId: string): Promise<FbGroup[]>;
  createFbGroup(group: InsertFbGroup): Promise<FbGroup>;
  bulkCreateFbGroups(groups: InsertFbGroup[]): Promise<FbGroup[]>;
  updateFbGroup(id: string, updates: Partial<InsertFbGroup>): Promise<FbGroup>;
  deleteFbGroup(id: string): Promise<void>;

  getAllFbLeads(filters?: { locationId?: string; clientId?: string; groupId?: string; commentStatus?: string; status?: string; actionState?: string }): Promise<FbLead[]>;
  getFbLeadByPostUrl(postUrl: string): Promise<FbLead | undefined>;
  createFbLead(lead: InsertFbLead): Promise<FbLead>;
  updateFbLead(id: string, updates: Partial<InsertFbLead>): Promise<FbLead>;

  getAllFbCommentLogs(locationId?: string): Promise<FbCommentLog[]>;
  createFbCommentLog(log: InsertFbCommentLog): Promise<FbCommentLog>;

  createScoutJob(job: InsertFbScoutJob): Promise<FbScoutJob>;
  upsertScoutJobById(id: string, data: { marketId: string; clientId?: string | null; accountId?: string | null; groupUrls: string[] }): Promise<void>;
  getScoutJob(id: string): Promise<{ job: FbScoutJob; results: FbScoutResult[] } | undefined>;
  updateScoutJob(id: string, updates: Partial<Pick<FbScoutJob, "status" | "completedAt">>): Promise<FbScoutJob>;
  addScoutResult(result: InsertFbScoutResult): Promise<FbScoutResult>;
}

export class DatabaseStorage implements IStorage {
  // Client operations
  async getAllClients(): Promise<Client[]> {
    return await db.select().from(clients);
  }

  async getClientById(id: string): Promise<Client | undefined> {
    const [client] = await db.select().from(clients).where(eq(clients.id, id));
    return client || undefined;
  }

  async getClientByToken(token: string): Promise<Client | undefined> {
    const [client] = await db.select().from(clients).where(eq(clients.token, token));
    return client || undefined;
  }

  async createClient(insertClient: InsertClient): Promise<Client> {
    const [client] = await db.insert(clients).values(insertClient).returning();
    return client;
  }

  async updateClient(id: string, data: Partial<{ showLeadBudget: boolean; lastCreativeLaunchDate: string | null; creativeCadenceUpdatedAt: Date }>): Promise<void> {
    await db.update(clients).set(data).where(eq(clients.id, id));
  }

  async updateClientStatus(id: string, status: string): Promise<void> {
    await db.update(clients).set({ status }).where(eq(clients.id, id));
  }

  async updateClientAdSpend(id: string, adSpend: string): Promise<void> {
    await db.update(clients).set({ adSpend }).where(eq(clients.id, id));
  }

  async updateClientBalance(id: string, balance: string): Promise<void> {
    await db.update(clients).set({ balance }).where(eq(clients.id, id));
  }

  async updateClientLeadBudget(id: string, deltaCents: number): Promise<void> {
    await db.update(clients)
      .set({ leadBudgetCents: sql`${clients.leadBudgetCents} + ${deltaCents}` })
      .where(eq(clients.id, id));
  }

  async setClientLeadBudget(id: string, cents: number): Promise<void> {
    await db.update(clients).set({ leadBudgetCents: cents }).where(eq(clients.id, id));
  }

  // Lead operations
  async getAllLeads(): Promise<Lead[]> {
    return await db.select().from(leads).orderBy(desc(leads.date));
  }

  async getLeadById(id: string): Promise<Lead | undefined> {
    const [lead] = await db.select().from(leads).where(eq(leads.id, id));
    return lead || undefined;
  }

  async getLeadsByClientId(clientId: string): Promise<Lead[]> {
    return await db.select().from(leads).where(eq(leads.clientId, clientId)).orderBy(desc(leads.date));
  }

  async createLead(insertLead: InsertLead): Promise<Lead> {
    const [lead] = await db.insert(leads).values(insertLead).returning();
    return lead;
  }

  async updateLeadStatus(id: string, status: string): Promise<void> {
    await db.update(leads).set({ status }).where(eq(leads.id, id));
  }

  async updateLead(id: string, data: { name?: string; phone?: string; zip?: string; service?: string; status?: string; finalLeadPrice?: string; marketRateStatus?: string; price?: string }): Promise<Lead> {
    const [updated] = await db.update(leads).set(data).where(eq(leads.id, id)).returning();
    return updated;
  }

  async deleteLead(id: string): Promise<void> {
    await db.delete(leads).where(eq(leads.id, id));
  }

  async assignLeadToClient(leadId: string, clientId: string | null): Promise<void> {
    await db.update(leads).set({ clientId, status: clientId ? "assigned" : "unassigned" }).where(eq(leads.id, leadId));
  }

  // Lead metadata operations
  async getLeadMetadata(leadId: string, clientId: string): Promise<LeadMetadata | undefined> {
    const [metadata] = await db
      .select()
      .from(leadMetadata)
      .where(and(eq(leadMetadata.leadId, leadId), eq(leadMetadata.clientId, clientId)));
    return metadata || undefined;
  }

  async getLeadMetadataByClientId(clientId: string): Promise<LeadMetadata[]> {
    return await db.select().from(leadMetadata).where(eq(leadMetadata.clientId, clientId));
  }

  async upsertLeadMetadata(metadata: InsertLeadMetadata): Promise<LeadMetadata> {
    // Check if metadata already exists
    const existing = await this.getLeadMetadata(metadata.leadId, metadata.clientId);
    
    if (existing) {
      // Update existing record
      const [updated] = await db
        .update(leadMetadata)
        .set({ 
          ...metadata, 
          updatedAt: new Date() 
        })
        .where(and(
          eq(leadMetadata.leadId, metadata.leadId), 
          eq(leadMetadata.clientId, metadata.clientId)
        ))
        .returning();
      return updated;
    } else {
      // Insert new record
      const [created] = await db.insert(leadMetadata).values(metadata).returning();
      return created;
    }
  }

  // Form operations
  async getAllForms(): Promise<Form[]> {
    return await db.select().from(forms).orderBy(desc(forms.createdAt));
  }

  async getFormById(id: string): Promise<Form | undefined> {
    const [form] = await db.select().from(forms).where(eq(forms.id, id));
    return form || undefined;
  }

  async getFormBySlug(slug: string): Promise<Form | undefined> {
    const [form] = await db.select().from(forms).where(eq(forms.slug, slug));
    return form || undefined;
  }

  async createForm(insertForm: InsertForm): Promise<Form> {
    const [form] = await db.insert(forms).values(insertForm).returning();
    return form;
  }

  async updateForm(id: string, formData: Partial<InsertForm>): Promise<Form> {
    const [form] = await db.update(forms)
      .set({ ...formData, updatedAt: new Date() })
      .where(eq(forms.id, id))
      .returning();
    return form;
  }

  async deleteForm(id: string): Promise<void> {
    await db.delete(forms).where(eq(forms.id, id));
  }

  // Form element operations
  async getFormElements(formId: string): Promise<FormElement[]> {
    return await db.select().from(formElements)
      .where(eq(formElements.formId, formId))
      .orderBy(asc(formElements.position));
  }

  async createFormElement(element: InsertFormElement): Promise<FormElement> {
    const [created] = await db.insert(formElements).values(element).returning();
    return created;
  }

  async updateFormElement(id: string, element: Partial<InsertFormElement>): Promise<FormElement> {
    const [updated] = await db.update(formElements)
      .set(element)
      .where(eq(formElements.id, id))
      .returning();
    return updated;
  }

  async deleteFormElement(id: string): Promise<void> {
    await db.delete(formElements).where(eq(formElements.id, id));
  }

  async reorderFormElements(formId: string, elementIds: string[]): Promise<void> {
    for (let i = 0; i < elementIds.length; i++) {
      await db.update(formElements)
        .set({ position: i })
        .where(and(eq(formElements.id, elementIds[i]), eq(formElements.formId, formId)));
    }
  }

  // Form submission operations
  async createFormSubmission(submission: InsertFormSubmission): Promise<FormSubmission> {
    const [created] = await db.insert(formSubmissions).values(submission).returning();
    return created;
  }

  async updateFormSubmissionWebhookStatus(id: string, status: string): Promise<void> {
    await db.update(formSubmissions)
      .set({ webhookStatus: status, webhookSentAt: new Date() })
      .where(eq(formSubmissions.id, id));
  }

  async incrementFormVisits(formId: string): Promise<void> {
    await db.update(forms)
      .set({ visits: sql`${forms.visits} + 1` })
      .where(eq(forms.id, formId));
  }

  async incrementFormSubmissions(formId: string): Promise<void> {
    await db.update(forms)
      .set({ submissions: sql`${forms.submissions} + 1` })
      .where(eq(forms.id, formId));
  }

  // Client submission operations
  async getAllClientSubmissions(): Promise<ClientSubmission[]> {
    return await db.select().from(clientSubmissions).orderBy(desc(clientSubmissions.createdAt));
  }

  async getClientSubmissionById(id: string): Promise<ClientSubmission | undefined> {
    const [submission] = await db.select().from(clientSubmissions).where(eq(clientSubmissions.id, id));
    return submission || undefined;
  }

  async createClientSubmission(submission: InsertClientSubmission): Promise<ClientSubmission> {
    const [created] = await db.insert(clientSubmissions).values(submission).returning();
    return created;
  }

  async updateClientSubmissionStatus(id: string, status: string): Promise<void> {
    await db.update(clientSubmissions).set({ status }).where(eq(clientSubmissions.id, id));
  }

  async approveClientSubmission(id: string): Promise<Client> {
    const submission = await this.getClientSubmissionById(id);
    if (!submission) {
      throw new Error("Client submission not found");
    }

    // Generate a unique token for the client dashboard
    const token = crypto.randomUUID();

    // Extract company name from the submission (use name if no website)
    const companyName = submission.companyWebsite 
      ? submission.companyWebsite.replace(/^https?:\/\//, '').replace(/^www\./, '').split('.')[0]
      : submission.name.split(' ')[0] + "'s Business";

    // Create the client record
    const [client] = await db.insert(clients).values({
      name: submission.name,
      company: companyName.charAt(0).toUpperCase() + companyName.slice(1),
      email: submission.email,
      token: token,
      status: "active",
      adSpend: "0",
      balance: "0",
    }).returning();

    // Update the submission status to approved
    await db.update(clientSubmissions)
      .set({ status: "approved" })
      .where(eq(clientSubmissions.id, id));

    return client;
  }

  // External integration operations
  async getAllExternalIntegrations(): Promise<ExternalIntegration[]> {
    return await db.select().from(externalIntegrations).orderBy(desc(externalIntegrations.createdAt));
  }

  async getExternalIntegrationById(id: string): Promise<ExternalIntegration | undefined> {
    const [integration] = await db.select().from(externalIntegrations).where(eq(externalIntegrations.id, id));
    return integration || undefined;
  }

  async getExternalIntegrationByToken(token: string): Promise<ExternalIntegration | undefined> {
    const [integration] = await db.select().from(externalIntegrations).where(eq(externalIntegrations.webhookToken, token));
    return integration || undefined;
  }

  async createExternalIntegration(integration: InsertExternalIntegration): Promise<ExternalIntegration> {
    const [created] = await db.insert(externalIntegrations).values(integration).returning();
    return created;
  }

  async updateExternalIntegration(id: string, data: Partial<InsertExternalIntegration>): Promise<ExternalIntegration> {
    const [updated] = await db.update(externalIntegrations)
      .set({ ...data, updatedAt: new Date() })
      .where(eq(externalIntegrations.id, id))
      .returning();
    return updated;
  }

  async deleteExternalIntegration(id: string): Promise<void> {
    await db.delete(externalIntegrations).where(eq(externalIntegrations.id, id));
  }

  async incrementIntegrationLeads(id: string): Promise<void> {
    await db.update(externalIntegrations)
      .set({ leadsReceived: sql`${externalIntegrations.leadsReceived} + 1` })
      .where(eq(externalIntegrations.id, id));
  }

  async saveTestPayload(id: string, payload: object): Promise<ExternalIntegration> {
    const [updated] = await db.update(externalIntegrations)
      .set({ 
        testPayload: JSON.stringify(payload),
        lastTestAt: new Date(),
        updatedAt: new Date()
      })
      .where(eq(externalIntegrations.id, id))
      .returning();
    return updated;
  }

  async saveFieldMapping(id: string, mapping: object): Promise<ExternalIntegration> {
    const [updated] = await db.update(externalIntegrations)
      .set({ 
        fieldMapping: JSON.stringify(mapping),
        updatedAt: new Date()
      })
      .where(eq(externalIntegrations.id, id))
      .returning();
    return updated;
  }

  // App settings operations
  async getAppSetting(key: string): Promise<string | null> {
    try {
      const [setting] = await db.select().from(appSettings).where(eq(appSettings.key, key));
      return setting?.value || null;
    } catch (error: any) {
      // If table doesn't exist, try to create it
      if (error?.message?.includes("does not exist") || error?.message?.includes("relation")) {
        await this.ensureAppSettingsTable();
        const [setting] = await db.select().from(appSettings).where(eq(appSettings.key, key));
        return setting?.value || null;
      }
      throw error;
    }
  }

  async setAppSetting(key: string, value: string): Promise<void> {
    try {
      await db.insert(appSettings)
        .values({ key, value, updatedAt: new Date() })
        .onConflictDoUpdate({
          target: appSettings.key,
          set: { value, updatedAt: new Date() }
        });
    } catch (error: any) {
      // If table doesn't exist, try to create it and retry
      if (error?.message?.includes("does not exist") || error?.message?.includes("relation")) {
        await this.ensureAppSettingsTable();
        await db.insert(appSettings)
          .values({ key, value, updatedAt: new Date() })
          .onConflictDoUpdate({
            target: appSettings.key,
            set: { value, updatedAt: new Date() }
          });
      } else {
        throw error;
      }
    }
  }

  private async ensureAppSettingsTable(): Promise<void> {
    try {
      await db.execute(sql`
        CREATE TABLE IF NOT EXISTS app_settings (
          key VARCHAR(100) PRIMARY KEY,
          value TEXT,
          updated_at TIMESTAMP NOT NULL DEFAULT NOW()
        )
      `);
    } catch (error) {
      console.error("[Storage] Failed to create app_settings table:", error);
    }
  }

  // Demo request operations
  async getAllDemoRequests(): Promise<DemoRequest[]> {
    return await db.select().from(demoRequests).orderBy(desc(demoRequests.createdAt));
  }

  async searchDemoRequests(query: string, page: number, pageSize: number): Promise<{ requests: DemoRequest[]; total: number }> {
    const offset = (page - 1) * pageSize;
    
    if (query && query.trim()) {
      const searchTerm = `%${query.trim().toLowerCase()}%`;
      const [results, countResult] = await Promise.all([
        db.select().from(demoRequests)
          .where(sql`(
            LOWER(${demoRequests.fullName}) LIKE ${searchTerm} OR
            LOWER(${demoRequests.businessName}) LIKE ${searchTerm} OR
            LOWER(${demoRequests.email}) LIKE ${searchTerm} OR
            ${demoRequests.phone} LIKE ${searchTerm}
          )`)
          .orderBy(desc(demoRequests.createdAt))
          .limit(pageSize)
          .offset(offset),
        db.select({ count: sql<number>`count(*)` }).from(demoRequests)
          .where(sql`(
            LOWER(${demoRequests.fullName}) LIKE ${searchTerm} OR
            LOWER(${demoRequests.businessName}) LIKE ${searchTerm} OR
            LOWER(${demoRequests.email}) LIKE ${searchTerm} OR
            ${demoRequests.phone} LIKE ${searchTerm}
          )`)
      ]);
      return { requests: results, total: Number(countResult[0]?.count || 0) };
    } else {
      const [results, countResult] = await Promise.all([
        db.select().from(demoRequests)
          .orderBy(desc(demoRequests.createdAt))
          .limit(pageSize)
          .offset(offset),
        db.select({ count: sql<number>`count(*)` }).from(demoRequests)
      ]);
      return { requests: results, total: Number(countResult[0]?.count || 0) };
    }
  }

  async createDemoRequest(request: InsertDemoRequest): Promise<DemoRequest> {
    const [newRequest] = await db.insert(demoRequests).values(request).returning();
    return newRequest;
  }

  async deleteDemoRequest(id: string): Promise<void> {
    await db.delete(demoRequests).where(eq(demoRequests.id, id));
  }

  // Gamify operations
  async getAllGamifyLeaderboards(): Promise<GamifyLeaderboard[]> {
    return await db.select().from(gamifyLeaderboards).where(eq(gamifyLeaderboards.isActive, true)).orderBy(desc(gamifyLeaderboards.createdAt));
  }

  async getGamifyLeaderboardById(id: string): Promise<GamifyLeaderboard | undefined> {
    const [leaderboard] = await db.select().from(gamifyLeaderboards).where(eq(gamifyLeaderboards.id, id));
    return leaderboard || undefined;
  }

  async getGamifyLeaderboardBySlug(slug: string): Promise<GamifyLeaderboard | undefined> {
    const [leaderboard] = await db.select().from(gamifyLeaderboards).where(and(eq(gamifyLeaderboards.slug, slug), eq(gamifyLeaderboards.isActive, true)));
    return leaderboard || undefined;
  }

  async createGamifyLeaderboard(leaderboard: InsertGamifyLeaderboard): Promise<GamifyLeaderboard> {
    const [newLeaderboard] = await db.insert(gamifyLeaderboards).values(leaderboard).returning();
    return newLeaderboard;
  }

  async deleteGamifyLeaderboard(id: string): Promise<void> {
    await db.update(gamifyLeaderboards).set({ isActive: false }).where(eq(gamifyLeaderboards.id, id));
  }

  async getSalespeopleByLeaderboard(leaderboardId: string): Promise<GamifySalesperson[]> {
    return await db.select().from(gamifySalespeople).where(and(eq(gamifySalespeople.leaderboardId, leaderboardId), eq(gamifySalespeople.isActive, true))).orderBy(asc(gamifySalespeople.displayName));
  }

  async createSalesperson(salesperson: InsertGamifySalesperson): Promise<GamifySalesperson> {
    const [newSalesperson] = await db.insert(gamifySalespeople).values(salesperson).returning();
    return newSalesperson;
  }

  async deleteSalesperson(id: string): Promise<void> {
    await db.update(gamifySalespeople).set({ isActive: false }).where(eq(gamifySalespeople.id, id));
  }

  async getSalesByLeaderboardAndMonth(leaderboardId: string, monthKey: string): Promise<GamifySale[]> {
    return await db.select().from(gamifySales).where(and(eq(gamifySales.leaderboardId, leaderboardId), eq(gamifySales.monthKey, monthKey))).orderBy(desc(gamifySales.createdAt));
  }

  async getAvailableMonths(leaderboardId: string): Promise<string[]> {
    const results = await db.selectDistinct({ monthKey: gamifySales.monthKey }).from(gamifySales).where(eq(gamifySales.leaderboardId, leaderboardId)).orderBy(desc(gamifySales.monthKey));
    return results.map(r => r.monthKey);
  }

  async createSale(sale: InsertGamifySale): Promise<GamifySale> {
    const [newSale] = await db.insert(gamifySales).values(sale).returning();
    return newSale;
  }

  async updateSale(id: string, updates: { prospectName?: string; dealValueCents?: number; salespersonId?: string }): Promise<GamifySale> {
    const [updatedSale] = await db.update(gamifySales).set(updates).where(eq(gamifySales.id, id)).returning();
    return updatedSale;
  }

  async deleteSale(id: string): Promise<void> {
    await db.delete(gamifySales).where(eq(gamifySales.id, id));
  }

  // Proposal operations
  async getAllProposals(): Promise<Proposal[]> {
    return await db.select().from(proposals).where(sql`${proposals.deletedAt} IS NULL`).orderBy(desc(proposals.createdAt));
  }

  async getProposalById(id: string): Promise<Proposal | undefined> {
    const [proposal] = await db.select().from(proposals).where(eq(proposals.id, id));
    return proposal || undefined;
  }

  async getProposalBySlug(slug: string): Promise<Proposal | undefined> {
    const [proposal] = await db.select().from(proposals).where(and(eq(proposals.slug, slug), sql`${proposals.deletedAt} IS NULL`));
    return proposal || undefined;
  }

  async createProposal(proposal: InsertProposal): Promise<Proposal> {
    const [newProposal] = await db.insert(proposals).values(proposal).returning();
    return newProposal;
  }

  async softDeleteProposal(id: string): Promise<void> {
    await db.update(proposals).set({ deletedAt: new Date() }).where(eq(proposals.id, id));
  }

  async getProposalSubmissions(proposalId: string): Promise<ProposalSubmission[]> {
    return await db.select().from(proposalSubmissions).where(eq(proposalSubmissions.proposalId, proposalId)).orderBy(desc(proposalSubmissions.signedAt));
  }

  async getProposalSubmissionById(id: string): Promise<ProposalSubmission | undefined> {
    const [submission] = await db.select().from(proposalSubmissions).where(eq(proposalSubmissions.id, id));
    return submission || undefined;
  }

  async createProposalSubmission(submission: InsertProposalSubmission): Promise<ProposalSubmission> {
    const [newSubmission] = await db.insert(proposalSubmissions).values(submission).returning();
    return newSubmission;
  }

  async updateProposalSubmissionSignedPdf(id: string, signedPdfStorageKey: string): Promise<void> {
    await db.update(proposalSubmissions).set({ signedPdfStorageKey }).where(eq(proposalSubmissions.id, id));
  }

  // Internal Landing Pages operations
  async getAllInternalLandingPages(): Promise<InternalLandingPage[]> {
    return await db.select().from(internalLandingPages).orderBy(desc(internalLandingPages.createdAt));
  }

  async getInternalLandingPageById(id: string): Promise<InternalLandingPage | undefined> {
    const [page] = await db.select().from(internalLandingPages).where(eq(internalLandingPages.id, id));
    return page || undefined;
  }

  async getInternalLandingPageBySlug(slug: string): Promise<InternalLandingPage | undefined> {
    const [page] = await db.select().from(internalLandingPages).where(eq(internalLandingPages.slug, slug));
    return page || undefined;
  }

  async getLiveInternalLandingPageBySlug(slug: string): Promise<InternalLandingPage | undefined> {
    const [page] = await db.select().from(internalLandingPages).where(and(eq(internalLandingPages.slug, slug), eq(internalLandingPages.status, "live")));
    return page || undefined;
  }

  async getDefaultLiveInternalLandingPage(): Promise<InternalLandingPage | undefined> {
    const [page] = await db.select().from(internalLandingPages).where(eq(internalLandingPages.status, "live")).orderBy(desc(internalLandingPages.createdAt)).limit(1);
    return page || undefined;
  }

  async createInternalLandingPage(page: InsertInternalLandingPage): Promise<InternalLandingPage> {
    const [newPage] = await db.insert(internalLandingPages).values(page).returning();
    return newPage;
  }

  async updateInternalLandingPage(id: string, updates: Partial<InsertInternalLandingPage>): Promise<InternalLandingPage> {
    const [updatedPage] = await db.update(internalLandingPages).set({ ...updates, updatedAt: new Date() }).where(eq(internalLandingPages.id, id)).returning();
    return updatedPage;
  }

  async deleteInternalLandingPage(id: string): Promise<void> {
    await db.delete(internalLandingPages).where(eq(internalLandingPages.id, id));
  }

  async incrementInternalLandingPageVisits(id: string): Promise<void> {
    await db.update(internalLandingPages).set({ visits: sql`${internalLandingPages.visits} + 1` }).where(eq(internalLandingPages.id, id));
  }

  // Internal Landing Submissions operations
  async getInternalLandingSubmissions(landingPageId: string): Promise<InternalLandingSubmission[]> {
    return await db.select().from(internalLandingSubmissions).where(eq(internalLandingSubmissions.landingPageId, landingPageId)).orderBy(desc(internalLandingSubmissions.createdAt));
  }

  async getAllInternalLandingSubmissions(): Promise<(InternalLandingSubmission & { pageName?: string; pageSlug?: string })[]> {
    const submissions = await db.select().from(internalLandingSubmissions).orderBy(desc(internalLandingSubmissions.createdAt));
    const pages = await db.select().from(internalLandingPages);
    const pageMap = new Map(pages.map(p => [p.id, p]));
    return submissions.map(s => ({
      ...s,
      pageName: pageMap.get(s.landingPageId)?.name,
      pageSlug: pageMap.get(s.landingPageId)?.slug
    }));
  }

  async createInternalLandingSubmission(submission: InsertInternalLandingSubmission): Promise<InternalLandingSubmission> {
    const [newSubmission] = await db.insert(internalLandingSubmissions).values(submission).returning();
    return newSubmission;
  }

  async getInternalLandingSubmissionById(id: string): Promise<InternalLandingSubmission | undefined> {
    const [submission] = await db.select().from(internalLandingSubmissions).where(eq(internalLandingSubmissions.id, id));
    return submission || undefined;
  }

  // Landing page webhook attempt operations
  async createWebhookAttempt(attempt: InsertLandingPageWebhookAttempt): Promise<LandingPageWebhookAttempt> {
    const [newAttempt] = await db.insert(landingPageWebhookAttempts).values(attempt).returning();
    return newAttempt;
  }

  async getWebhookAttempts(landingPageId: string, limit: number = 10): Promise<LandingPageWebhookAttempt[]> {
    return await db.select()
      .from(landingPageWebhookAttempts)
      .where(eq(landingPageWebhookAttempts.landingPageId, landingPageId))
      .orderBy(desc(landingPageWebhookAttempts.createdAt))
      .limit(limit);
  }

  // Internal Leads Pipeline operations
  async getAllInternalLeads(): Promise<InternalLead[]> {
    return await db.select().from(internalLeads).orderBy(desc(internalLeads.createdAt));
  }

  async getInternalLeadsByStage(stage: string): Promise<InternalLead[]> {
    return await db.select().from(internalLeads).where(eq(internalLeads.stage, stage)).orderBy(desc(internalLeads.createdAt));
  }

  async getInternalLeadById(id: string): Promise<InternalLead | undefined> {
    const [lead] = await db.select().from(internalLeads).where(eq(internalLeads.id, id));
    return lead || undefined;
  }

  async getInternalLeadByPhone(phone: string): Promise<InternalLead | undefined> {
    const [lead] = await db.select().from(internalLeads).where(eq(internalLeads.phone, phone));
    return lead || undefined;
  }

  async createInternalLead(lead: InsertInternalLead): Promise<InternalLead> {
    const [newLead] = await db.insert(internalLeads).values(lead).returning();
    return newLead;
  }

  async updateInternalLead(id: string, updates: Partial<InsertInternalLead>): Promise<InternalLead> {
    const [updatedLead] = await db.update(internalLeads).set({ ...updates, updatedAt: new Date() }).where(eq(internalLeads.id, id)).returning();
    return updatedLead;
  }

  async updateInternalLeadStage(id: string, stage: string): Promise<InternalLead> {
    const now = new Date();
    const [updatedLead] = await db.update(internalLeads).set({ 
      stage, 
      stageEnteredAt: now, 
      updatedAt: now 
    }).where(eq(internalLeads.id, id)).returning();
    return updatedLead;
  }

  async deleteInternalLead(id: string): Promise<void> {
    await db.delete(internalLeads).where(eq(internalLeads.id, id));
  }

  async getLeadsReadyToFire(): Promise<InternalLead[]> {
    const now = new Date();
    return await db.select()
      .from(internalLeads)
      .where(and(
        eq(internalLeads.timerStatus, "running"),
        eq(internalLeads.isSending, false),
        sql`${internalLeads.nextFireAt} IS NOT NULL AND ${internalLeads.nextFireAt} <= ${now}`
      ))
      .orderBy(asc(internalLeads.nextFireAt));
  }

  async setLeadSending(id: string, isSending: boolean): Promise<void> {
    await db.update(internalLeads).set({ isSending }).where(eq(internalLeads.id, id));
  }

  // Internal Lead Message Log operations
  async getMessageLogsByLeadId(leadId: string): Promise<InternalLeadMessageLog[]> {
    return await db.select().from(internalLeadMessageLog).where(eq(internalLeadMessageLog.leadId, leadId)).orderBy(desc(internalLeadMessageLog.createdAt));
  }

  async createMessageLog(log: InsertInternalLeadMessageLog): Promise<InternalLeadMessageLog> {
    const [newLog] = await db.insert(internalLeadMessageLog).values(log).returning();
    return newLog;
  }

  async updateMessageLogStatus(id: string, status: string, webhookStatusCode?: number, webhookResponse?: string, errorMessage?: string): Promise<void> {
    await db.update(internalLeadMessageLog).set({ 
      status, 
      webhookStatusCode, 
      webhookResponse, 
      errorMessage 
    }).where(eq(internalLeadMessageLog.id, id));
  }

  // Internal SMS Template operations
  async getAllSmsTemplates(): Promise<InternalSmsTemplate[]> {
    return await db.select().from(internalSmsTemplates).orderBy(asc(internalSmsTemplates.stage));
  }

  async getSmsTemplateByStage(stage: string): Promise<InternalSmsTemplate | undefined> {
    const [template] = await db.select().from(internalSmsTemplates).where(eq(internalSmsTemplates.stage, stage));
    return template || undefined;
  }

  async updateSmsTemplate(stage: string, template: string, isActive?: boolean): Promise<InternalSmsTemplate> {
    const updates: { template: string; updatedAt: Date; isActive?: boolean } = { template, updatedAt: new Date() };
    if (isActive !== undefined) {
      updates.isActive = isActive;
    }
    const existing = await this.getSmsTemplateByStage(stage);
    if (existing) {
      const [updated] = await db.update(internalSmsTemplates).set(updates).where(eq(internalSmsTemplates.stage, stage)).returning();
      return updated;
    } else {
      const [created] = await db.insert(internalSmsTemplates).values({ stage, template, isActive: isActive ?? true }).returning();
      return created;
    }
  }

  // Internal Pipeline Settings operations
  async getAllPipelineSettings(): Promise<InternalPipelineSetting[]> {
    return await db.select().from(internalPipelineSettings);
  }

  async getPipelineSetting(key: string): Promise<string | null> {
    const [setting] = await db.select().from(internalPipelineSettings).where(eq(internalPipelineSettings.key, key));
    return setting?.value ?? null;
  }

  async setPipelineSetting(key: string, value: string, description?: string): Promise<void> {
    const existing = await this.getPipelineSetting(key);
    if (existing !== null) {
      await db.update(internalPipelineSettings).set({ value, updatedAt: new Date(), ...(description && { description }) }).where(eq(internalPipelineSettings.key, key));
    } else {
      await db.insert(internalPipelineSettings).values({ key, value, description });
    }
  }

  // ============================================
  // GHOST SCRAPER MODULE OPERATIONS
  // ============================================

  // Bot operations
  async getAllScraperBots(): Promise<ScraperBot[]> {
    return await db.select().from(scraperBots).orderBy(desc(scraperBots.createdAt));
  }

  async getScraperBotById(id: string): Promise<ScraperBot | undefined> {
    const [bot] = await db.select().from(scraperBots).where(eq(scraperBots.id, id));
    return bot || undefined;
  }

  async createScraperBot(bot: InsertScraperBot): Promise<ScraperBot> {
    const [created] = await db.insert(scraperBots).values(bot).returning();
    return created;
  }

  async updateScraperBot(id: string, updates: Partial<InsertScraperBot>): Promise<ScraperBot> {
    const [updated] = await db.update(scraperBots)
      .set({ ...updates, updatedAt: new Date() })
      .where(eq(scraperBots.id, id))
      .returning();
    return updated;
  }

  async deleteScraperBot(id: string): Promise<void> {
    await db.delete(scraperBots).where(eq(scraperBots.id, id));
  }

  async updateScraperBotStatus(id: string, status: string, errorMessage?: string): Promise<void> {
    await db.update(scraperBots)
      .set({ status, errorMessage: errorMessage || null, updatedAt: new Date() })
      .where(eq(scraperBots.id, id));
  }

  // Source operations
  async getAllScraperSources(): Promise<ScraperSource[]> {
    return await db.select().from(scraperSources).orderBy(desc(scraperSources.createdAt));
  }

  async getScraperSourceById(id: string): Promise<ScraperSource | undefined> {
    const [source] = await db.select().from(scraperSources).where(eq(scraperSources.id, id));
    return source || undefined;
  }

  async getScraperSourcesByBotId(botId: string): Promise<ScraperSource[]> {
    return await db.select().from(scraperSources).where(eq(scraperSources.botId, botId));
  }

  async createScraperSource(source: InsertScraperSource): Promise<ScraperSource> {
    const [created] = await db.insert(scraperSources).values(source).returning();
    return created;
  }

  async updateScraperSource(id: string, updates: Partial<InsertScraperSource>): Promise<ScraperSource> {
    const [updated] = await db.update(scraperSources)
      .set({ ...updates, updatedAt: new Date() })
      .where(eq(scraperSources.id, id))
      .returning();
    return updated;
  }

  async deleteScraperSource(id: string): Promise<void> {
    await db.delete(scraperSources).where(eq(scraperSources.id, id));
  }

  async updateSourceLastScraped(id: string): Promise<void> {
    await db.update(scraperSources)
      .set({ lastScrapedAt: new Date(), updatedAt: new Date() })
      .where(eq(scraperSources.id, id));
  }

  // Scraper Lead operations
  async getAllScraperLeads(): Promise<ScraperLead[]> {
    return await db.select().from(scraperLeads).orderBy(desc(scraperLeads.capturedAt));
  }

  async getScraperLeadById(id: string): Promise<ScraperLead | undefined> {
    const [lead] = await db.select().from(scraperLeads).where(eq(scraperLeads.id, id));
    return lead || undefined;
  }

  async getScraperLeadsBySourceId(sourceId: string): Promise<ScraperLead[]> {
    return await db.select().from(scraperLeads).where(eq(scraperLeads.sourceId, sourceId));
  }

  async getScraperLeadByExternalId(externalId: string): Promise<ScraperLead | undefined> {
    const [lead] = await db.select().from(scraperLeads).where(eq(scraperLeads.externalId, externalId)).limit(1);
    return lead;
  }

  async createScraperLead(lead: InsertScraperLead): Promise<ScraperLead> {
    const [created] = await db.insert(scraperLeads).values(lead).returning();
    return created;
  }

  async updateScraperLeadStatus(id: string, status: string): Promise<void> {
    await db.update(scraperLeads).set({ status }).where(eq(scraperLeads.id, id));
  }

  async deleteScraperLead(id: string): Promise<void> {
    await db.delete(scraperLeads).where(eq(scraperLeads.id, id));
  }

  // Campaign operations
  async getAllScraperCampaigns(): Promise<ScraperCampaign[]> {
    return await db.select().from(scraperCampaigns).orderBy(desc(scraperCampaigns.createdAt));
  }

  async getScraperCampaignById(id: string): Promise<ScraperCampaign | undefined> {
    const [campaign] = await db.select().from(scraperCampaigns).where(eq(scraperCampaigns.id, id));
    return campaign || undefined;
  }

  async createScraperCampaign(campaign: InsertScraperCampaign): Promise<ScraperCampaign> {
    const [created] = await db.insert(scraperCampaigns).values(campaign).returning();
    return created;
  }

  async updateScraperCampaign(id: string, updates: Partial<InsertScraperCampaign>): Promise<ScraperCampaign> {
    const [updated] = await db.update(scraperCampaigns)
      .set({ ...updates, updatedAt: new Date() })
      .where(eq(scraperCampaigns.id, id))
      .returning();
    return updated;
  }

  async deleteScraperCampaign(id: string): Promise<void> {
    await db.delete(scraperCampaigns).where(eq(scraperCampaigns.id, id));
  }

  // Campaign Step operations
  async getScraperCampaignSteps(campaignId: string): Promise<ScraperCampaignStep[]> {
    return await db.select().from(scraperCampaignSteps)
      .where(eq(scraperCampaignSteps.campaignId, campaignId))
      .orderBy(asc(scraperCampaignSteps.stepOrder));
  }

  async createScraperCampaignStep(step: InsertScraperCampaignStep): Promise<ScraperCampaignStep> {
    const [created] = await db.insert(scraperCampaignSteps).values(step).returning();
    return created;
  }

  async updateScraperCampaignStep(id: string, updates: Partial<InsertScraperCampaignStep>): Promise<ScraperCampaignStep> {
    const [updated] = await db.update(scraperCampaignSteps)
      .set(updates)
      .where(eq(scraperCampaignSteps.id, id))
      .returning();
    return updated;
  }

  async deleteScraperCampaignStep(id: string): Promise<void> {
    await db.delete(scraperCampaignSteps).where(eq(scraperCampaignSteps.id, id));
  }

  // Message Log operations
  async getScraperMessageLogs(leadId?: string): Promise<ScraperMessageLog[]> {
    if (leadId) {
      return await db.select().from(scraperMessageLogs)
        .where(eq(scraperMessageLogs.leadId, leadId))
        .orderBy(desc(scraperMessageLogs.sentAt));
    }
    return await db.select().from(scraperMessageLogs).orderBy(desc(scraperMessageLogs.sentAt));
  }

  async createScraperMessageLog(log: InsertScraperMessageLog): Promise<ScraperMessageLog> {
    const [created] = await db.insert(scraperMessageLogs).values(log).returning();
    return created;
  }

  // Account Factory operations
  async getAllAccountFactoryJobs(): Promise<AccountFactoryJob[]> {
    return await db.select().from(accountFactoryJobs).orderBy(desc(accountFactoryJobs.createdAt));
  }

  async getAccountFactoryJobById(id: string): Promise<AccountFactoryJob | undefined> {
    const [job] = await db.select().from(accountFactoryJobs).where(eq(accountFactoryJobs.id, id));
    return job || undefined;
  }

  async createAccountFactoryJob(job: InsertAccountFactoryJob): Promise<AccountFactoryJob> {
    const [created] = await db.insert(accountFactoryJobs).values(job).returning();
    return created;
  }

  async updateAccountFactoryJob(id: string, updates: Partial<InsertAccountFactoryJob>): Promise<AccountFactoryJob> {
    const [updated] = await db.update(accountFactoryJobs)
      .set({ ...updates, updatedAt: new Date() })
      .where(eq(accountFactoryJobs.id, id))
      .returning();
    return updated;
  }

  async deleteAccountFactoryJob(id: string): Promise<void> {
    await db.delete(accountFactoryJobs).where(eq(accountFactoryJobs.id, id));
  }

  // Monthly Ad Spend operations
  async getMonthlyAdSpend(clientId: string, month: string): Promise<MonthlyAdSpend | undefined> {
    const [record] = await db.select().from(monthlyAdSpend)
      .where(and(eq(monthlyAdSpend.clientId, clientId), eq(monthlyAdSpend.month, month)));
    return record || undefined;
  }

  async getAllMonthlyAdSpend(month: string): Promise<MonthlyAdSpend[]> {
    return await db.select().from(monthlyAdSpend).where(eq(monthlyAdSpend.month, month));
  }

  async upsertMonthlyAdSpend(clientId: string, month: string, amount: number): Promise<MonthlyAdSpend> {
    const existing = await this.getMonthlyAdSpend(clientId, month);
    if (existing) {
      const [updated] = await db.update(monthlyAdSpend)
        .set({ amount: String(amount) })
        .where(eq(monthlyAdSpend.id, existing.id))
        .returning();
      return updated;
    }
    const [created] = await db.insert(monthlyAdSpend)
      .values({ clientId, month, amount: String(amount) })
      .returning();
    return created;
  }

  // Monthly Financials (VA Payroll + Software Stack)
  async getMonthlyFinancials(month: string): Promise<MonthlyFinancials | undefined> {
    const [record] = await db.select().from(monthlyFinancials).where(eq(monthlyFinancials.month, month));
    return record || undefined;
  }

  async upsertMonthlyFinancials(month: string, data: { vaPayroll?: number; softwareStack?: number }): Promise<MonthlyFinancials> {
    const existing = await this.getMonthlyFinancials(month);
    if (existing) {
      const updateData: Record<string, string> = {};
      if (data.vaPayroll !== undefined) updateData.vaPayroll = String(data.vaPayroll);
      if (data.softwareStack !== undefined) updateData.softwareStack = String(data.softwareStack);
      const [updated] = await db.update(monthlyFinancials)
        .set(updateData)
        .where(eq(monthlyFinancials.month, month))
        .returning();
      return updated;
    }
    const [created] = await db.insert(monthlyFinancials)
      .values({
        month,
        vaPayroll: String(data.vaPayroll ?? 0),
        softwareStack: String(data.softwareStack ?? 0),
      })
      .returning();
    return created;
  }

  // Monthly overview metrics aggregation
  async getMonthlyOverviewMetrics(month: string): Promise<{
    totalLeads: number;
    totalRevenue: number;
    avgLeadCost: number;
    totalAdSpend: number;
    totalProfit: number;
    activeClients: number;
    vaPayroll: number;
    softwareStack: number;
  }> {
    const startDate = new Date(`${month}-01T00:00:00.000Z`);
    const [year, mon] = month.split("-").map(Number);
    const endDate = new Date(Date.UTC(year, mon, 1)); // first day of next month

    // Get all leads for this month
    const monthLeads = await db.select().from(leads)
      .where(and(
        sql`${leads.date} >= ${startDate}`,
        sql`${leads.date} < ${endDate}`
      ));

    // Exclude unassigned/disputed leads and leads without a client
    // Billable = any lead assigned to a client that is NOT credited
    const assignedLeads = monthLeads.filter(l => l.clientId && l.status !== "unassigned" && l.status !== "disputed");
    const billableDelivered = assignedLeads.filter(l => l.status !== "Credited");
    const totalLeads = billableDelivered.length;

    // Revenue: billable leads only (not credited), exclude pending market rate, must have a price
    const billableLeads = billableDelivered.filter(l => 
      !(l.isMarketRate && l.marketRateStatus === "pending") &&
      (l.finalLeadPrice || l.price)
    );

    const totalRevenue = billableLeads.reduce((sum, l) => 
      sum + parseFloat(l.finalLeadPrice || l.price || "0"), 0
    );

    const avgLeadCost = billableLeads.length > 0 ? totalRevenue / billableLeads.length : 0;

    // Ad spend for the month
    const adSpendRecords = await this.getAllMonthlyAdSpend(month);
    const totalAdSpend = adSpendRecords.reduce((sum, r) => sum + parseFloat(r.amount || "0"), 0);

    // Monthly financials: VA Payroll + Software Stack
    const financials = await this.getMonthlyFinancials(month);
    const vaPayroll = financials ? parseFloat(financials.vaPayroll || "0") : 0;
    const softwareStack = financials ? parseFloat(financials.softwareStack || "0") : 0;

    const totalProfit = totalRevenue - totalAdSpend - vaPayroll - softwareStack;

    // Active clients: clients with at least 1 billable delivered lead in this month
    const clientIdsWithLeads = new Set(
      billableDelivered.map(l => l.clientId)
    );
    const activeClients = clientIdsWithLeads.size;

    return { totalLeads, totalRevenue, avgLeadCost, totalAdSpend, totalProfit, activeClients, vaPayroll, softwareStack };
  }

  // ── Ghost Scraper V2 — Facebook Group Monitor ──────────────────────────────

  async getAllFbLocations(): Promise<FbLocation[]> {
    return db.select().from(fbLocations).orderBy(asc(fbLocations.name));
  }

  async getFbLocationById(id: string): Promise<FbLocation | undefined> {
    const [loc] = await db.select().from(fbLocations).where(eq(fbLocations.id, id));
    return loc;
  }

  async createFbLocation(loc: InsertFbLocation): Promise<FbLocation> {
    const [created] = await db.insert(fbLocations).values(loc).returning();
    return created;
  }

  async updateFbLocation(id: string, updates: Partial<InsertFbLocation>): Promise<FbLocation> {
    const [updated] = await db.update(fbLocations).set(updates).where(eq(fbLocations.id, id)).returning();
    return updated;
  }

  async deleteFbLocation(id: string): Promise<void> {
    await db.delete(fbLocations).where(eq(fbLocations.id, id));
  }

  async getFbClientsByLocation(locationId: string): Promise<(FbClient & { services: FbClientService[] })[]> {
    const clients = await db.select().from(fbClients).where(eq(fbClients.locationId, locationId)).orderBy(asc(fbClients.name));
    const result: (FbClient & { services: FbClientService[] })[] = [];
    for (const client of clients) {
      const services = await db.select().from(fbClientServices).where(eq(fbClientServices.clientId, client.id));
      result.push({ ...client, services });
    }
    return result;
  }

  async getFbClientById(id: string): Promise<FbClient | undefined> {
    const [client] = await db.select().from(fbClients).where(eq(fbClients.id, id));
    return client;
  }

  async createFbClient(client: InsertFbClient): Promise<FbClient> {
    const [created] = await db.insert(fbClients).values(client).returning();
    return created;
  }

  async updateFbClient(id: string, updates: Partial<InsertFbClient>): Promise<FbClient> {
    const [updated] = await db.update(fbClients).set({ ...updates, updatedAt: new Date() }).where(eq(fbClients.id, id)).returning();
    return updated;
  }

  async deleteFbClient(id: string): Promise<void> {
    await db.delete(fbClients).where(eq(fbClients.id, id));
  }

  async setFbClientServices(clientId: string, services: string[]): Promise<void> {
    await db.delete(fbClientServices).where(eq(fbClientServices.clientId, clientId));
    if (services.length > 0) {
      await db.insert(fbClientServices).values(services.map(s => ({ clientId, service: s })));
    }
  }

  async getFbAccountsByLocation(locationId: string): Promise<FbAccount[]> {
    return db.select().from(fbAccounts).where(eq(fbAccounts.locationId, locationId)).orderBy(asc(fbAccounts.displayName));
  }

  async createFbAccount(account: InsertFbAccount): Promise<FbAccount> {
    const [created] = await db.insert(fbAccounts).values(account).returning();
    return created;
  }

  async updateFbAccount(id: string, updates: Partial<InsertFbAccount>): Promise<FbAccount> {
    const [updated] = await db.update(fbAccounts).set(updates).where(eq(fbAccounts.id, id)).returning();
    return updated;
  }

  async deleteFbAccount(id: string): Promise<void> {
    await db.delete(fbAccounts).where(eq(fbAccounts.id, id));
  }

  async getFbGroupsByLocation(locationId: string): Promise<FbGroup[]> {
    return db.select().from(fbGroups).where(eq(fbGroups.locationId, locationId)).orderBy(asc(fbGroups.name));
  }

  async createFbGroup(group: InsertFbGroup): Promise<FbGroup> {
    const [created] = await db.insert(fbGroups).values(group).returning();
    return created;
  }

  async bulkCreateFbGroups(groups: InsertFbGroup[]): Promise<FbGroup[]> {
    if (groups.length === 0) return [];
    return db.insert(fbGroups).values(groups).returning();
  }

  async updateFbGroup(id: string, updates: Partial<InsertFbGroup>): Promise<FbGroup> {
    const [updated] = await db.update(fbGroups).set(updates).where(eq(fbGroups.id, id)).returning();
    return updated;
  }

  async deleteFbGroup(id: string): Promise<void> {
    await db.delete(fbGroups).where(eq(fbGroups.id, id));
  }

  async getAllFbLeads(filters?: { locationId?: string; clientId?: string; commentStatus?: string; status?: string; actionState?: string; groupId?: string }): Promise<FbLead[]> {
    let query = db.select().from(fbLeads).$dynamic();
    const conditions = [];
    if (filters?.locationId) conditions.push(eq(fbLeads.locationId, filters.locationId));
    if (filters?.clientId) conditions.push(eq(fbLeads.clientId, filters.clientId));
    if (filters?.commentStatus) conditions.push(eq(fbLeads.commentStatus, filters.commentStatus));
    if (filters?.status) conditions.push(eq(fbLeads.status, filters.status));
    if (filters?.actionState) conditions.push(eq(fbLeads.actionState, filters.actionState));
    if (filters?.groupId) conditions.push(eq(fbLeads.groupId, filters.groupId));
    if (conditions.length > 0) query = query.where(and(...conditions));
    return query.orderBy(desc(fbLeads.createdAt));
  }

  async getFbLeadByPostUrl(postUrl: string): Promise<FbLead | undefined> {
    const [lead] = await db.select().from(fbLeads).where(eq(fbLeads.postUrl, postUrl));
    return lead;
  }

  async createFbLead(lead: InsertFbLead): Promise<FbLead> {
    const [created] = await db.insert(fbLeads).values(lead).returning();
    if (lead.groupId) {
      await db.update(fbGroups).set({ leadsFound: sql`${fbGroups.leadsFound} + 1` }).where(eq(fbGroups.id, lead.groupId));
    }
    return created;
  }

  async updateFbLead(id: string, updates: Partial<InsertFbLead>): Promise<FbLead> {
    const [updated] = await db.update(fbLeads).set(updates).where(eq(fbLeads.id, id)).returning();
    return updated;
  }

  async getAllFbCommentLogs(locationId?: string): Promise<FbCommentLog[]> {
    if (locationId) {
      return db.select().from(fbCommentLogs).where(eq(fbCommentLogs.locationId, locationId)).orderBy(desc(fbCommentLogs.postedAt));
    }
    return db.select().from(fbCommentLogs).orderBy(desc(fbCommentLogs.postedAt));
  }

  async createFbCommentLog(log: InsertFbCommentLog): Promise<FbCommentLog> {
    const [created] = await db.insert(fbCommentLogs).values(log).returning();
    return created;
  }

  // ── Opportunity Actions ─────────────────────────────────────────────────────

  async getFbOpportunityActions(opportunityId: string): Promise<FbOpportunityAction[]> {
    return db.select().from(fbOpportunityActions)
      .where(eq(fbOpportunityActions.opportunityId, opportunityId))
      .orderBy(desc(fbOpportunityActions.createdAt));
  }

  async createFbOpportunityAction(action: InsertFbOpportunityAction): Promise<FbOpportunityAction> {
    const [created] = await db.insert(fbOpportunityActions).values(action).returning();
    return created;
  }

  // ── System Errors ───────────────────────────────────────────────────────────

  async getAllFbSystemErrors(filters?: { marketId?: string; severity?: string; resolved?: boolean }): Promise<FbSystemError[]> {
    let query = db.select().from(fbSystemErrors).$dynamic();
    const conditions = [];
    if (filters?.marketId) conditions.push(eq(fbSystemErrors.marketId, filters.marketId));
    if (filters?.severity) conditions.push(eq(fbSystemErrors.severity, filters.severity));
    if (filters?.resolved !== undefined) conditions.push(eq(fbSystemErrors.resolved, filters.resolved));
    if (conditions.length > 0) query = query.where(and(...conditions));
    return query.orderBy(desc(fbSystemErrors.createdAt));
  }

  async createFbSystemError(error: InsertFbSystemError): Promise<FbSystemError> {
    const [created] = await db.insert(fbSystemErrors).values(error).returning();
    return created;
  }

  async resolveFbSystemError(id: string): Promise<FbSystemError> {
    const [updated] = await db.update(fbSystemErrors)
      .set({ resolved: true, updatedAt: new Date() })
      .where(eq(fbSystemErrors.id, id))
      .returning();
    return updated;
  }

  // ── Ghost Scraper Stats ─────────────────────────────────────────────────────

  async getGhostScraperStats(): Promise<{
    totalMarkets: number;
    activeMarkets: number;
    totalClients: number;
    activeClients: number;
    totalGroups: number;
    activeGroups: number;
    opportunitiesToday: number;
    opportunitiesThisWeek: number;
    qualifiedToday: number;
    actionCompletedToday: number;
    errorsToday: number;
    unresolvedErrors: number;
  }> {
    const now = new Date();
    const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const weekStart = new Date(todayStart);
    weekStart.setDate(weekStart.getDate() - 6);

    const [allLocations, allClients, allGroups, allLeads, allErrors] = await Promise.all([
      db.select().from(fbLocations),
      db.select().from(fbClients),
      db.select().from(fbGroups),
      db.select().from(fbLeads),
      db.select().from(fbSystemErrors),
    ]);

    const opportunitiesToday = allLeads.filter(l => new Date(l.createdAt) >= todayStart).length;
    const opportunitiesThisWeek = allLeads.filter(l => new Date(l.createdAt) >= weekStart).length;
    const qualifiedToday = allLeads.filter(l => new Date(l.createdAt) >= todayStart && l.status === "qualified").length;
    const actionCompletedToday = allLeads.filter(l => new Date(l.createdAt) >= todayStart && l.actionState === "completed").length;
    const errorsToday = allErrors.filter(e => new Date(e.createdAt) >= todayStart).length;
    const unresolvedErrors = allErrors.filter(e => !e.resolved).length;

    return {
      totalMarkets: allLocations.length,
      activeMarkets: allLocations.filter(l => l.isActive).length,
      totalClients: allClients.length,
      activeClients: allClients.filter(c => c.status === "active").length,
      totalGroups: allGroups.length,
      activeGroups: allGroups.filter(g => g.status === "active").length,
      opportunitiesToday,
      opportunitiesThisWeek,
      qualifiedToday,
      actionCompletedToday,
      errorsToday,
      unresolvedErrors,
    };
  }

  async createScoutJob(job: InsertFbScoutJob): Promise<FbScoutJob> {
    const [created] = await db.insert(fbScoutJobs).values(job).returning();
    return created;
  }

  async upsertScoutJobById(id: string, data: { marketId: string; clientId?: string | null; accountId?: string | null; groupUrls: string[] }): Promise<void> {
    await db
      .insert(fbScoutJobs)
      .values({
        id,
        marketId: data.marketId,
        clientId: data.clientId ?? null,
        accountId: data.accountId ?? null,
        groupUrls: data.groupUrls,
        status: "running",
      })
      .onConflictDoNothing({ target: fbScoutJobs.id });
  }

  async getScoutJob(id: string): Promise<{ job: FbScoutJob; results: FbScoutResult[] } | undefined> {
    const [job] = await db.select().from(fbScoutJobs).where(eq(fbScoutJobs.id, id));
    if (!job) return undefined;
    const results = await db.select().from(fbScoutResults).where(eq(fbScoutResults.jobId, id)).orderBy(asc(fbScoutResults.createdAt));
    return { job, results };
  }

  async updateScoutJob(id: string, updates: Partial<Pick<FbScoutJob, "status" | "completedAt">>): Promise<FbScoutJob> {
    const [updated] = await db.update(fbScoutJobs).set(updates).where(eq(fbScoutJobs.id, id)).returning();
    return updated;
  }

  async addScoutResult(result: InsertFbScoutResult): Promise<FbScoutResult> {
    const [upserted] = await db
      .insert(fbScoutResults)
      .values(result)
      .onConflictDoUpdate({
        target: [fbScoutResults.jobId, fbScoutResults.groupUrl],
        set: {
          decision: result.decision,
          reason: result.reason,
          samplePosts: result.samplePosts,
        },
      })
      .returning();
    return upserted;
  }
}

export const storage = new DatabaseStorage();
