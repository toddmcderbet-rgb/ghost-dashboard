import type { Client, Lead, LeadMetadata, Form } from "@shared/schema";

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
  const response = await fetch(`${API_BASE}/lead-metadata`, {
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
  smsConsent: boolean;
}): Promise<any> {
  const response = await fetch(`${API_BASE}/client-submissions`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(submission),
  });
  if (!response.ok) throw new Error("Failed to submit onboarding form");
  return response.json();
}

export async function updateClientSubmissionStatus(id: string, status: string): Promise<void> {
  const response = await fetch(`${API_BASE}/client-submissions/${id}/status`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ status }),
  });
  if (!response.ok) throw new Error("Failed to update submission status");
}
