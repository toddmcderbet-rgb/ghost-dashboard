import type { 
  Client, 
  Lead, 
  LeadMetadata, 
  Form, 
  FormElement, 
  ExternalIntegration, 
  InsertExternalIntegration,
  ScraperBot,
  ScraperSource,
  ScraperLead,
  ScraperCampaign,
  ScraperCampaignStep,
  ScraperMessageLog,
  AccountFactoryJob,
  InsertScraperBot,
  InsertScraperSource,
  InsertScraperCampaign,
  InsertScraperCampaignStep,
  FbLocation,
  FbClient,
  FbClientService,
  FbAccount,
  FbGroup,
  FbLead,
  FbCommentLog,
  FbOpportunityAction,
  FbSystemError,
  InsertFbLocation,
  InsertFbClient,
  InsertFbAccount,
  InsertFbGroup,
  InsertFbLead,
  InsertFbOpportunityAction,
  InsertFbSystemError,
} from "@shared/schema";

export type { FbLocation, FbClient, FbClientService, FbAccount, FbGroup, FbLead, FbCommentLog, FbOpportunityAction, FbSystemError };

const API_BASE = "/api";

// Client operations
export async function getAllClients(): Promise<Client[]> {
  const response = await fetch(`${API_BASE}/clients`);
  if (!response.ok) throw new Error("Failed to fetch clients");
  return response.json();
}

export async function getClientByToken(token: string): Promise<Client> {
  const response = await fetch(`${API_BASE}/clients/token/${token}`);
  if (!response.ok) throw new Error("Client not found");
  return response.json();
}

export async function updateClientStatus(id: string, status: string): Promise<void> {
  const response = await fetch(`${API_BASE}/clients/${id}/status`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ status }),
  });
  if (!response.ok) throw new Error("Failed to update client status");
}

export async function updateClientAdSpend(id: string, adSpend: number): Promise<void> {
  const response = await fetch(`${API_BASE}/clients/${id}/adspend`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ adSpend }),
  });
  if (!response.ok) throw new Error("Failed to update ad spend");
}

export async function updateClientBalance(id: string, balance: number): Promise<void> {
  const response = await fetch(`${API_BASE}/clients/${id}/balance`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ balance }),
  });
  if (!response.ok) throw new Error("Failed to update balance");
}

export async function updateClientLeadBudget(id: string, deltaCents: number): Promise<{ leadBudgetCents: number }> {
  const response = await fetch(`${API_BASE}/clients/${id}/lead-budget`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ deltaCents }),
  });
  if (!response.ok) throw new Error("Failed to update lead budget");
  return response.json();
}

export async function setClientLeadBudget(id: string, cents: number): Promise<{ leadBudgetCents: number }> {
  const response = await fetch(`${API_BASE}/clients/${id}/lead-budget`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ cents }),
  });
  if (!response.ok) throw new Error("Failed to set lead budget");
  return response.json();
}

export async function updateShowLeadBudget(id: string, showLeadBudget: boolean): Promise<void> {
  const response = await fetch(`${API_BASE}/clients/${id}/show-lead-budget`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ showLeadBudget }),
  });
  if (!response.ok) throw new Error("Failed to update setting");
}

export async function updateCreativeCadence(id: string, date: string | null): Promise<void> {
  const response = await fetch(`${API_BASE}/clients/${id}/creative-cadence`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ date }),
  });
  if (!response.ok) throw new Error("Failed to update creative cadence");
}

// Admin overview metrics
export interface OverviewMetrics {
  totalLeads: number;
  totalRevenue: number;
  avgLeadCost: number;
  totalAdSpend: number;
  totalProfit: number;
  activeClients: number;
  vaPayroll: number;
  softwareStack: number;
}

export async function getOverviewMetrics(month: string): Promise<OverviewMetrics> {
  const response = await fetch(`${API_BASE}/admin/overview-metrics?month=${month}`);
  if (!response.ok) throw new Error("Failed to fetch overview metrics");
  return response.json();
}

export interface MonthlyFinancials {
  month: string;
  vaPayroll: string;
  softwareStack: string;
}

export async function getMonthlyFinancials(month: string): Promise<MonthlyFinancials> {
  const response = await fetch(`${API_BASE}/admin/monthly-financials?month=${month}`);
  if (!response.ok) throw new Error("Failed to fetch monthly financials");
  return response.json();
}

