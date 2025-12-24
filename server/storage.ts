// Reference: blueprint:javascript_database integration for database implementation
import { 
  clients, 
  leads, 
  leadMetadata, 
  forms,
  type Client, 
  type Lead, 
  type LeadMetadata, 
  type Form,
  type InsertClient, 
  type InsertLead, 
  type InsertLeadMetadata, 
  type InsertForm 
} from "@shared/schema";
import { db } from "./db";
import { eq, and, desc, sql } from "drizzle-orm";

export interface IStorage {
  // Client operations
  getAllClients(): Promise<Client[]>;
  getClientById(id: string): Promise<Client | undefined>;
  getClientByToken(token: string): Promise<Client | undefined>;
  createClient(client: InsertClient): Promise<Client>;
  updateClientStatus(id: string, status: string): Promise<void>;
  updateClientAdSpend(id: string, adSpend: string): Promise<void>;
  updateClientBalance(id: string, balance: string): Promise<void>;

  // Lead operations
  getAllLeads(): Promise<Lead[]>;
  getLeadById(id: string): Promise<Lead | undefined>;
  getLeadsByClientId(clientId: string): Promise<Lead[]>;
  createLead(lead: InsertLead): Promise<Lead>;
  updateLeadStatus(id: string, status: string): Promise<void>;
  assignLeadToClient(leadId: string, clientId: string | null): Promise<void>;

  // Lead metadata operations
  getLeadMetadata(leadId: string, clientId: string): Promise<LeadMetadata | undefined>;
  getLeadMetadataByClientId(clientId: string): Promise<LeadMetadata[]>;
  upsertLeadMetadata(metadata: InsertLeadMetadata): Promise<LeadMetadata>;

  // Form operations
  getAllForms(): Promise<Form[]>;
  getFormById(id: string): Promise<Form | undefined>;
  createForm(form: InsertForm): Promise<Form>;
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

  async updateClientStatus(id: string, status: string): Promise<void> {
    await db.update(clients).set({ status }).where(eq(clients.id, id));
  }

  async updateClientAdSpend(id: string, adSpend: string): Promise<void> {
    await db.update(clients).set({ adSpend }).where(eq(clients.id, id));
  }

  async updateClientBalance(id: string, balance: string): Promise<void> {
    await db.update(clients).set({ balance }).where(eq(clients.id, balance));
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
    return await db.select().from(forms);
  }

  async getFormById(id: string): Promise<Form | undefined> {
    const [form] = await db.select().from(forms).where(eq(forms.id, id));
    return form || undefined;
  }

  async createForm(insertForm: InsertForm): Promise<Form> {
    const [form] = await db.insert(forms).values(insertForm).returning();
    return form;
  }
}

export const storage = new DatabaseStorage();
