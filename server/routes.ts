import type { Express } from "express";
import { createServer, type Server } from "http";
import { storage } from "./storage";
import { insertClientSchema, insertLeadSchema, insertLeadMetadataSchema, insertFormSchema, insertClientSubmissionSchema } from "@shared/schema";
import { z } from "zod";

export async function registerRoutes(
  httpServer: Server,
  app: Express
): Promise<Server> {
  // Client operations (Admin)
  app.get("/api/clients", async (_req, res) => {
    try {
      const clients = await storage.getAllClients();
      res.json(clients);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch clients" });
    }
  });

  app.get("/api/clients/:id", async (req, res) => {
    try {
      const client = await storage.getClientById(req.params.id);
      if (!client) {
        return res.status(404).json({ error: "Client not found" });
      }
      res.json(client);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch client" });
    }
  });

  app.get("/api/clients/token/:token", async (req, res) => {
    try {
      const client = await storage.getClientByToken(req.params.token);
      if (!client) {
        return res.status(404).json({ error: "Client not found" });
      }
      res.json(client);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch client" });
    }
  });

  app.post("/api/clients", async (req, res) => {
    try {
      const validatedData = insertClientSchema.parse(req.body);
      const client = await storage.createClient(validatedData);
      res.status(201).json(client);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ error: "Invalid client data", details: error.errors });
      }
      res.status(500).json({ error: "Failed to create client" });
    }
  });

  app.patch("/api/clients/:id/status", async (req, res) => {
    try {
      const { status } = req.body;
      if (!status) {
        return res.status(400).json({ error: "Status is required" });
      }
      await storage.updateClientStatus(req.params.id, status);
      res.json({ success: true });
    } catch (error) {
      res.status(500).json({ error: "Failed to update client status" });
    }
  });

  app.patch("/api/clients/:id/adspend", async (req, res) => {
    try {
      const { adSpend } = req.body;
      if (adSpend === undefined) {
        return res.status(400).json({ error: "Ad spend is required" });
      }
      await storage.updateClientAdSpend(req.params.id, adSpend.toString());
      res.json({ success: true });
    } catch (error) {
      res.status(500).json({ error: "Failed to update ad spend" });
    }
  });

  app.patch("/api/clients/:id/balance", async (req, res) => {
    try {
      const { balance } = req.body;
      if (balance === undefined) {
        return res.status(400).json({ error: "Balance is required" });
      }
      await storage.updateClientBalance(req.params.id, balance.toString());
      res.json({ success: true });
    } catch (error) {
      res.status(500).json({ error: "Failed to update balance" });
    }
  });

  // Lead operations
  app.get("/api/leads", async (_req, res) => {
    try {
      const leads = await storage.getAllLeads();
      res.json(leads);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch leads" });
    }
  });

  app.get("/api/leads/client/:clientId", async (req, res) => {
    try {
      const leads = await storage.getLeadsByClientId(req.params.clientId);
      res.json(leads);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch client leads" });
    }
  });

  app.post("/api/leads", async (req, res) => {
    try {
      const validatedData = insertLeadSchema.parse(req.body);
      const lead = await storage.createLead(validatedData);
      res.status(201).json(lead);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ error: "Invalid lead data", details: error.errors });
      }
      res.status(500).json({ error: "Failed to create lead" });
    }
  });

  app.patch("/api/leads/:id/status", async (req, res) => {
    try {
      const { status } = req.body;
      if (!status) {
        return res.status(400).json({ error: "Status is required" });
      }
      await storage.updateLeadStatus(req.params.id, status);
      res.json({ success: true });
    } catch (error) {
      res.status(500).json({ error: "Failed to update lead status" });
    }
  });

  app.patch("/api/leads/:id/assign", async (req, res) => {
    try {
      const { clientId } = req.body;
      await storage.assignLeadToClient(req.params.id, clientId || null);
      res.json({ success: true });
    } catch (error) {
      res.status(500).json({ error: "Failed to assign lead" });
    }
  });

  // Lead metadata operations (Client-specific)
  app.get("/api/lead-metadata/client/:clientId", async (req, res) => {
    try {
      const metadata = await storage.getLeadMetadataByClientId(req.params.clientId);
      res.json(metadata);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch lead metadata" });
    }
  });

  app.post("/api/lead-metadata", async (req, res) => {
    try {
      const validatedData = insertLeadMetadataSchema.parse(req.body);
      const metadata = await storage.upsertLeadMetadata(validatedData);
      res.status(201).json(metadata);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ error: "Invalid metadata", details: error.errors });
      }
      res.status(500).json({ error: "Failed to save lead metadata" });
    }
  });

  // Form operations
  app.get("/api/forms", async (_req, res) => {
    try {
      const forms = await storage.getAllForms();
      res.json(forms);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch forms" });
    }
  });

  app.post("/api/forms", async (req, res) => {
    try {
      const validatedData = insertFormSchema.parse(req.body);
      const form = await storage.createForm(validatedData);
      res.status(201).json(form);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ error: "Invalid form data", details: error.errors });
      }
      res.status(500).json({ error: "Failed to create form" });
    }
  });

  // Client stats aggregation (for admin dashboard)
  app.get("/api/stats/clients/:clientId", async (req, res) => {
    try {
      const leads = await storage.getLeadsByClientId(req.params.clientId);
      const soldLeads = leads.filter(l => l.status === "sold");
      const disputedLeads = leads.filter(l => l.status === "disputed");
      
      const totalLeads = soldLeads.length;
      const totalVolume = soldLeads.reduce((sum, lead) => sum + parseFloat(lead.price || "0"), 0);

      res.json({
        totalLeads,
        disputedLeads: disputedLeads.length,
        totalVolume,
      });
    } catch (error) {
      res.status(500).json({ error: "Failed to calculate client stats" });
    }
  });

  // Client submissions (onboarding form)
  app.get("/api/client-submissions", async (_req, res) => {
    try {
      const submissions = await storage.getAllClientSubmissions();
      res.json(submissions);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch client submissions" });
    }
  });

  app.post("/api/client-submissions", async (req, res) => {
    try {
      const validatedData = insertClientSubmissionSchema.parse(req.body);
      const submission = await storage.createClientSubmission(validatedData);
      res.status(201).json(submission);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ error: "Invalid submission data", details: error.errors });
      }
      res.status(500).json({ error: "Failed to create submission" });
    }
  });

  app.patch("/api/client-submissions/:id/status", async (req, res) => {
    try {
      const { status } = req.body;
      if (!status) {
        return res.status(400).json({ error: "Status is required" });
      }
      await storage.updateClientSubmissionStatus(req.params.id, status);
      res.json({ success: true });
    } catch (error) {
      res.status(500).json({ error: "Failed to update submission status" });
    }
  });

  return httpServer;
}