export async function updateMonthlyFinancials(month: string, data: { vaPayroll?: number; softwareStack?: number }): Promise<MonthlyFinancials> {
  const response = await fetch(`${API_BASE}/admin/monthly-financials?month=${month}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(data),
  });
  if (!response.ok) throw new Error("Failed to update monthly financials");
  return response.json();
}

export async function getMonthlyAdSpend(month: string): Promise<Array<{ id: string; clientId: string; month: string; amount: string }>> {
  const response = await fetch(`${API_BASE}/admin/monthly-ad-spend?month=${month}`);
  if (!response.ok) throw new Error("Failed to fetch monthly ad spend");
  return response.json();
}

export async function updateMonthlyAdSpend(clientId: string, month: string, amount: number): Promise<void> {
  const response = await fetch(`${API_BASE}/admin/monthly-ad-spend/${clientId}`, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ month, amount }),
  });
  if (!response.ok) throw new Error("Failed to update monthly ad spend");
}

// Lead operations
export async function getAllLeads(): Promise<Lead[]> {
  const response = await fetch(`${API_BASE}/leads`);
  if (!response.ok) throw new Error("Failed to fetch leads");
  return response.json();
}

export async function getLeadsByClientId(clientId: string): Promise<Lead[]> {
  const response = await fetch(`${API_BASE}/leads/client/${clientId}`);
  if (!response.ok) throw new Error("Failed to fetch client leads");
  return response.json();
}

// Admin lead management
export async function updateLead(leadId: string, data: { name?: string; phone?: string; zip?: string; service?: string; status?: string; finalLeadPrice?: string; marketRateStatus?: string }): Promise<Lead> {
  const response = await fetch(`${API_BASE}/admin/leads/${leadId}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(data),
  });
  if (!response.ok) {
    const error = await response.json().catch(() => ({}));
    throw new Error(error.error || "Failed to update lead");
  }
  return response.json();
}

export async function deleteLead(leadId: string): Promise<void> {
  const response = await fetch(`${API_BASE}/admin/leads/${leadId}`, {
    method: "DELETE",
  });
  if (!response.ok) {
    const error = await response.json().catch(() => ({}));
    throw new Error(error.error || "Failed to delete lead");
  }
}

// Lead metadata operations
export async function getLeadMetadataByClientId(clientId: string): Promise<LeadMetadata[]> {
  const response = await fetch(`${API_BASE}/lead-metadata/client/${clientId}`);
  if (!response.ok) throw new Error("Failed to fetch lead metadata");
  return response.json();
}

export async function upsertLeadMetadata(metadata: {
  leadId: string;
  clientId: string;
  followUpStatus?: string;
  notes?: string;
  isCredited?: boolean;
}): Promise<LeadMetadata> {
  // Use client-specific endpoint for public access (client dashboards)
  const response = await fetch(`${API_BASE}/lead-metadata/client/${metadata.clientId}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(metadata),
  });
  if (!response.ok) throw new Error("Failed to save lead metadata");
  return response.json();
}

// Form operations
export async function getAllForms(): Promise<Form[]> {
  const response = await fetch(`${API_BASE}/forms`);
  if (!response.ok) throw new Error("Failed to fetch forms");
  return response.json();
}

export async function getFormById(id: string): Promise<Form> {
  const response = await fetch(`${API_BASE}/forms/${id}`);
  if (!response.ok) throw new Error("Form not found");
  return response.json();
}

export async function getFormBySlug(slug: string): Promise<Form> {
  const response = await fetch(`${API_BASE}/forms/slug/${slug}`);
  if (!response.ok) throw new Error("Form not found");
  return response.json();
}

export async function createForm(data: { name: string; slug: string }): Promise<Form> {
  const response = await fetch(`${API_BASE}/forms`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(data),
  });
  if (!response.ok) throw new Error("Failed to create form");
  return response.json();
}

export async function updateForm(id: string, data: Partial<Form>): Promise<Form> {
  const response = await fetch(`${API_BASE}/forms/${id}`, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(data),
  });
  if (!response.ok) throw new Error("Failed to update form");
  return response.json();
}

export async function deleteForm(id: string): Promise<void> {
  const response = await fetch(`${API_BASE}/forms/${id}`, { method: "DELETE" });
  if (!response.ok) throw new Error("Failed to delete form");
}

export async function duplicateForm(id: string): Promise<Form> {
  const response = await fetch(`${API_BASE}/forms/${id}/duplicate`, { method: "POST" });
  if (!response.ok) throw new Error("Failed to duplicate form");
  return response.json();
}

// Form elements operations
export async function getFormElements(formId: string): Promise<FormElement[]> {
  const response = await fetch(`${API_BASE}/forms/${formId}/elements`);
  if (!response.ok) throw new Error("Failed to fetch form elements");
  return response.json();
}

export async function createFormElement(formId: string, data: Partial<FormElement>): Promise<FormElement> {
  const response = await fetch(`${API_BASE}/forms/${formId}/elements`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(data),
  });
  if (!response.ok) throw new Error("Failed to create form element");
  return response.json();
}

export async function updateFormElement(formId: string, elementId: string, data: Partial<FormElement>): Promise<FormElement> {
  const response = await fetch(`${API_BASE}/forms/${formId}/elements/${elementId}`, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(data),
  });
  if (!response.ok) throw new Error("Failed to update form element");
  return response.json();
}

export async function deleteFormElement(formId: string, elementId: string): Promise<void> {
  const response = await fetch(`${API_BASE}/forms/${formId}/elements/${elementId}`, { method: "DELETE" });
  if (!response.ok) throw new Error("Failed to delete form element");
}

export async function reorderFormElements(formId: string, elementIds: string[]): Promise<void> {
  const response = await fetch(`${API_BASE}/forms/${formId}/elements/reorder`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ elementIds }),
  });
  if (!response.ok) throw new Error("Failed to reorder elements");
}

export async function submitForm(formId: string, data: Record<string, any>): Promise<any> {
  const response = await fetch(`${API_BASE}/forms/${formId}/submit`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(data),
  });
  if (!response.ok) throw new Error("Failed to submit form");
  return response.json();
}

// Stats operations
export async function getClientStats(clientId: string): Promise<{
  totalLeads: number;
  disputedLeads: number;
  totalVolume: number;
}> {
  const response = await fetch(`${API_BASE}/stats/clients/${clientId}`);
  if (!response.ok) throw new Error("Failed to fetch client stats");
  return response.json();
}

// Client submissions operations
export async function getAllClientSubmissions(): Promise<any[]> {
  const response = await fetch(`${API_BASE}/client-submissions`);
  if (!response.ok) throw new Error("Failed to fetch client submissions");
  return response.json();
}

export async function createClientSubmission(submission: {
  name: string;
  companyWebsite?: string;
  phone: string;
  email: string;
  centralAddress: string;
  radius: number;
  services: string;
  additionalNotes?: string;
  signatureText: string;
  signatureDate?: string;
  signatureImage?: string;
  smsConsent: boolean;
}): Promise<any> {
  const response = await fetch(`${API_BASE}/client-submissions`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(submission),
  });
  if (!response.ok) {
    const data = await response.json().catch(() => ({}));
    throw new Error(data.message || data.error || "Failed to submit onboarding form");
  }
  return response.json();
}

export async function updateClientSubmissionStatus(id: string, status: string): Promise<void> {
  const response = await fetch(`${API_BASE}/client-submissions/${id}/status`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    credentials: "include",
    body: JSON.stringify({ status }),
  });
  if (!response.ok) throw new Error("Failed to update submission status");
}

export async function approveClientSubmission(id: string): Promise<{ success: boolean; client: Client }> {
  const response = await fetch(`${API_BASE}/client-submissions/${id}/approve`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    credentials: "include",
  });
  if (!response.ok) throw new Error("Failed to approve client submission");
  return response.json();
}

export async function sendTestWebhook(formId: string): Promise<{ success: boolean; message?: string; error?: string; status?: number }> {
  const response = await fetch(`${API_BASE}/forms/${formId}/test-webhook`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    credentials: "include",
  });
  const data = await response.json();
  if (!response.ok) {
    return { success: false, error: data.error || `Request failed with status ${response.status}`, status: response.status };
  }
  return data;
}

// External Integration operations
export async function getAllExternalIntegrations(): Promise<ExternalIntegration[]> {
  const response = await fetch(`${API_BASE}/external-integrations`);
  if (!response.ok) throw new Error("Failed to fetch external integrations");
  return response.json();
}

export async function getExternalIntegrationById(id: string): Promise<ExternalIntegration> {
  const response = await fetch(`${API_BASE}/external-integrations/${id}`);
  if (!response.ok) throw new Error("Integration not found");
  return response.json();
}

export async function createExternalIntegration(data: InsertExternalIntegration): Promise<ExternalIntegration> {
  const response = await fetch(`${API_BASE}/external-integrations`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(data),
  });
  if (!response.ok) throw new Error("Failed to create integration");
  return response.json();
}

export async function updateExternalIntegration(id: string, data: Partial<InsertExternalIntegration>): Promise<ExternalIntegration> {
  const response = await fetch(`${API_BASE}/external-integrations/${id}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(data),
  });
  if (!response.ok) throw new Error("Failed to update integration");
  return response.json();
}

export async function deleteExternalIntegration(id: string): Promise<void> {
  const response = await fetch(`${API_BASE}/external-integrations/${id}`, { method: "DELETE" });
  if (!response.ok) throw new Error("Failed to delete integration");
}

export async function saveFieldMapping(id: string, mapping: Record<string, string>): Promise<ExternalIntegration> {
  const response = await fetch(`${API_BASE}/external-integrations/${id}/mapping`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ mapping }),
  });
  if (!response.ok) throw new Error("Failed to save field mapping");
  return response.json();
}

// App Settings operations
export async function getAppSetting(key: string): Promise<string | null> {
  const response = await fetch(`${API_BASE}/settings/${key}`);
  if (!response.ok) return null;
  const data = await response.json();
  return data.value ?? null;
}

export async function setAppSetting(key: string, value: string): Promise<void> {
  const response = await fetch(`${API_BASE}/settings/${key}`, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ value }),
  });
  if (!response.ok) {
    const data = await response.json().catch(() => ({}));
    throw new Error(data.message || data.error || "Failed to save setting");
  }
}

// Demo Request operations
export async function getAllDemoRequests(): Promise<any[]> {
  const response = await fetch(`${API_BASE}/demo-requests`);
  if (!response.ok) throw new Error("Failed to fetch demo requests");
  const result = await response.json();
  return result.requests || [];
}

export async function searchDemoRequests(params: { q?: string; page?: number; pageSize?: number }): Promise<{ requests: any[]; total: number }> {
  const searchParams = new URLSearchParams();
  if (params.q) searchParams.set("q", params.q);
  if (params.page) searchParams.set("page", params.page.toString());
  if (params.pageSize) searchParams.set("pageSize", params.pageSize.toString());

  const response = await fetch(`${API_BASE}/demo-requests?${searchParams.toString()}`);
  if (!response.ok) throw new Error("Failed to fetch demo requests");
  return response.json();
}

export async function deleteDemoRequest(id: string): Promise<void> {
  const response = await fetch(`${API_BASE}/demo-requests/${id}`, {
    method: "DELETE",
  });
  if (!response.ok) {
    const data = await response.json().catch(() => ({}));
    throw new Error(data.error || "Failed to delete demo request");
  }
}

export async function submitDemoRequest(data: {
  fullName: string;
  businessName: string;
  phone: string;
  email: string;
  serviceType: string;
  website?: string;
  notes?: string;
}): Promise<{ ok: boolean; id?: string; error?: string }> {
  const response = await fetch(`${API_BASE}/public/demo-request`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(data),
  });
  const result = await response.json();
  if (!response.ok) {
    return { ok: false, error: result.error || "Failed to submit demo request" };
  }
  return result;
}

// Internal Landing Pages operations
export async function getAllInternalLandingPages(): Promise<any[]> {
  const response = await fetch(`${API_BASE}/internal-landing/pages`);
  if (!response.ok) throw new Error("Failed to fetch internal landing pages");
  return response.json();
}

export async function getInternalLandingPageById(id: string): Promise<any> {
  const response = await fetch(`${API_BASE}/internal-landing/pages/${id}`);
  if (!response.ok) throw new Error("Failed to fetch internal landing page");
  return response.json();
}

export async function createInternalLandingPage(data: { name: string; slug: string }): Promise<any> {
  const response = await fetch(`${API_BASE}/internal-landing/pages`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(data),
  });
  if (!response.ok) {
    const result = await response.json().catch(() => ({}));
    throw new Error(result.error || "Failed to create internal landing page");
  }
  return response.json();
}

export async function updateInternalLandingPage(id: string, data: Record<string, any>): Promise<any> {
  const response = await fetch(`${API_BASE}/internal-landing/pages/${id}`, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(data),
  });
  if (!response.ok) {
    const result = await response.json().catch(() => ({}));
    throw new Error(result.error || "Failed to update internal landing page");
  }
  return response.json();
}

export async function deleteInternalLandingPage(id: string): Promise<void> {
  const response = await fetch(`${API_BASE}/internal-landing/pages/${id}`, {
    method: "DELETE",
  });
  if (!response.ok) throw new Error("Failed to delete internal landing page");
}

export async function getAllInternalLandingSubmissions(): Promise<any[]> {
  const response = await fetch(`${API_BASE}/internal-landing/submissions`);
  if (!response.ok) throw new Error("Failed to fetch internal landing submissions");
  return response.json();
}

export async function getPublicInternalLandingPage(slug: string): Promise<any> {
  const response = await fetch(`${API_BASE}/internal-landing/public/${slug}`);
  if (!response.ok) throw new Error("Landing page not found");
  return response.json();
}

export async function getDefaultPublicInternalLandingPage(): Promise<any> {
  const response = await fetch(`${API_BASE}/internal-landing/public`);
  if (!response.ok) throw new Error("No live landing page available");
  return response.json();
}

export async function submitInternalLandingForm(slug: string, data: {
  revenueRange: string;
  nicheText: string;
  qualified: boolean;
  name?: string;
  phone?: string;
  timezone?: string;
}): Promise<{ success: boolean; submissionId: string; qualified: boolean }> {
  const endpoint = slug 
    ? `${API_BASE}/internal-landing/public/${slug}/submit`
    : `${API_BASE}/internal-landing/public/submit`;
  const response = await fetch(endpoint, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(data),
  });
  if (!response.ok) {
    const result = await response.json().catch(() => ({}));
    throw new Error(result.error || "Failed to submit form");
  }
  return response.json();
}

export async function getVideoUploadUrl(name: string, size: number, contentType: string): Promise<{
  uploadURL: string;
  objectPath: string;
  metadata: { name: string; size: number; contentType: string };
}> {
  const response = await fetch(`${API_BASE}/uploads/video`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ name, size, contentType }),
  });
  if (!response.ok) {
    const result = await response.json().catch(() => ({}));
    throw new Error(result.error || "Failed to get upload URL");
  }
  return response.json();
}

// Get a signed URL for reading/streaming an object from GCS.
// This bypasses the server proxy and works more reliably in production.
export async function getSignedObjectUrl(objectPath: string): Promise<string> {
  const response = await fetch(`${API_BASE}/objects/signed-url`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ objectPath }),
  });
  if (!response.ok) {
    const result = await response.json().catch(() => ({}));
    throw new Error(result.error || "Failed to get signed URL");
  }
  const data = await response.json();
  return data.signedUrl;
}

export interface WebhookAttempt {
  id: string;
  landingPageId: string;
  submissionId: string | null;
  targetUrl: string;
  success: boolean;
  statusCode: number | null;
  responseSnippet: string | null;
  errorMessage: string | null;
  isTest: boolean;
  createdAt: string;
}

export async function getWebhookAttempts(landingPageId: string): Promise<WebhookAttempt[]> {
  const response = await fetch(`${API_BASE}/internal-landing/pages/${landingPageId}/webhook-attempts`);
  if (!response.ok) throw new Error("Failed to fetch webhook attempts");
  return response.json();
}

export async function sendLandingPageTestWebhook(landingPageId: string): Promise<{
  success: boolean;
  statusCode?: number;
  responseSnippet?: string;
  errorMessage?: string;
}> {
  const response = await fetch(`${API_BASE}/internal-landing/pages/${landingPageId}/test-webhook`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
  });
  if (!response.ok) {
    const result = await response.json().catch(() => ({}));
    throw new Error(result.error || "Failed to send test webhook");
  }
  return response.json();
}

// ============================================
// GHOST SCRAPER MODULE
// ============================================

// Scraper Bots
export async function getAllScraperBots(): Promise<ScraperBot[]> {
  const response = await fetch(`${API_BASE}/scraper/bots`);
  if (!response.ok) throw new Error("Failed to fetch bots");
  return response.json();
}

export async function getScraperBotById(id: string): Promise<ScraperBot> {
  const response = await fetch(`${API_BASE}/scraper/bots/${id}`);
  if (!response.ok) throw new Error("Failed to fetch bot");
  return response.json();
}

export async function createScraperBot(bot: InsertScraperBot): Promise<ScraperBot> {
  const response = await fetch(`${API_BASE}/scraper/bots`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(bot),
  });
  if (!response.ok) throw new Error("Failed to create bot");
  return response.json();
}

export async function updateScraperBot(id: string, updates: Partial<InsertScraperBot>): Promise<ScraperBot> {
  const response = await fetch(`${API_BASE}/scraper/bots/${id}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(updates),
  });
  if (!response.ok) throw new Error("Failed to update bot");
  return response.json();
}

export async function deleteScraperBot(id: string): Promise<void> {
  const response = await fetch(`${API_BASE}/scraper/bots/${id}`, {
    method: "DELETE",
  });
  if (!response.ok) throw new Error("Failed to delete bot");
}

export async function loginScraperBot(id: string): Promise<{ success: boolean; message?: string; error?: string }> {
  const response = await fetch(`${API_BASE}/scraper/bots/${id}/login`, {
    method: "POST",
  });
  return response.json();
}

export interface MonitorScanResult {
  success: boolean;
  postsScanned: number;
  leadsCreated: number;
  posts: Array<{
    postId: string;
    authorName: string;
    content: string;
    matchedKeywords: string[];
    postUrl?: string;
  }>;
  errorMessage?: string;
}

export async function scanScraperSource(id: string): Promise<MonitorScanResult> {
  const response = await fetch(`${API_BASE}/scraper/sources/${id}/scan`, {
    method: "POST",
  });
  return response.json();
}

// Scraper Sources
export async function getAllScraperSources(): Promise<ScraperSource[]> {
  const response = await fetch(`${API_BASE}/scraper/sources`);
  if (!response.ok) throw new Error("Failed to fetch sources");
  return response.json();
}

export async function getScraperSourceById(id: string): Promise<ScraperSource> {
  const response = await fetch(`${API_BASE}/scraper/sources/${id}`);
  if (!response.ok) throw new Error("Failed to fetch source");
  return response.json();
}

export async function createScraperSource(source: InsertScraperSource): Promise<ScraperSource> {
  const response = await fetch(`${API_BASE}/scraper/sources`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(source),
  });
  if (!response.ok) throw new Error("Failed to create source");
  return response.json();
}

export async function updateScraperSource(id: string, updates: Partial<InsertScraperSource>): Promise<ScraperSource> {
  const response = await fetch(`${API_BASE}/scraper/sources/${id}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(updates),
  });
  if (!response.ok) throw new Error("Failed to update source");
  return response.json();
}

export async function deleteScraperSource(id: string): Promise<void> {
  const response = await fetch(`${API_BASE}/scraper/sources/${id}`, {
    method: "DELETE",
  });
  if (!response.ok) throw new Error("Failed to delete source");
}

// Scraper Leads
export async function getAllScraperLeads(): Promise<ScraperLead[]> {
  const response = await fetch(`${API_BASE}/scraper/leads`);
  if (!response.ok) throw new Error("Failed to fetch scraper leads");
  return response.json();
}

export async function getScraperLeadById(id: string): Promise<ScraperLead> {
  const response = await fetch(`${API_BASE}/scraper/leads/${id}`);
  if (!response.ok) throw new Error("Failed to fetch scraper lead");
  return response.json();
}

export async function updateScraperLeadStatus(id: string, status: string): Promise<void> {
  const response = await fetch(`${API_BASE}/scraper/leads/${id}/status`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ status }),
  });
  if (!response.ok) throw new Error("Failed to update lead status");
}

export async function deleteScraperLead(id: string): Promise<void> {
  const response = await fetch(`${API_BASE}/scraper/leads/${id}`, {
    method: "DELETE",
  });
  if (!response.ok) throw new Error("Failed to delete scraper lead");
}

// Scraper Campaigns
export async function getAllScraperCampaigns(): Promise<ScraperCampaign[]> {
  const response = await fetch(`${API_BASE}/scraper/campaigns`);
  if (!response.ok) throw new Error("Failed to fetch campaigns");
  return response.json();
}

export async function getScraperCampaignById(id: string): Promise<ScraperCampaign> {
  const response = await fetch(`${API_BASE}/scraper/campaigns/${id}`);
  if (!response.ok) throw new Error("Failed to fetch campaign");
  return response.json();
}

export async function createScraperCampaign(campaign: InsertScraperCampaign): Promise<ScraperCampaign> {
  const response = await fetch(`${API_BASE}/scraper/campaigns`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(campaign),
  });
  if (!response.ok) throw new Error("Failed to create campaign");
  return response.json();
}

export async function updateScraperCampaign(id: string, updates: Partial<InsertScraperCampaign>): Promise<ScraperCampaign> {
  const response = await fetch(`${API_BASE}/scraper/campaigns/${id}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(updates),
  });
  if (!response.ok) throw new Error("Failed to update campaign");
  return response.json();
}

export async function deleteScraperCampaign(id: string): Promise<void> {
  const response = await fetch(`${API_BASE}/scraper/campaigns/${id}`, {
    method: "DELETE",
  });
  if (!response.ok) throw new Error("Failed to delete campaign");
}

// Campaign Steps
export async function getScraperCampaignSteps(campaignId: string): Promise<ScraperCampaignStep[]> {
  const response = await fetch(`${API_BASE}/scraper/campaigns/${campaignId}/steps`);
  if (!response.ok) throw new Error("Failed to fetch campaign steps");
  return response.json();
}

export async function createScraperCampaignStep(campaignId: string, step: Omit<InsertScraperCampaignStep, 'campaignId'>): Promise<ScraperCampaignStep> {
  const response = await fetch(`${API_BASE}/scraper/campaigns/${campaignId}/steps`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(step),
  });
  if (!response.ok) throw new Error("Failed to create campaign step");
  return response.json();
}

export async function updateScraperCampaignStep(id: string, updates: Partial<InsertScraperCampaignStep>): Promise<ScraperCampaignStep> {
  const response = await fetch(`${API_BASE}/scraper/steps/${id}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(updates),
  });
  if (!response.ok) throw new Error("Failed to update campaign step");
  return response.json();
}

export async function deleteScraperCampaignStep(id: string): Promise<void> {
  const response = await fetch(`${API_BASE}/scraper/steps/${id}`, {
    method: "DELETE",
  });
  if (!response.ok) throw new Error("Failed to delete campaign step");
}

// Message Logs
export async function getScraperMessageLogs(leadId?: string): Promise<ScraperMessageLog[]> {
  const url = leadId ? `${API_BASE}/scraper/logs?leadId=${leadId}` : `${API_BASE}/scraper/logs`;
  const response = await fetch(url);
  if (!response.ok) throw new Error("Failed to fetch message logs");
  return response.json();
}

// Account Factory operations
export async function getAllAccountFactoryJobs(): Promise<AccountFactoryJob[]> {
  const response = await fetch(`${API_BASE}/account-factory/jobs`);
  if (!response.ok) throw new Error("Failed to fetch account factory jobs");
  return response.json();
}

interface BotData {
  firstName: string;
  lastName: string;
  proxy: string;
  password?: string;
  address: string;
  city: string;
  state: string;
  zipCode: string;
}

export async function startAccountFactory(data: { 
  mode: "single" | "bulk";
  textVerifiedApiKey: string; 
  baseEmail: string;
  bots: BotData[];
  trainingMode?: boolean;
  learningMode?: boolean;
}): Promise<{ message: string; jobs: AccountFactoryJob[] }> {
  const response = await fetch(`${API_BASE}/account-factory/start`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(data),
  });
  if (!response.ok) throw new Error("Failed to start account factory");
  return response.json();
}

export async function deleteAccountFactoryJob(id: string): Promise<void> {
  const response = await fetch(`${API_BASE}/account-factory/jobs/${id}`, {
    method: "DELETE",
  });
  if (!response.ok) throw new Error("Failed to delete job");
}

export async function retryAccountFactoryJob(id: string): Promise<{ message: string }> {
  const response = await fetch(`${API_BASE}/account-factory/jobs/${id}/retry`, {
    method: "POST",
  });
  if (!response.ok) throw new Error("Failed to retry job");
  return response.json();
}

export interface SelectorConfig {
  email: string[];
  password: string[];
  firstName: string[];
  lastName: string[];
  address: string[];
  phone: string[];
  verificationCode: string[];
}

export async function getAccountFactorySelectors(): Promise<SelectorConfig> {
  const response = await fetch(`${API_BASE}/account-factory/selectors`);
  if (!response.ok) throw new Error("Failed to get selectors");
  return response.json();
}

export async function updateAccountFactorySelectors(selectors: SelectorConfig): Promise<{ message: string }> {
  const response = await fetch(`${API_BASE}/account-factory/selectors`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(selectors),
  });
  if (!response.ok) throw new Error("Failed to update selectors");
  return response.json();
}

// ── Ghost Scraper V2 — Facebook Group Monitor ────────────────────────────────

export async function getFbLocations(): Promise<FbLocation[]> {
  const r = await fetch(`${API_BASE}/fb/locations`);
  if (!r.ok) throw new Error("Failed to fetch locations");
  return r.json();
}

export async function createFbLocation(data: Omit<InsertFbLocation, "id">): Promise<FbLocation> {
  const r = await fetch(`${API_BASE}/fb/locations`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(data) });
  if (!r.ok) throw new Error("Failed to create location");
  return r.json();
}

export async function updateFbLocation(id: string, data: Partial<InsertFbLocation>): Promise<FbLocation> {
  const r = await fetch(`${API_BASE}/fb/locations/${id}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify(data) });
  if (!r.ok) throw new Error("Failed to update location");
  return r.json();
}

export async function deleteFbLocation(id: string): Promise<void> {
  const r = await fetch(`${API_BASE}/fb/locations/${id}`, { method: "DELETE" });
  if (!r.ok) throw new Error("Failed to delete location");
}

export async function getFbClients(locationId: string): Promise<(FbClient & { services: FbClientService[] })[]> {
  const r = await fetch(`${API_BASE}/fb/locations/${locationId}/clients`);
  if (!r.ok) throw new Error("Failed to fetch clients");
  return r.json();
}

export async function createFbClient(locationId: string, data: Omit<InsertFbClient, "locationId"> & { services?: string[] }): Promise<FbClient & { services: FbClientService[] }> {
  const r = await fetch(`${API_BASE}/fb/locations/${locationId}/clients`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(data) });
  if (!r.ok) throw new Error("Failed to create client");
  return r.json();
}

export async function updateFbClient(id: string, data: Partial<InsertFbClient> & { services?: string[] }): Promise<FbClient> {
  const r = await fetch(`${API_BASE}/fb/clients/${id}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify(data) });
  if (!r.ok) throw new Error("Failed to update client");
  return r.json();
}

export async function deleteFbClient(id: string): Promise<void> {
  const r = await fetch(`${API_BASE}/fb/clients/${id}`, { method: "DELETE" });
  if (!r.ok) throw new Error("Failed to delete client");
}

export async function getFbAccounts(locationId: string): Promise<FbAccount[]> {
  const r = await fetch(`${API_BASE}/fb/locations/${locationId}/accounts`);
  if (!r.ok) throw new Error("Failed to fetch accounts");
  return r.json();
}

export async function createFbAccount(locationId: string, data: Omit<InsertFbAccount, "locationId">): Promise<FbAccount> {
  const r = await fetch(`${API_BASE}/fb/locations/${locationId}/accounts`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(data) });
  if (!r.ok) throw new Error("Failed to create account");
  return r.json();
}

export async function updateFbAccount(id: string, data: Partial<InsertFbAccount>): Promise<FbAccount> {
  const r = await fetch(`${API_BASE}/fb/accounts/${id}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify(data) });
  if (!r.ok) throw new Error("Failed to update account");
  return r.json();
}

export async function deleteFbAccount(id: string): Promise<void> {
  const r = await fetch(`${API_BASE}/fb/accounts/${id}`, { method: "DELETE" });
  if (!r.ok) throw new Error("Failed to delete account");
}

export async function getFbGroups(locationId: string): Promise<FbGroup[]> {
  const r = await fetch(`${API_BASE}/fb/locations/${locationId}/groups`);
  if (!r.ok) throw new Error("Failed to fetch groups");
  return r.json();
}

export async function createFbGroup(locationId: string, data: { name: string; groupUrl: string }): Promise<FbGroup> {
  const r = await fetch(`${API_BASE}/fb/locations/${locationId}/groups`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(data) });
  if (!r.ok) throw new Error("Failed to create group");
  return r.json();
}

export async function bulkAddFbGroups(locationId: string, urls: string[]): Promise<FbGroup[]> {
  const r = await fetch(`${API_BASE}/fb/locations/${locationId}/groups`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ urls }) });
  if (!r.ok) throw new Error("Failed to add groups");
  return r.json();
}

export async function updateFbGroup(id: string, data: Partial<InsertFbGroup>): Promise<FbGroup> {
  const r = await fetch(`${API_BASE}/fb/groups/${id}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify(data) });
  if (!r.ok) throw new Error("Failed to update group");
  return r.json();
}

export async function deleteFbGroup(id: string): Promise<void> {
  const r = await fetch(`${API_BASE}/fb/groups/${id}`, { method: "DELETE" });
  if (!r.ok) throw new Error("Failed to delete group");
}

export async function getFbLeads(filters?: { locationId?: string; clientId?: string; commentStatus?: string }): Promise<FbLead[]> {
  const params = new URLSearchParams();
  if (filters?.locationId) params.set("locationId", filters.locationId);
  if (filters?.clientId) params.set("clientId", filters.clientId);
  if (filters?.commentStatus) params.set("commentStatus", filters.commentStatus);
  const r = await fetch(`${API_BASE}/fb/leads?${params}`);
  if (!r.ok) throw new Error("Failed to fetch leads");
  return r.json();
}

export async function getFbCommentLogs(locationId?: string): Promise<FbCommentLog[]> {
  const url = locationId ? `${API_BASE}/fb/comment-logs?locationId=${locationId}` : `${API_BASE}/fb/comment-logs`;
  const r = await fetch(url);
  if (!r.ok) throw new Error("Failed to fetch comment logs");
  return r.json();
}

// ── Ghost Scraper dashboard — /api/fb/* (internal, no auth header needed) ─────
// Bot-facing write endpoints (/api/ghost-scraper/*) require X-GS-API-Key and are
// called only by the external Python worker, never from the browser.

export async function getGhostScraperStats(): Promise<{
  totalMarkets: number; activeMarkets: number; totalClients: number; activeClients: number;
  totalGroups: number; activeGroups: number; opportunitiesToday: number; opportunitiesThisWeek: number;
  qualifiedToday: number; actionCompletedToday: number; errorsToday: number; unresolvedErrors: number;
}> {
  const r = await fetch(`${API_BASE}/fb/scraper-stats`);
  if (!r.ok) throw new Error("Failed to fetch stats");
  return r.json();
}

export async function getGsOpportunities(filters?: {
  locationId?: string; clientId?: string; groupId?: string;
  status?: string; actionState?: string;
}): Promise<FbLead[]> {
  const params = new URLSearchParams();
  if (filters?.locationId) params.set("locationId", filters.locationId);
  if (filters?.clientId) params.set("clientId", filters.clientId);
  if (filters?.groupId) params.set("groupId", filters.groupId);
  if (filters?.status) params.set("status", filters.status);
  if (filters?.actionState) params.set("actionState", filters.actionState);
  const r = await fetch(`${API_BASE}/fb/leads?${params}`);
  if (!r.ok) throw new Error("Failed to fetch opportunities");
  return r.json();
}

export async function updateGsOpportunity(id: string, data: Partial<InsertFbLead>): Promise<FbLead> {
  const r = await fetch(`${API_BASE}/fb/leads/${id}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify(data) });
  if (!r.ok) throw new Error("Failed to update opportunity");
  return r.json();
}

export async function getGsOpportunityActions(opportunityId: string): Promise<FbOpportunityAction[]> {
  const r = await fetch(`${API_BASE}/fb/leads/${opportunityId}/actions`);
  if (!r.ok) throw new Error("Failed to fetch actions");
  return r.json();
}

export async function getGsErrors(filters?: { marketId?: string; severity?: string; resolved?: boolean }): Promise<FbSystemError[]> {
  const params = new URLSearchParams();
  if (filters?.marketId) params.set("marketId", filters.marketId);
  if (filters?.severity) params.set("severity", filters.severity);
  if (filters?.resolved !== undefined) params.set("resolved", String(filters.resolved));
  const r = await fetch(`${API_BASE}/fb/system-errors?${params}`);
  if (!r.ok) throw new Error("Failed to fetch errors");
  return r.json();
}

export async function resolveGsError(id: string): Promise<FbSystemError> {
  const r = await fetch(`${API_BASE}/fb/system-errors/${id}/resolve`, { method: "PATCH" });
  if (!r.ok) throw new Error("Failed to resolve error");
  return r.json();
}

export type FbScoutJob = {
  id: string;
  marketId: string;
  clientId: string | null;
  accountId: string | null;
  status: string;
  groupUrls: string[];
  createdAt: string;
  completedAt: string | null;
};

export type FbScoutResult = {
  id: string;
  jobId: string;
  groupUrl: string;
  decision: string | null;
  reason: string | null;
  samplePosts: string[] | null;
  createdAt: string;
};

export async function startScoutJob(payload: {
  marketId: string;
  clientId: string | null;
  accountId: string | null;
  groupUrls: string[];
}): Promise<{ jobId: string }> {
  const r = await fetch(`${API_BASE}/fb/scout/start`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  if (!r.ok) {
    const e = await r.json().catch(() => ({}));
    throw new Error((e as { error?: string }).error || "Failed to start scout job");
  }
  return r.json();
}

export async function getScoutJob(jobId: string): Promise<{ job: FbScoutJob; results: FbScoutResult[] }> {
  const r = await fetch(`${API_BASE}/fb/scout/${jobId}`);
  if (!r.ok) throw new Error("Failed to fetch scout job");
  return r.json();
}
