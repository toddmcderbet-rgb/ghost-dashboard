import type { Express } from "express";
import { createServer, type Server } from "http";
import path from "path";
import { storage } from "./storage";
import { 
  insertClientSchema, 
  insertLeadSchema, 
  insertLeadMetadataSchema, 
  insertFormSchema, 
  insertFormElementSchema, 
  insertFormSubmissionSchema, 
  insertClientSubmissionSchema, 
  insertExternalIntegrationSchema,
  insertScraperBotSchema,
  insertScraperSourceSchema,
  insertScraperCampaignSchema,
  insertScraperCampaignStepSchema
} from "@shared/schema";
import { z } from "zod";
import { registerObjectStorageRoutes } from "./replit_integrations/object_storage";
import { objectStorageClient, ObjectStorageService } from "./replit_integrations/object_storage/objectStorage";
import { PDFDocument, rgb, StandardFonts } from "pdf-lib";

async function sendWebhook(webhookUrl: string, data: any, submissionId: string): Promise<void> {
  try {
    const jsonBody = JSON.stringify(data);
    console.log("[Webhook] Sending to:", webhookUrl);
    console.log("[Webhook] Content-Type: application/json");
    console.log("[Webhook] Body:", jsonBody);
    
    const response = await fetch(webhookUrl, {
      method: "POST",
      headers: { 
        "Content-Type": "application/json",
        "Accept": "application/json",
      },
      body: jsonBody,
    });
    
    console.log("[Webhook] Response status:", response.status);
    
    if (response.ok) {
      await storage.updateFormSubmissionWebhookStatus(submissionId, "sent");
    } else {
      await storage.updateFormSubmissionWebhookStatus(submissionId, "failed");
    }
  } catch (error) {
    await storage.updateFormSubmissionWebhookStatus(submissionId, "failed");
    console.error("[Webhook] Send failed:", error);
  }
}

export async function registerRoutes(
  httpServer: Server,
  app: Express
): Promise<Server> {
  // Ghost Media static pages
  const publicDir = path.join(process.cwd(), "server", "public");
  app.get("/opt-in", (_req, res) => res.sendFile(path.join(publicDir, "opt-in.html")));
  app.get("/privacy-policy", (_req, res) => res.sendFile(path.join(publicDir, "privacy-policy.html")));
  app.get("/terms-of-service", (_req, res) => res.sendFile(path.join(publicDir, "terms-of-service.html")));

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
      const { lastCreativeLaunchDate, creativeCadenceUpdatedAt, ...publicClient } = client;
      res.json(publicClient);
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

  // Lead budget management (admin sets/adds funds)
  app.patch("/api/clients/:id/lead-budget", async (req, res) => {
    try {
      const { cents, deltaCents } = req.body;
      // Either set absolute value or add delta
      if (cents !== undefined) {
        const value = parseInt(cents, 10);
        if (isNaN(value)) {
          return res.status(400).json({ error: "cents must be an integer" });
        }
        await storage.setClientLeadBudget(req.params.id, value);
      } else if (deltaCents !== undefined) {
        const delta = parseInt(deltaCents, 10);
        if (isNaN(delta)) {
          return res.status(400).json({ error: "deltaCents must be an integer" });
        }
        await storage.updateClientLeadBudget(req.params.id, delta);
      } else {
        return res.status(400).json({ error: "Either cents or deltaCents is required" });
      }
      const client = await storage.getClientById(req.params.id);
      res.json({ success: true, leadBudgetCents: client?.leadBudgetCents ?? 0 });
    } catch (error) {
      console.error("Failed to update lead budget:", error);
      res.status(500).json({ error: "Failed to update lead budget" });
    }
  });

  // Toggle showLeadBudget per client
  app.patch("/api/clients/:id/show-lead-budget", async (req, res) => {
    try {
      const { showLeadBudget } = req.body;
      if (typeof showLeadBudget !== "boolean") {
        return res.status(400).json({ error: "showLeadBudget must be a boolean" });
      }
      await storage.updateClient(req.params.id, { showLeadBudget });
      res.json({ success: true });
    } catch (error) {
      console.error("Failed to update showLeadBudget:", error);
      res.status(500).json({ error: "Failed to update setting" });
    }
  });

  app.patch("/api/clients/:id/creative-cadence", async (req, res) => {
    try {
      const { date } = req.body;
      if (date !== null && (typeof date !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(date))) {
        return res.status(400).json({ error: "date must be YYYY-MM-DD string or null" });
      }
      await storage.updateClient(req.params.id, {
        lastCreativeLaunchDate: date,
        creativeCadenceUpdatedAt: new Date(),
      });
      res.json({ success: true });
    } catch (error) {
      console.error("Failed to update creative cadence:", error);
      res.status(500).json({ error: "Failed to update creative cadence" });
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

  // Client dashboard metadata upsert - validates lead belongs to client
  app.post("/api/lead-metadata/client/:clientId", async (req, res) => {
    try {
      const { clientId } = req.params;
      const { leadId, followUpStatus, notes, isCredited } = req.body;
      
      if (!leadId) {
        return res.status(400).json({ error: "Lead ID is required" });
      }
      
      // Verify the lead belongs to this client
      const lead = await storage.getLeadById(leadId);
      if (!lead || lead.clientId !== clientId) {
        return res.status(403).json({ error: "Lead does not belong to this client" });
      }
      
      // When client marks a lead as credited, also update the lead's actual status
      // This mirrors the admin "mark as Credited" behavior
      if (isCredited && lead.status !== "Credited") {
        await storage.updateLead(leadId, { status: "Credited" });

        // Adjust budget: refund the lead price since it's now credited
        const leadPriceCents = lead.finalLeadPrice
          ? Math.round(parseFloat(lead.finalLeadPrice) * 100)
          : 0;
        if (leadPriceCents > 0) {
          await storage.updateClientLeadBudget(clientId, leadPriceCents);
        }
      }

      const validatedData = insertLeadMetadataSchema.parse({
        leadId,
        clientId,
        followUpStatus: followUpStatus || "none",
        notes: notes || "",
        isCredited: isCredited || false,
      });
      const metadata = await storage.upsertLeadMetadata(validatedData);
      res.status(201).json(metadata);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ error: "Invalid metadata", details: error.errors });
      }
      res.status(500).json({ error: "Failed to save lead metadata" });
    }
  });

  // Admin-only lead metadata upsert (protected by auth middleware)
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

  app.get("/api/forms/:id", async (req, res) => {
    try {
      const form = await storage.getFormById(req.params.id);
      if (!form) {
        return res.status(404).json({ error: "Form not found" });
      }
      res.json(form);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch form" });
    }
  });

  app.get("/api/forms/slug/:slug", async (req, res) => {
    try {
      const form = await storage.getFormBySlug(req.params.slug);
      if (!form) {
        return res.status(404).json({ error: "Form not found" });
      }
      await storage.incrementFormVisits(form.id);
      res.json(form);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch form" });
    }
  });

  app.post("/api/forms", async (req, res) => {
    try {
      const validatedData = insertFormSchema.parse(req.body);
      const form = await storage.createForm(validatedData);
      
      const defaultElements = [
        { formId: form.id, elementType: "full_name", label: "Name", placeholder: "First Name & Last Name", isRequired: true, position: 0 },
        { formId: form.id, elementType: "phone", label: "Phone", placeholder: "Phone", helpText: "We'll only contact you about your quote. No spam.", isRequired: true, position: 1 },
      ];
      
      for (const element of defaultElements) {
        await storage.createFormElement(element);
      }
      
      res.status(201).json(form);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ error: "Invalid form data", details: error.errors });
      }
      res.status(500).json({ error: "Failed to create form" });
    }
  });

  app.put("/api/forms/:id", async (req, res) => {
    try {
      const form = await storage.updateForm(req.params.id, req.body);
      res.json(form);
    } catch (error) {
      res.status(500).json({ error: "Failed to update form" });
    }
  });

  app.delete("/api/forms/:id", async (req, res) => {
    try {
      await storage.deleteForm(req.params.id);
      res.json({ success: true });
    } catch (error) {
      res.status(500).json({ error: "Failed to delete form" });
    }
  });

  // Duplicate form endpoint - creates a deep clone with unique name/slug
  app.post("/api/forms/:id/duplicate", async (req, res) => {
    try {
      const originalForm = await storage.getFormById(req.params.id);
      if (!originalForm) {
        return res.status(404).json({ error: "Form not found" });
      }

      // Get all existing forms to check for name/slug conflicts
      const allForms = await storage.getAllForms();
      const existingNames = new Set(allForms.map(f => f.name.toLowerCase()));
      const existingSlugs = new Set(allForms.map(f => f.slug.toLowerCase()));

      // Strip existing "- Copy" or "- Copy N" suffix from name to get base name
      const baseName = originalForm.name.replace(/ - Copy( \d+)?$/, "");
      
      // Generate unique name: "{Base} - Copy", "{Base} - Copy 2", etc.
      let newName = `${baseName} - Copy`;
      let copyNum = 1;
      while (existingNames.has(newName.toLowerCase())) {
        copyNum++;
        newName = `${baseName} - Copy ${copyNum}`;
      }

      // Strip existing "-copy" or "-copy-N" suffix from slug to get base slug
      const baseSlug = originalForm.slug.replace(/-copy(-\d+)?$/, "");
      
      // Generate unique slug: "{base}-copy", "{base}-copy-2", etc.
      let newSlug = `${baseSlug}-copy`;
      let slugNum = 1;
      while (existingSlugs.has(newSlug.toLowerCase())) {
        slugNum++;
        newSlug = `${baseSlug}-copy-${slugNum}`;
      }

      // Create new form with cloned settings (excluding IDs, stats, timestamps)
      const newFormData = {
        name: newName,
        slug: newSlug,
        clientId: originalForm.clientId,
        status: "draft" as const,
        isActive: false,
        visits: 0,
        submissions: 0,
        logoUrl: originalForm.logoUrl,
        backgroundColor: originalForm.backgroundColor,
        backgroundImage: originalForm.backgroundImage,
        primaryColor: originalForm.primaryColor,
        customImageUrl: originalForm.customImageUrl,
        brandName: originalForm.brandName,
        headline: originalForm.headline,
        subheadline: originalForm.subheadline,
        buttonText: originalForm.buttonText,
        buttonColor: originalForm.buttonColor,
        thankYouHeadline: originalForm.thankYouHeadline,
        thankYouMessage: originalForm.thankYouMessage,
        thankYouButtonText: originalForm.thankYouButtonText,
        thankYouButtonUrl: originalForm.thankYouButtonUrl,
        trackingCode: originalForm.trackingCode,
        webhookUrl: originalForm.webhookUrl,
        source: originalForm.source,
        leadPrice: originalForm.leadPrice,
      };

      const newForm = await storage.createForm(newFormData);

      // Deep clone all form elements
      const originalElements = await storage.getFormElements(originalForm.id);
      for (const element of originalElements) {
        await storage.createFormElement({
          formId: newForm.id,
          elementType: element.elementType,
          label: element.label,
          placeholder: element.placeholder,
          helpText: element.helpText,
          options: element.options ? [...element.options] : null,
          isRequired: element.isRequired,
          position: element.position,
        });
      }

      res.status(201).json(newForm);
    } catch (error) {
      console.error("Failed to duplicate form:", error);
      res.status(500).json({ error: "Failed to duplicate form" });
    }
  });

  // Test webhook endpoint - sends a sample payload so Zapier can discover fields
  app.post("/api/forms/:formId/test-webhook", async (req, res) => {
    try {
      const form = await storage.getFormById(req.params.formId);
      if (!form) {
        return res.status(404).json({ error: "Form not found" });
      }
      
      if (!form.webhookUrl) {
        return res.status(400).json({ error: "No webhook URL configured for this form" });
      }

      // Get form elements to build realistic test payload
      const formElements = await storage.getFormElements(form.id);
      
      // Map element types to canonical field names
      const fieldTypeMap: Record<string, string> = {
        full_name: "fullName",
        phone: "phone",
        zip: "zip",
        service_request: "serviceType",
        details: "details",
        email: "email",
        address: "address",
      };

      // Build fields object based on actual form elements
      const fieldsObject: Record<string, string> = {};
      const presentFields: string[] = [];
      
      for (const element of formElements) {
        const fieldName = fieldTypeMap[element.elementType] || element.elementType;
        // Generate sample values based on field type
        let sampleValue = "Sample Value";
        switch (element.elementType) {
          case "full_name": sampleValue = "Test User"; break;
          case "phone": sampleValue = "+15551234567"; break;
          case "zip": sampleValue = "12345"; break;
          case "service_request": sampleValue = "Test Service"; break;
          case "details": sampleValue = "This is a test submission for Zapier field discovery."; break;
          case "email": sampleValue = "test@example.com"; break;
          case "address": sampleValue = "123 Test Street"; break;
        }
        fieldsObject[fieldName] = sampleValue;
        presentFields.push(fieldName);
      }

      // Get client info if form is linked
      let clientToken: string | null = null;
      if (form.clientId) {
        const client = await storage.getClientById(form.clientId);
        clientToken = client?.token || null;
      }

      // Build test payload matching real submission structure
      const testPayload: Record<string, any> = {
        event: "test_submission",
        formId: form.id,
        formSlug: form.slug,
        formName: form.name,
        submissionId: "test-" + Date.now(),
        submittedAt: new Date().toISOString(),
        leadSource: form.source || "Other",
        leadPrice: String(form.leadPrice || "0"),
      };

      // Add top-level normalized fields
      if (fieldsObject.fullName) testPayload.fullName = fieldsObject.fullName;
      if (fieldsObject.phone) testPayload.phone = fieldsObject.phone;
      if (fieldsObject.zip) testPayload.zip = fieldsObject.zip;
      if (fieldsObject.serviceType) testPayload.serviceType = fieldsObject.serviceType;
      if (fieldsObject.details) testPayload.details = fieldsObject.details;

      // Add client info if available
      if (form.clientId) testPayload.clientId = form.clientId;
      if (clientToken) testPayload.clientToken = clientToken;

      // Add fields object and field arrays
      testPayload.fields = fieldsObject;
      testPayload.presentFields = presentFields;
      testPayload.missingFields = [];
      
      console.log("[Test Webhook] Sending to:", form.webhookUrl);
      console.log("[Test Webhook] Body:", JSON.stringify(testPayload));
      
      const response = await fetch(form.webhookUrl, {
        method: "POST",
        headers: { 
          "Content-Type": "application/json",
          "Accept": "application/json",
        },
        body: JSON.stringify(testPayload),
      });
      
      console.log("[Test Webhook] Response status:", response.status);
      
      if (response.ok) {
        res.json({ success: true, message: "Test webhook sent successfully", status: response.status });
      } else {
        res.status(response.status >= 400 && response.status < 500 ? 400 : 502).json({ 
          success: false, 
          error: `Webhook endpoint returned status ${response.status}`, 
          status: response.status 
        });
      }
    } catch (error) {
      console.error("Test webhook error:", error);
      res.status(500).json({ error: "Failed to send test webhook" });
    }
  });

  // Form elements operations
  app.get("/api/forms/:formId/elements", async (req, res) => {
    try {
      const elements = await storage.getFormElements(req.params.formId);
      res.json(elements);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch form elements" });
    }
  });

  app.post("/api/forms/:formId/elements", async (req, res) => {
    try {
      const elementData = { ...req.body, formId: req.params.formId };
      const element = await storage.createFormElement(elementData);
      res.status(201).json(element);
    } catch (error) {
      res.status(500).json({ error: "Failed to create form element" });
    }
  });

  app.put("/api/forms/:formId/elements/:elementId", async (req, res) => {
    try {
      const element = await storage.updateFormElement(req.params.elementId, req.body);
      res.json(element);
    } catch (error) {
      res.status(500).json({ error: "Failed to update form element" });
    }
  });

  app.delete("/api/forms/:formId/elements/:elementId", async (req, res) => {
    try {
      await storage.deleteFormElement(req.params.elementId);
      res.json({ success: true });
    } catch (error) {
      res.status(500).json({ error: "Failed to delete form element" });
    }
  });

  app.post("/api/forms/:formId/elements/reorder", async (req, res) => {
    try {
      const { elementIds } = req.body;
      await storage.reorderFormElements(req.params.formId, elementIds);
      res.json({ success: true });
    } catch (error) {
      res.status(500).json({ error: "Failed to reorder elements" });
    }
  });

  // Form submissions (public endpoint)
  app.post("/api/forms/:formId/submit", async (req, res) => {
    try {
      const form = await storage.getFormById(req.params.formId);
      if (!form) {
        return res.status(404).json({ error: "Form not found" });
      }

      const formElements = await storage.getFormElements(form.id);
      const submissionData = req.body;
      const errors: Record<string, string> = {};

      // Extract field values by element type
      let fullName = "";
      let phone = "";
      let zip = "";
      let service = "";
      let details = "";

      for (const element of formElements) {
        const value = submissionData[element.id] || "";
        
        // Validate based on element type
        if (element.elementType === "full_name") {
          fullName = value.trim();
          if (element.isRequired && !fullName) {
            errors[element.id] = "Name is required";
          }
        }

        if (element.elementType === "phone") {
          phone = value.replace(/\D/g, "");
          if (element.isRequired && !phone) {
            errors[element.id] = "Phone number is required";
          } else if (phone && (phone.length < 10 || phone.length > 11)) {
            errors[element.id] = "Please enter a valid US phone number";
          }
        }

        if (element.elementType === "zip") {
          zip = value.trim();
          if (element.isRequired && !zip) {
            errors[element.id] = "ZIP code is required";
          } else if (zip && !/^\d{5}$/.test(zip)) {
            errors[element.id] = "Please enter a valid 5-digit ZIP code";
          }
        }

        if (element.elementType === "service_request") {
          service = value;
          if (element.isRequired && !service) {
            errors[element.id] = "Please select a service";
          }
        }

        if (element.elementType === "details") {
          details = value.trim();
          if (element.isRequired && !details) {
            errors[element.id] = "Details are required";
          }
        }
      }

      // Return validation errors if any
      if (Object.keys(errors).length > 0) {
        return res.status(400).json({ error: "Validation failed", errors });
      }

      // Format phone number for storage
      const formattedPhone = phone.length === 11 && phone.startsWith("1") 
        ? `(${phone.slice(1, 4)}) ${phone.slice(4, 7)}-${phone.slice(7)}`
        : `(${phone.slice(0, 3)}) ${phone.slice(3, 6)}-${phone.slice(6)}`;

      // Create form submission record
      const submission = await storage.createFormSubmission({
        formId: form.id,
        data: JSON.stringify(req.body),
        webhookStatus: "pending",
      });

      await storage.incrementFormSubmissions(form.id);

      // Create a lead if the form is linked to a client
      if (form.clientId && fullName && phone) {
        const isMarketRate = form.isMarketRate || false;
        await storage.createLead({
          name: fullName,
          phone: formattedPhone,
          zip: zip || "00000",
          service: service || "Form Submission",
          source: form.source || "Other",
          status: "sold",
          clientId: form.clientId,
          price: isMarketRate ? "0" : (form.leadPrice || "50"),
          isMarketRate: isMarketRate,
          marketRateStatus: isMarketRate ? "pending" : "not_applicable",
          finalLeadPrice: isMarketRate ? null : (form.leadPrice || "50"),
        });
      }

      if (form.webhookUrl) {
        // Format phone to E.164 (+1XXXXXXXXXX)
        const e164Phone = phone ? `+1${phone.replace(/\D/g, "").slice(-10)}` : null;
        
        // Get client token if form is linked to a client
        let clientToken: string | null = null;
        if (form.clientId) {
          const client = await storage.getClientById(form.clientId);
          clientToken = client?.token || null;
        }

        // Build dynamic fields object with camelCase keys
        const fieldsObject: Record<string, string> = {};
        const presentFields: string[] = [];
        const missingFields: string[] = [];
        
        // Map element types to canonical field names
        const fieldTypeMap: Record<string, string> = {
          full_name: "fullName",
          phone: "phone",
          zip: "zip",
          service_request: "serviceType",
          details: "details",
          email: "email",
          address: "address",
        };

        for (const element of formElements) {
          const fieldName = fieldTypeMap[element.elementType] || element.elementType;
          const rawValue = req.body[element.id];
          
          // Safe coercion to string
          const stringValue = rawValue != null ? String(rawValue) : "";
          const trimmedValue = stringValue.trim();
          
          if (trimmedValue) {
            // Normalize values based on field type
            let normalizedValue = trimmedValue;
            if (element.elementType === "phone" && e164Phone) {
              normalizedValue = e164Phone;
            } else if (element.elementType === "zip") {
              normalizedValue = trimmedValue.slice(0, 5);
            }
            fieldsObject[fieldName] = normalizedValue;
            presentFields.push(fieldName);
          } else {
            missingFields.push(fieldName);
          }
        }

        // Build webhook payload
        const webhookPayload: Record<string, any> = {
          event: "form_submission",
          formId: form.id,
          formSlug: form.slug,
          formName: form.name,
          submissionId: submission.id,
          submittedAt: submission.createdAt,
          leadSource: form.source || "Other",
          leadPrice: String(form.leadPrice || "0"),
        };

        // Add top-level normalized fields when present
        if (fullName) webhookPayload.fullName = fullName;
        if (e164Phone) webhookPayload.phone = e164Phone;
        if (zip) webhookPayload.zip = zip.slice(0, 5);
        if (service) webhookPayload.serviceType = service;
        if (details) webhookPayload.details = details;

        // Add client info if available
        if (form.clientId) webhookPayload.clientId = form.clientId;
        if (clientToken) webhookPayload.clientToken = clientToken;

        // Add fields object and field arrays
        webhookPayload.fields = fieldsObject;
        webhookPayload.presentFields = presentFields;
        webhookPayload.missingFields = missingFields;

        sendWebhook(form.webhookUrl, webhookPayload, submission.id);
      }

      res.status(201).json({ 
        success: true, 
        submissionId: submission.id,
        thankYou: {
          headline: form.thankYouHeadline,
          message: form.thankYouMessage,
          buttonText: form.thankYouButtonText,
          buttonUrl: form.thankYouButtonUrl,
          trackingCode: form.trackingCode,
        }
      });
    } catch (error) {
      console.error("Form submission error:", error);
      res.status(500).json({ error: "Failed to submit form" });
    }
  });

  // Admin lead management endpoints
  app.patch("/api/admin/leads/:leadId", async (req, res) => {
    try {
      const { name, phone, zip, service, status, finalLeadPrice, marketRateStatus } = req.body;
      const updateData: { name?: string; phone?: string; zip?: string; service?: string; status?: string; finalLeadPrice?: string; marketRateStatus?: string; price?: string } = {};
      if (name !== undefined) updateData.name = name;
      if (phone !== undefined) updateData.phone = phone;
      if (zip !== undefined) updateData.zip = zip;
      if (service !== undefined) updateData.service = service;
      if (status !== undefined) {
        const validStatuses = ["Delivered", "Credited", "Paid"];
        if (!validStatuses.includes(status)) {
          return res.status(400).json({ error: `Invalid status. Must be one of: ${validStatuses.join(", ")}` });
        }
        updateData.status = status;
      }
      
      // Get current lead to calculate budget delta if price changes
      const currentLead = await storage.getLeadById(req.params.leadId);
      if (!currentLead) {
        return res.status(404).json({ error: "Lead not found" });
      }
      
      // Handle market rate pricing
      if (finalLeadPrice !== undefined) {
        const price = parseFloat(finalLeadPrice);
        if (isNaN(price) || price <= 0) {
          return res.status(400).json({ error: "Invalid price. Must be a positive number greater than zero." });
        }
        updateData.finalLeadPrice = String(price);
        updateData.price = String(price);
      }

      // Atomic budget adjustment: compute old vs new billable amount in a single delta
      if (currentLead.clientId && (finalLeadPrice !== undefined || (status !== undefined && (currentLead.status === "Credited" || status === "Credited")))) {
        const wasCredited = currentLead.status === "Credited";
        const isNowCredited = status !== undefined ? status === "Credited" : wasCredited;

        const oldPriceCents = currentLead.finalLeadPrice ? Math.round(parseFloat(currentLead.finalLeadPrice) * 100) : 0;
        const newPriceCents = finalLeadPrice !== undefined ? Math.round(parseFloat(finalLeadPrice) * 100) : oldPriceCents;

        const oldBillable = wasCredited ? 0 : oldPriceCents;
        const newBillable = isNowCredited ? 0 : newPriceCents;

        const deltaCents = newBillable - oldBillable;
        if (deltaCents !== 0) {
          await storage.updateClientLeadBudget(currentLead.clientId, -deltaCents);
        }
      }
      if (marketRateStatus !== undefined) {
        const validMarketStatuses = ["pending", "set", "fixed", "not_applicable"];
        if (!validMarketStatuses.includes(marketRateStatus)) {
          return res.status(400).json({ error: `Invalid market rate status. Must be one of: ${validMarketStatuses.join(", ")}` });
        }
        updateData.marketRateStatus = marketRateStatus;
      }
      
      const updated = await storage.updateLead(req.params.leadId, updateData);
      res.json(updated);
    } catch (error) {
      console.error("Update lead error:", error);
      res.status(500).json({ error: "Failed to update lead" });
    }
  });

  app.delete("/api/admin/leads/:leadId", async (req, res) => {
    try {
      await storage.deleteLead(req.params.leadId);
      res.json({ success: true });
    } catch (error) {
      console.error("Delete lead error:", error);
      res.status(500).json({ error: "Failed to delete lead" });
    }
  });

  // Admin: Monthly overview metrics
  app.get("/api/admin/overview-metrics", async (req, res) => {
    try {
      const month = (req.query.month as string) || new Date().toISOString().slice(0, 7);
      if (!/^\d{4}-\d{2}$/.test(month)) {
        return res.status(400).json({ error: "Invalid month format. Use YYYY-MM" });
      }
      const metrics = await storage.getMonthlyOverviewMetrics(month);
      res.json(metrics);
    } catch (error) {
      console.error("Overview metrics error:", error);
      res.status(500).json({ error: "Failed to fetch overview metrics" });
    }
  });

  // Admin: Monthly Financials (VA Payroll + Software Stack)
  app.get("/api/admin/monthly-financials", async (req, res) => {
    try {
      const month = (req.query.month as string) || new Date().toISOString().slice(0, 7);
      if (!/^\d{4}-\d{2}$/.test(month)) {
        return res.status(400).json({ error: "Invalid month format. Use YYYY-MM" });
      }
      const record = await storage.getMonthlyFinancials(month);
      res.json(record || { month, vaPayroll: "0", softwareStack: "0" });
    } catch (error) {
      console.error("Monthly financials fetch error:", error);
      res.status(500).json({ error: "Failed to fetch monthly financials" });
    }
  });

  app.patch("/api/admin/monthly-financials", async (req, res) => {
    try {
      const month = (req.query.month as string) || new Date().toISOString().slice(0, 7);
      if (!/^\d{4}-\d{2}$/.test(month)) {
        return res.status(400).json({ error: "Invalid month format. Use YYYY-MM" });
      }
      const { vaPayroll, softwareStack } = req.body;
      const data: { vaPayroll?: number; softwareStack?: number } = {};
      if (vaPayroll !== undefined) {
        const v = parseFloat(vaPayroll);
        if (isNaN(v) || v < 0) return res.status(400).json({ error: "vaPayroll must be a non-negative number" });
        data.vaPayroll = v;
      }
      if (softwareStack !== undefined) {
        const v = parseFloat(softwareStack);
        if (isNaN(v) || v < 0) return res.status(400).json({ error: "softwareStack must be a non-negative number" });
        data.softwareStack = v;
      }
      const record = await storage.upsertMonthlyFinancials(month, data);
      res.json(record);
    } catch (error) {
      console.error("Monthly financials update error:", error);
      res.status(500).json({ error: "Failed to update monthly financials" });
    }
  });

  // Admin: Get/Set monthly ad spend for a client
  app.get("/api/admin/monthly-ad-spend", async (req, res) => {
    try {
      const month = (req.query.month as string) || new Date().toISOString().slice(0, 7);
      const records = await storage.getAllMonthlyAdSpend(month);
      res.json(records);
    } catch (error) {
      console.error("Monthly ad spend fetch error:", error);
      res.status(500).json({ error: "Failed to fetch monthly ad spend" });
    }
  });

  app.put("/api/admin/monthly-ad-spend/:clientId", async (req, res) => {
    try {
      const { clientId } = req.params;
      const { month, amount } = req.body;
      if (!month || !/^\d{4}-\d{2}$/.test(month)) {
        return res.status(400).json({ error: "Invalid month format. Use YYYY-MM" });
      }
      const parsedAmount = parseFloat(amount);
      if (isNaN(parsedAmount) || parsedAmount < 0) {
        return res.status(400).json({ error: "Amount must be a non-negative number" });
      }
      const record = await storage.upsertMonthlyAdSpend(clientId, month, parsedAmount);
      res.json(record);
    } catch (error) {
      console.error("Monthly ad spend update error:", error);
      res.status(500).json({ error: "Failed to update monthly ad spend" });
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
      console.log("[client-submissions] Received payload keys:", Object.keys(req.body));
      const validatedData = insertClientSubmissionSchema.parse(req.body);
      const ipAddress = (req.headers["x-forwarded-for"] as string)?.split(",")[0]?.trim() || req.socket.remoteAddress || null;
      const userAgent = req.headers["user-agent"] || null;
      const submission = await storage.createClientSubmission({ ...validatedData, ipAddress, userAgent });
      console.log("[client-submissions] Created submission:", submission.id);
      res.status(201).json(submission);
    } catch (error: any) {
      console.error("[client-submissions] Error:", error);
      console.error("[client-submissions] Error stack:", error?.stack);
      if (error instanceof z.ZodError) {
        console.error("[client-submissions] Validation errors:", error.errors);
        return res.status(400).json({ message: "Invalid submission data", details: error.errors });
      }
      const errorMessage = error?.message || error?.toString() || "Unknown error";
      console.error("[client-submissions] Returning error message:", errorMessage);
      res.status(500).json({ message: errorMessage });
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

  app.post("/api/client-submissions/:id/approve", async (req, res) => {
    try {
      const client = await storage.approveClientSubmission(req.params.id);
      res.json({ success: true, client });
    } catch (error) {
      console.error("Approve client error:", error);
      res.status(500).json({ error: "Failed to approve client submission" });
    }
  });

  // External Lead Integrations (Admin)
  app.get("/api/external-integrations", async (_req, res) => {
    try {
      const integrations = await storage.getAllExternalIntegrations();
      res.json(integrations);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch external integrations" });
    }
  });

  app.get("/api/external-integrations/:id", async (req, res) => {
    try {
      const integration = await storage.getExternalIntegrationById(req.params.id);
      if (!integration) {
        return res.status(404).json({ error: "Integration not found" });
      }
      res.json(integration);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch integration" });
    }
  });

  app.post("/api/external-integrations", async (req, res) => {
    try {
      const validatedData = insertExternalIntegrationSchema.parse(req.body);
      const integration = await storage.createExternalIntegration(validatedData);
      res.status(201).json(integration);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ error: "Invalid integration data", details: error.errors });
      }
      res.status(500).json({ error: "Failed to create integration" });
    }
  });

  app.patch("/api/external-integrations/:id", async (req, res) => {
    try {
      const { webhookToken, id, createdAt, updatedAt, leadsReceived, ...allowedFields } = req.body;
      const integration = await storage.updateExternalIntegration(req.params.id, allowedFields);
      res.json(integration);
    } catch (error) {
      res.status(500).json({ error: "Failed to update integration" });
    }
  });

  app.delete("/api/external-integrations/:id", async (req, res) => {
    try {
      await storage.deleteExternalIntegration(req.params.id);
      res.json({ success: true });
    } catch (error) {
      res.status(500).json({ error: "Failed to delete integration" });
    }
  });

  // Save field mapping for external integration
  app.post("/api/external-integrations/:id/mapping", async (req, res) => {
    try {
      const { mapping } = req.body;
      if (!mapping) {
        return res.status(400).json({ error: "Mapping is required" });
      }
      const integration = await storage.saveFieldMapping(req.params.id, mapping);
      res.json(integration);
    } catch (error) {
      res.status(500).json({ error: "Failed to save field mapping" });
    }
  });

  // External Leads Webhook (for Zapier to send Facebook/TikTok leads)
  app.post("/api/external-leads/:token", async (req, res) => {
    try {
      const { token } = req.params;
      const isTestMode = req.query.test === "true";
      
      console.log(`[External Lead] Webhook received - Token: ${token}, TestMode: ${isTestMode}, Body keys: ${Object.keys(req.body || {}).join(", ")}`);
      
      const integration = await storage.getExternalIntegrationByToken(token);
      
      if (!integration) {
        console.log(`[External Lead] Integration not found for token: ${token}`);
        return res.status(404).json({ error: "Integration not found" });
      }
      
      console.log(`[External Lead] Found integration: ${integration.id} (${integration.name})`);
      
      // For test mode, we capture the payload regardless of active status
      if (isTestMode) {
        console.log(`[External Lead] Saving test payload for integration ${integration.id}...`);
        const updated = await storage.saveTestPayload(integration.id, req.body);
        console.log(`[External Lead] Test webhook captured for integration ${integration.id}, lastTestAt: ${updated.lastTestAt}`);
        return res.status(200).json({ 
          success: true, 
          mode: "test",
          message: "Test webhook captured successfully",
          payload: req.body,
          timestamp: updated.lastTestAt
        });
      }
      
      if (!integration.isActive) {
        return res.status(403).json({ error: "Integration is disabled" });
      }

      // Helper to try common field names as fallback
      const tryCommonFields = (body: Record<string, any>) => ({
        name: body.name || body.Name || body.fullName || body.full_name || body.FullName ||
              `${body.firstName || body.first_name || body.FirstName || ""} ${body.lastName || body.last_name || body.LastName || ""}`.trim() || "",
        phone: body.phone || body.Phone || body.phoneNumber || body.phone_number || body.PhoneNumber || "",
        zip: body.zip || body.ZIP || body.zipCode || body.zip_code || body.ZipCode || body.postalCode || body.postal_code || "",
        service: body.service || body.Service || body.serviceType || body.service_type || body.ServiceType || body.details || ""
      });

      // Apply field mapping if configured
      let name = "", phone = "", zip = "", service = "";
      
      if (integration.fieldMapping) {
        const mapping = JSON.parse(integration.fieldMapping);
        name = extractFieldValue(req.body, mapping.name) || "";
        phone = extractFieldValue(req.body, mapping.phone) || "";
        zip = extractFieldValue(req.body, mapping.zip) || "";
        service = extractFieldValue(req.body, mapping.service) || "";
        
        // Handle firstName + lastName combination
        if (mapping.firstName && mapping.lastName) {
          const firstName = extractFieldValue(req.body, mapping.firstName) || "";
          const lastName = extractFieldValue(req.body, mapping.lastName) || "";
          if (firstName || lastName) {
            name = `${firstName} ${lastName}`.trim();
          }
        }
        
        // Fallback to common field names if mapping didn't extract values
        const fallback = tryCommonFields(req.body);
        if (!name) name = fallback.name;
        if (!phone) phone = fallback.phone;
        if (!zip) zip = fallback.zip;
        if (!service) service = fallback.service;
      } else {
        // No mapping configured: try common field names
        const fallback = tryCommonFields(req.body);
        name = fallback.name;
        phone = fallback.phone;
        zip = fallback.zip;
        service = fallback.service;
      }
      
      // Normalize phone to E.164 format
      const normalizedPhone = normalizePhone(phone);
      const normalizedZip = (zip || "").toString().replace(/\D/g, "").slice(0, 5);
      
      // Create the lead with the integration's client and platform
      const isMarketRate = integration.isMarketRate || false;
      const leadData = {
        name: name || "Unknown",
        phone: normalizedPhone || "Unknown",
        zip: normalizedZip || "00000",
        service: service || "Unknown",
        source: integration.platform, // Facebook or TikTok
        status: "sold", // Already assigned to client
        clientId: integration.clientId,
        price: isMarketRate ? "0" : integration.leadPrice,
        isMarketRate: isMarketRate,
        marketRateStatus: isMarketRate ? "pending" : "not_applicable",
        finalLeadPrice: isMarketRate ? null : integration.leadPrice,
      };
      
      const lead = await storage.createLead(leadData);
      
      // Increment the leads received counter
      await storage.incrementIntegrationLeads(integration.id);
      
      console.log(`[External Lead] Received ${integration.platform} lead for client ${integration.clientId}:`, lead.id);
      
      res.status(201).json({ 
        success: true, 
        leadId: lead.id,
        message: "Lead received successfully" 
      });
    } catch (error) {
      console.error("[External Lead] Error:", error);
      res.status(500).json({ error: "Failed to process external lead" });
    }
  });

  // Register object storage routes for file uploads
  registerObjectStorageRoutes(app);

  // Logo upload endpoint with JPEG validation and 1MB limit
  app.post("/api/uploads/logo", async (req, res) => {
    try {
      const { name, size, contentType } = req.body;

      // Validate JPEG only
      const validTypes = ["image/jpeg", "image/jpg"];
      if (!validTypes.includes(contentType)) {
        return res.status(400).json({ 
          error: "Invalid file type. Only JPEG images (.jpg, .jpeg) are allowed." 
        });
      }

      // Validate 1MB max
      const maxSize = 1 * 1024 * 1024; // 1MB
      if (size > maxSize) {
        return res.status(400).json({ 
          error: "File too large. Maximum size is 1MB." 
        });
      }

      // Use the object storage service to get upload URL
      const { ObjectStorageService } = await import("./replit_integrations/object_storage");
      const objectStorageService = new ObjectStorageService();
      const uploadURL = await objectStorageService.getObjectEntityUploadURL();
      const objectPath = objectStorageService.normalizeObjectEntityPath(uploadURL);

      res.json({
        uploadURL,
        objectPath,
        metadata: { name, size, contentType },
      });
    } catch (error) {
      console.error("Error generating logo upload URL:", error);
      res.status(500).json({ error: "Failed to generate upload URL" });
    }
  });

  // Video upload for landing pages (VSL videos)
  app.post("/api/uploads/video", async (req, res) => {
    try {
      const { name, size, contentType } = req.body;

      // Validate video types (mp4, mov)
      const validTypes = ["video/mp4", "video/quicktime"];
      if (!validTypes.includes(contentType)) {
        return res.status(400).json({ 
          error: "Invalid file type. Only MP4 and MOV videos are allowed." 
        });
      }

      // Validate 200MB max
      const maxSize = 200 * 1024 * 1024; // 200MB
      if (size > maxSize) {
        return res.status(400).json({ 
          error: "File too large. Maximum size is 200MB." 
        });
      }

      // Use the object storage service to get upload URL
      const { ObjectStorageService } = await import("./replit_integrations/object_storage");
      const objectStorageService = new ObjectStorageService();
      const uploadURL = await objectStorageService.getObjectEntityUploadURL();
      const objectPath = objectStorageService.normalizeObjectEntityPath(uploadURL);

      res.json({
        uploadURL,
        objectPath,
        metadata: { name, size, contentType },
      });
    } catch (error) {
      console.error("Error generating video upload URL:", error);
      res.status(500).json({ error: "Failed to generate upload URL" });
    }
  });

  // App Settings routes
  app.get("/api/settings/:key", async (req, res) => {
    try {
      const value = await storage.getAppSetting(req.params.key);
      res.json({ key: req.params.key, value });
    } catch (error: any) {
      console.error("[Settings] GET error:", error?.message || error);
      res.status(500).json({ error: "Failed to fetch setting", message: error?.message });
    }
  });

  app.put("/api/settings/:key", async (req, res) => {
    try {
      const { value } = req.body;
      if (value !== undefined && typeof value !== "string") {
        return res.status(400).json({ error: "Value must be a string" });
      }
      await storage.setAppSetting(req.params.key, value ?? "");
      res.json({ success: true, key: req.params.key, value: value ?? "" });
    } catch (error: any) {
      console.error("[Settings] PUT error:", error?.message || error);
      res.status(500).json({ error: "Failed to save setting", message: error?.message });
    }
  });

  // Demo Request endpoints (Book a Demo form)
  app.get("/api/demo-requests", async (req, res) => {
    try {
      const query = req.query.q as string || "";
      const page = parseInt(req.query.page as string) || 1;
      const pageSize = parseInt(req.query.pageSize as string) || 20;
      
      const result = await storage.searchDemoRequests(query, page, pageSize);
      res.json(result);
    } catch (error) {
      console.error("Failed to fetch demo requests:", error);
      res.status(500).json({ error: "Failed to fetch demo requests" });
    }
  });

  app.delete("/api/demo-requests/:id", async (req, res) => {
    try {
      await storage.deleteDemoRequest(req.params.id);
      res.json({ success: true });
    } catch (error) {
      console.error("Failed to delete demo request:", error);
      res.status(500).json({ error: "Failed to delete demo request" });
    }
  });

  app.post("/api/public/demo-request", async (req, res) => {
    try {
      const { fullName, businessName, phone, email, serviceType, website, notes } = req.body;
      
      // Validate required fields
      if (!fullName?.trim()) {
        return res.status(400).json({ error: "Full name is required" });
      }
      if (!businessName?.trim()) {
        return res.status(400).json({ error: "Business name is required" });
      }
      if (!phone?.trim()) {
        return res.status(400).json({ error: "Phone is required" });
      }
      if (!email?.trim()) {
        return res.status(400).json({ error: "Email is required" });
      }
      if (!serviceType?.trim()) {
        return res.status(400).json({ error: "Service type is required" });
      }

      // Normalize phone
      const normalizedPhone = normalizePhone(phone.trim());

      const request = await storage.createDemoRequest({
        fullName: fullName.trim(),
        businessName: businessName.trim(),
        phone: normalizedPhone,
        email: email.trim(),
        serviceType: serviceType.trim(),
        website: website?.trim() || null,
        notes: notes?.trim() || null,
        userAgent: req.headers["user-agent"] || null,
        status: "new",
      });

      res.status(201).json({ ok: true, id: request.id });
    } catch (error: any) {
      console.error("Demo request error:", error);
      res.status(500).json({ error: error?.message || "Failed to submit demo request" });
    }
  });

  // ============================================
  // GAMIFY MODULE - Isolated Sales Leaderboard API
  // ============================================

  // Admin: Get all leaderboards
  app.get("/api/gamify/admin/leaderboards", async (_req, res) => {
    try {
      const leaderboards = await storage.getAllGamifyLeaderboards();
      res.json(leaderboards);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch leaderboards" });
    }
  });

  // Admin: Create leaderboard
  app.post("/api/gamify/admin/leaderboards", async (req, res) => {
    try {
      const { name } = req.body;
      if (!name?.trim()) {
        return res.status(400).json({ error: "Name is required" });
      }

      // Generate unique slug
      const baseSlug = slugify(name.trim());
      let slug = baseSlug;
      let counter = 1;
      
      while (await storage.getGamifyLeaderboardBySlug(slug)) {
        counter++;
        slug = `${baseSlug}-${counter}`;
      }

      const leaderboard = await storage.createGamifyLeaderboard({
        name: name.trim(),
        slug,
        isActive: true,
      });

      res.status(201).json(leaderboard);
    } catch (error) {
      console.error("Create leaderboard error:", error);
      res.status(500).json({ error: "Failed to create leaderboard" });
    }
  });

  // Admin: Delete leaderboard (soft delete)
  app.delete("/api/gamify/admin/leaderboards/:id", async (req, res) => {
    try {
      await storage.deleteGamifyLeaderboard(req.params.id);
      res.json({ success: true });
    } catch (error) {
      res.status(500).json({ error: "Failed to delete leaderboard" });
    }
  });

  // Public: Get leaderboard summary by slug
  app.get("/api/gamify/public/by-slug/:slug/summary", async (req, res) => {
    try {
      const { slug } = req.params;
      const monthKeyParam = req.query.month_key as string | undefined;

      const leaderboard = await storage.getGamifyLeaderboardBySlug(slug);
      if (!leaderboard) {
        return res.status(404).json({ error: "Leaderboard not found" });
      }

      // Get available months
      const availableMonths = await storage.getAvailableMonths(leaderboard.id);
      
      // Default to current month
      const currentMonthKey = new Date().toISOString().slice(0, 7);
      const selectedMonthKey = monthKeyParam && /^\d{4}-\d{2}$/.test(monthKeyParam) 
        ? monthKeyParam 
        : (availableMonths[0] || currentMonthKey);

      // Get salespeople
      const salespeople = await storage.getSalespeopleByLeaderboard(leaderboard.id);
      
      // Get sales for selected month
      const sales = await storage.getSalesByLeaderboardAndMonth(leaderboard.id, selectedMonthKey);

      // Calculate totals per salesperson
      const salesTotals: Record<string, number> = {};
      salespeople.forEach(sp => { salesTotals[sp.id] = 0; });
      sales.forEach(sale => {
        if (salesTotals[sale.salespersonId] !== undefined) {
          salesTotals[sale.salespersonId] += sale.dealValueCents;
        }
      });

      // Build ranked list
      const ranked = salespeople.map(sp => ({
        salesperson_id: sp.id,
        name: sp.displayName,
        total_cents: salesTotals[sp.id] || 0,
      })).sort((a, b) => b.total_cents - a.total_cents);

      // Top 3
      const top3 = ranked.slice(0, 3);

      // Company total
      const companyTotalCents = ranked.reduce((sum, r) => sum + r.total_cents, 0);

      // Format sales for closes table
      const formattedSales = sales.map(sale => {
        const sp = salespeople.find(s => s.id === sale.salespersonId);
        return {
          id: sale.id,
          prospect_name: sale.prospectName,
          deal_value_cents: sale.dealValueCents,
          salesperson_id: sale.salespersonId,
          salesperson_name: sp?.displayName || "Unknown",
          created_at: sale.createdAt,
        };
      });

      // Calculate daily totals for chart
      const [year, month] = selectedMonthKey.split("-").map(Number);
      const daysInMonth = new Date(year, month, 0).getDate();
      const dailyTotals: { date: string; total_cents: number }[] = [];
      for (let d = 1; d <= daysInMonth; d++) {
        const dateStr = `${selectedMonthKey}-${String(d).padStart(2, "0")}`;
        dailyTotals.push({ date: dateStr, total_cents: 0 });
      }
      sales.forEach(sale => {
        const saleDate = new Date(sale.createdAt).toISOString().slice(0, 10);
        const dayEntry = dailyTotals.find(dt => dt.date === saleDate);
        if (dayEntry) {
          dayEntry.total_cents += sale.dealValueCents;
        }
      });

      // Calculate pie chart data (sales share by salesperson)
      const pieChartData = ranked
        .filter(r => r.total_cents > 0)
        .map(r => ({
          name: r.name,
          value: r.total_cents,
          percentage: companyTotalCents > 0 ? Math.round((r.total_cents / companyTotalCents) * 100) : 0,
        }));

      res.json({
        leaderboard: { id: leaderboard.id, name: leaderboard.name, slug: leaderboard.slug },
        available_months: availableMonths.length > 0 ? availableMonths : [currentMonthKey],
        selected_month_key: selectedMonthKey,
        totals: { company_total_cents: companyTotalCents },
        top3,
        ranked,
        salespeople: salespeople.map(sp => ({ id: sp.id, display_name: sp.displayName, is_active: sp.isActive })),
        sales: formattedSales,
        daily_totals: dailyTotals,
        pie_chart_data: pieChartData,
      });
    } catch (error) {
      console.error("Get leaderboard summary error:", error);
      res.status(500).json({ error: "Failed to fetch leaderboard" });
    }
  });

  // Public: Create sale
  app.post("/api/gamify/public/by-slug/:slug/sales", async (req, res) => {
    try {
      const { slug } = req.params;
      const { prospect_name, deal_value_dollars, salesperson_id } = req.body;

      const leaderboard = await storage.getGamifyLeaderboardBySlug(slug);
      if (!leaderboard) {
        return res.status(404).json({ error: "Leaderboard not found" });
      }

      // Validate inputs
      if (!prospect_name?.trim()) {
        return res.status(400).json({ error: "Prospect name is required" });
      }
      if (typeof deal_value_dollars !== "number" || deal_value_dollars < 0) {
        return res.status(400).json({ error: "Valid deal value is required" });
      }
      if (deal_value_dollars > 1000000) {
        return res.status(400).json({ error: "Deal value cannot exceed $1,000,000" });
      }
      if (!salesperson_id) {
        return res.status(400).json({ error: "Salesperson is required" });
      }

      // Verify salesperson belongs to this leaderboard
      const salespeople = await storage.getSalespeopleByLeaderboard(leaderboard.id);
      if (!salespeople.find(sp => sp.id === salesperson_id)) {
        return res.status(400).json({ error: "Invalid salesperson for this leaderboard" });
      }

      // Convert to cents
      const dealValueCents = Math.round(deal_value_dollars * 100);
      const monthKey = new Date().toISOString().slice(0, 7);

      const sale = await storage.createSale({
        leaderboardId: leaderboard.id,
        salespersonId: salesperson_id,
        prospectName: prospect_name.trim(),
        dealValueCents,
        monthKey,
      });

      res.status(201).json(sale);
    } catch (error) {
      console.error("Create sale error:", error);
      res.status(500).json({ error: "Failed to create sale" });
    }
  });

  // Public: Update sale
  app.patch("/api/gamify/public/sales/:id", async (req, res) => {
    try {
      const { prospect_name, deal_value_dollars, salesperson_id } = req.body;
      
      // Validate inputs
      if (prospect_name !== undefined && !prospect_name?.trim()) {
        return res.status(400).json({ error: "Prospect name cannot be empty" });
      }
      if (deal_value_dollars !== undefined) {
        if (typeof deal_value_dollars !== "number" || deal_value_dollars < 0) {
          return res.status(400).json({ error: "Valid deal value is required" });
        }
        if (deal_value_dollars > 1000000) {
          return res.status(400).json({ error: "Deal value cannot exceed $1,000,000" });
        }
      }

      const updates: { prospectName?: string; dealValueCents?: number; salespersonId?: string } = {};
      if (prospect_name !== undefined) updates.prospectName = prospect_name.trim();
      if (deal_value_dollars !== undefined) updates.dealValueCents = Math.round(deal_value_dollars * 100);
      if (salesperson_id !== undefined) updates.salespersonId = salesperson_id;

      const sale = await storage.updateSale(req.params.id, updates);
      res.json(sale);
    } catch (error) {
      console.error("Update sale error:", error);
      res.status(500).json({ error: "Failed to update sale" });
    }
  });

  // Public: Delete sale
  app.delete("/api/gamify/public/sales/:id", async (req, res) => {
    try {
      await storage.deleteSale(req.params.id);
      res.json({ success: true });
    } catch (error) {
      res.status(500).json({ error: "Failed to delete sale" });
    }
  });

  // Public: Create salesperson
  app.post("/api/gamify/public/by-slug/:slug/salespeople", async (req, res) => {
    try {
      const { slug } = req.params;
      const { display_name } = req.body;

      const leaderboard = await storage.getGamifyLeaderboardBySlug(slug);
      if (!leaderboard) {
        return res.status(404).json({ error: "Leaderboard not found" });
      }

      if (!display_name?.trim()) {
        return res.status(400).json({ error: "Display name is required" });
      }

      const salesperson = await storage.createSalesperson({
        leaderboardId: leaderboard.id,
        displayName: display_name.trim(),
        isActive: true,
      });

      res.status(201).json(salesperson);
    } catch (error) {
      console.error("Create salesperson error:", error);
      res.status(500).json({ error: "Failed to create salesperson" });
    }
  });

  // Public: Delete salesperson (soft delete)
  app.delete("/api/gamify/public/salespeople/:id", async (req, res) => {
    try {
      await storage.deleteSalesperson(req.params.id);
      res.json({ success: true });
    } catch (error) {
      res.status(500).json({ error: "Failed to delete salesperson" });
    }
  });

  // ============================================
  // PROPOSALS MODULE (Isolated)
  // ============================================

  // Serve proposal PDF for inline viewing (Chrome-safe)
  app.get("/api/proposals/:id/pdf", async (req, res) => {
    try {
      const proposal = await storage.getProposalById(req.params.id);
      if (!proposal) {
        return res.status(404).json({ error: "Proposal not found" });
      }

      const proposalObjectStorage = new ObjectStorageService();
      const objectFile = await proposalObjectStorage.getObjectEntityFile(proposal.pdfStorageKey);
      
      // Set headers for inline PDF display (Chrome-safe)
      res.set({
        "Content-Type": "application/pdf",
        "Content-Disposition": `inline; filename="${proposal.pdfFilename}"`,
        "X-Content-Type-Options": "nosniff",
      });

      // Stream the file
      const stream = objectFile.createReadStream();
      stream.on("error", (err: Error) => {
        console.error("PDF stream error:", err);
        if (!res.headersSent) {
          res.status(500).json({ error: "Error streaming PDF" });
        }
      });
      stream.pipe(res);
    } catch (error) {
      console.error("Error serving proposal PDF:", error);
      res.status(500).json({ error: "Failed to serve PDF" });
    }
  });

  // Config: Get app base URL for proposals
  app.get("/api/proposals/config/base-url", (req, res) => {
    const publicAppUrl = process.env.PUBLIC_APP_URL;
    if (publicAppUrl) {
      res.json({ baseUrl: publicAppUrl.replace(/\/$/, "") });
    } else {
      const protocol = req.headers["x-forwarded-proto"] || req.protocol || "https";
      const host = req.headers["x-forwarded-host"] || req.headers.host || req.hostname;
      res.json({ baseUrl: `${protocol}://${host}` });
    }
  });

  // Admin: List all proposals
  app.get("/api/proposals", async (_req, res) => {
    try {
      const proposals = await storage.getAllProposals();
      res.json(proposals);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch proposals" });
    }
  });

  // Admin: Get proposal by ID
  app.get("/api/proposals/:id", async (req, res) => {
    try {
      const proposal = await storage.getProposalById(req.params.id);
      if (!proposal) {
        return res.status(404).json({ error: "Proposal not found" });
      }
      res.json(proposal);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch proposal" });
    }
  });

  // Admin: Create proposal
  app.post("/api/proposals", async (req, res) => {
    try {
      const { name, pdfStorageKey, pdfFilename, pdfSha256, redirectUrl, internalNotes } = req.body;

      if (!name?.trim()) {
        return res.status(400).json({ error: "Name is required" });
      }
      if (!pdfStorageKey) {
        return res.status(400).json({ error: "PDF storage key is required" });
      }
      if (!pdfFilename) {
        return res.status(400).json({ error: "PDF filename is required" });
      }
      if (!pdfSha256) {
        return res.status(400).json({ error: "PDF hash is required" });
      }
      if (!redirectUrl?.trim()) {
        return res.status(400).json({ error: "Redirect URL is required" });
      }

      // Generate unique slug
      let slug = slugify(name.trim());
      const existingProposal = await storage.getProposalBySlug(slug);
      if (existingProposal) {
        slug = `${slug}-${Date.now().toString(36)}`;
      }

      const proposal = await storage.createProposal({
        name: name.trim(),
        slug,
        pdfStorageKey,
        pdfFilename,
        pdfSha256,
        redirectUrl: redirectUrl.trim(),
        internalNotes: internalNotes || null,
      });

      res.status(201).json(proposal);
    } catch (error) {
      console.error("Create proposal error:", error);
      res.status(500).json({ error: "Failed to create proposal" });
    }
  });

  // Admin: Delete proposal (soft delete)
  app.delete("/api/proposals/:id", async (req, res) => {
    try {
      await storage.softDeleteProposal(req.params.id);
      res.json({ success: true });
    } catch (error) {
      res.status(500).json({ error: "Failed to delete proposal" });
    }
  });

  // Admin: Get proposal submissions
  app.get("/api/proposals/:id/submissions", async (req, res) => {
    try {
      const submissions = await storage.getProposalSubmissions(req.params.id);
      res.json(submissions);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch submissions" });
    }
  });

  // Public: Get proposal by slug
  app.get("/api/proposals/public/by-slug/:slug", async (req, res) => {
    try {
      const proposal = await storage.getProposalBySlug(req.params.slug);
      if (!proposal || proposal.deletedAt) {
        return res.status(404).json({ error: "Proposal not found" });
      }
      res.json({
        id: proposal.id,
        name: proposal.name,
        slug: proposal.slug,
        pdfStorageKey: proposal.pdfStorageKey,
        pdfFilename: proposal.pdfFilename,
        redirectUrl: proposal.redirectUrl,
      });
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch proposal" });
    }
  });

  // Public: Sign proposal
  app.post("/api/proposals/public/:id/sign", async (req, res) => {
    try {
      const { signerName, signerDate, signatureImageStorageKey, signaturePointsJson } = req.body;

      if (!signerName?.trim()) {
        return res.status(400).json({ error: "Signer name is required" });
      }
      if (!signerDate) {
        return res.status(400).json({ error: "Signer date is required" });
      }
      if (!signatureImageStorageKey) {
        return res.status(400).json({ error: "Signature image is required" });
      }

      const proposal = await storage.getProposalById(req.params.id);
      if (!proposal || proposal.deletedAt) {
        return res.status(404).json({ error: "Proposal not found" });
      }

      // Capture audit trail
      const ipAddress = (req.headers["x-forwarded-for"] as string)?.split(",")[0] || req.socket.remoteAddress || null;
      const userAgent = req.headers["user-agent"] || null;
      const referrer = req.headers["referer"] || null;
      const acceptLanguage = req.headers["accept-language"] || null;
      const signedAt = new Date();

      const submission = await storage.createProposalSubmission({
        proposalId: proposal.id,
        signerName: signerName.trim(),
        signerDate,
        signatureImageStorageKey,
        signaturePointsJson: signaturePointsJson || null,
        ipAddress,
        userAgent,
        referrer,
        acceptLanguage,
        signedPdfStorageKey: null,
        pdfSha256AtSigning: proposal.pdfSha256,
        redirectUrlAtSigning: proposal.redirectUrl,
      });

      // Generate signed PDF asynchronously (don't block response)
      generateSignedPdf(
        proposal.pdfStorageKey,
        signerName.trim(),
        signerDate,
        signatureImageStorageKey,
        signedAt,
        ipAddress
      ).then(async ({ signedPdfStorageKey }) => {
        await storage.updateProposalSubmissionSignedPdf(submission.id, signedPdfStorageKey);
        console.log(`[Proposal] Signed PDF generated for submission ${submission.id}`);
      }).catch((err) => {
        console.error(`[Proposal] Failed to generate signed PDF for submission ${submission.id}:`, err);
      });

      res.status(201).json({
        submissionId: submission.id,
        redirectUrl: proposal.redirectUrl,
      });
    } catch (error) {
      console.error("Sign proposal error:", error);
      res.status(500).json({ error: "Failed to sign proposal" });
    }
  });

  // ============================================
  // INTERNAL LANDING PAGES MODULE (Isolated)
  // ============================================

  // Admin: Get all internal landing pages
  app.get("/api/internal-landing/pages", async (_req, res) => {
    try {
      const pages = await storage.getAllInternalLandingPages();
      res.json(pages);
    } catch (error) {
      console.error("Get internal landing pages error:", error);
      res.status(500).json({ error: "Failed to fetch landing pages" });
    }
  });

  // Admin: Get single internal landing page
  app.get("/api/internal-landing/pages/:id", async (req, res) => {
    try {
      const page = await storage.getInternalLandingPageById(req.params.id);
      if (!page) {
        return res.status(404).json({ error: "Landing page not found" });
      }
      res.json(page);
    } catch (error) {
      console.error("Get internal landing page error:", error);
      res.status(500).json({ error: "Failed to fetch landing page" });
    }
  });

  // Admin: Create internal landing page
  app.post("/api/internal-landing/pages", async (req, res) => {
    try {
      const { name, slug } = req.body;
      if (!name || !slug) {
        return res.status(400).json({ error: "Name and slug are required" });
      }
      const existing = await storage.getInternalLandingPageBySlug(slug);
      if (existing) {
        return res.status(400).json({ error: "Slug already exists" });
      }
      const page = await storage.createInternalLandingPage({
        name,
        slug,
        status: "draft",
        heroVideoType: "url",
        heroVideoUrl: null,
        heroVideoFilePath: null,
        heroPosterUrl: null,
        copyJson: JSON.stringify({
          page1Headline: "See If You Qualify",
          page2Headline: "You Qualify! We'd love to help you get leads!",
          disqualifyMessage: "Not a fit just yet — but keep us in mind as you grow!",
          successMessage: "Submitted! Our team will be in touch with you via text shortly!",
          mainHeadline: "LOCK IN $95 Leads BEFORE",
          mainSubheadline: "Wed | Jan 21",
          ctaText: "EXPIRES SOON | SEE IF YOU QUALIFY"
        }),
        configJson: JSON.stringify({
          revenueOptions: [
            { value: "1-15k", label: "$1K - $15K/mo", qualifies: false },
            { value: "15-50k", label: "$15K - $50K/mo", qualifies: true },
            { value: "50-100k", label: "$50K - $100K/mo", qualifies: true },
            { value: "100k+", label: "$100K+/mo", qualifies: true }
          ],
          nicheChips: ["Hardscaping", "Turf", "Pavers/Patios", "Landscape Lighting", "Sod", "Irrigation"]
        }),
        metaPixelId: null,
        trackingPixelUrl: null,
      });
      res.status(201).json(page);
    } catch (error) {
      console.error("Create internal landing page error:", error);
      res.status(500).json({ error: "Failed to create landing page" });
    }
  });

  // Admin: Update internal landing page
  app.put("/api/internal-landing/pages/:id", async (req, res) => {
    try {
      const page = await storage.getInternalLandingPageById(req.params.id);
      if (!page) {
        return res.status(404).json({ error: "Landing page not found" });
      }
      const updates: any = {};
      const allowedFields = ["name", "slug", "status", "heroVideoType", "heroVideoUrl", "heroVideoFilePath", "heroPosterUrl", "copyJson", "configJson", "metaPixelId", "trackingPixelUrl", "webhookEnabled", "webhookUrl", "webhookSecret", "webhookHeaders"];
      for (const field of allowedFields) {
        if (req.body[field] !== undefined) {
          updates[field] = req.body[field];
        }
      }
      if (updates.slug && updates.slug !== page.slug) {
        const existing = await storage.getInternalLandingPageBySlug(updates.slug);
        if (existing) {
          return res.status(400).json({ error: "Slug already exists" });
        }
      }
      const updated = await storage.updateInternalLandingPage(req.params.id, updates);
      res.json(updated);
    } catch (error) {
      console.error("Update internal landing page error:", error);
      res.status(500).json({ error: "Failed to update landing page" });
    }
  });

  // Admin: Delete internal landing page
  app.delete("/api/internal-landing/pages/:id", async (req, res) => {
    try {
      await storage.deleteInternalLandingPage(req.params.id);
      res.json({ success: true });
    } catch (error) {
      console.error("Delete internal landing page error:", error);
      res.status(500).json({ error: "Failed to delete landing page" });
    }
  });

  // Admin: Get submissions for a landing page
  app.get("/api/internal-landing/pages/:id/submissions", async (req, res) => {
    try {
      const submissions = await storage.getInternalLandingSubmissions(req.params.id);
      res.json(submissions);
    } catch (error) {
      console.error("Get internal landing submissions error:", error);
      res.status(500).json({ error: "Failed to fetch submissions" });
    }
  });

  // Admin: Get webhook attempts for a landing page
  app.get("/api/internal-landing/pages/:id/webhook-attempts", async (req, res) => {
    try {
      const attempts = await storage.getWebhookAttempts(req.params.id, 10);
      res.json(attempts);
    } catch (error) {
      console.error("Get webhook attempts error:", error);
      res.status(500).json({ error: "Failed to fetch webhook attempts" });
    }
  });

  // Admin: Send test webhook for a landing page
  app.post("/api/internal-landing/pages/:id/test-webhook", async (req, res) => {
    try {
      const page = await storage.getInternalLandingPageById(req.params.id);
      if (!page) {
        return res.status(404).json({ error: "Landing page not found" });
      }
      if (!page.webhookUrl) {
        return res.status(400).json({ error: "No webhook URL configured" });
      }

      const { sendLandingPageWebhook } = await import("./webhookSender");
      const result = await sendLandingPageWebhook(page, {
        id: "test",
        name: "Test User",
        phone: "+15551234567",
        phoneRaw: "555-123-4567",
        services: "Test Service",
        monthlyRevenueRange: "$50K - $100K/mo",
        qualified: true,
        createdAt: new Date().toISOString(),
      }, true);

      // Log the attempt
      await storage.createWebhookAttempt({
        landingPageId: page.id,
        targetUrl: page.webhookUrl,
        success: result.success,
        statusCode: result.statusCode,
        responseSnippet: result.responseSnippet,
        errorMessage: result.errorMessage,
        isTest: true,
      });

      res.json(result);
    } catch (error: any) {
      console.error("Send test webhook error:", error);
      res.status(500).json({ error: error.message || "Failed to send test webhook" });
    }
  });

  // Admin: Get all internal landing submissions (for Internal Leads tab)
  app.get("/api/internal-landing/submissions", async (_req, res) => {
    try {
      const submissions = await storage.getAllInternalLandingSubmissions();
      res.json(submissions);
    } catch (error) {
      console.error("Get all internal landing submissions error:", error);
      res.status(500).json({ error: "Failed to fetch submissions" });
    }
  });

  // Public: Get landing page by slug (no auth)
  app.get("/api/internal-landing/public/:slug", async (req, res) => {
    try {
      const page = await storage.getLiveInternalLandingPageBySlug(req.params.slug);
      if (!page) {
        return res.status(404).json({ error: "Landing page not found" });
      }
      await storage.incrementInternalLandingPageVisits(page.id);
      res.json({
        id: page.id,
        name: page.name,
        slug: page.slug,
        heroVideoType: page.heroVideoType,
        heroVideoUrl: page.heroVideoUrl,
        heroVideoFilePath: page.heroVideoFilePath,
        heroPosterUrl: page.heroPosterUrl,
        copyJson: page.copyJson,
        configJson: page.configJson,
        metaPixelId: page.metaPixelId,
      });
    } catch (error) {
      console.error("Get public landing page error:", error);
      res.status(500).json({ error: "Failed to fetch landing page" });
    }
  });

  // Public: Get default landing page (for /takeoff without slug)
  app.get("/api/internal-landing/public", async (_req, res) => {
    try {
      const page = await storage.getDefaultLiveInternalLandingPage();
      if (!page) {
        return res.status(404).json({ error: "No live landing page available" });
      }
      await storage.incrementInternalLandingPageVisits(page.id);
      res.json({
        id: page.id,
        name: page.name,
        slug: page.slug,
        heroVideoType: page.heroVideoType,
        heroVideoUrl: page.heroVideoUrl,
        heroVideoFilePath: page.heroVideoFilePath,
        heroPosterUrl: page.heroPosterUrl,
        copyJson: page.copyJson,
        configJson: page.configJson,
        metaPixelId: page.metaPixelId,
      });
    } catch (error) {
      console.error("Get default landing page error:", error);
      res.status(500).json({ error: "Failed to fetch landing page" });
    }
  });

  // Public: Submit form on default landing page (no slug)
  app.post("/api/internal-landing/public/submit", async (req, res) => {
    try {
      const page = await storage.getDefaultLiveInternalLandingPage();
      if (!page) {
        return res.status(404).json({ error: "Landing page not found" });
      }
      const { revenueRange, nicheText, qualified, name, phone, timezone } = req.body;
      if (!revenueRange || !nicheText || qualified === undefined) {
        return res.status(400).json({ error: "Missing required fields" });
      }
      const now = new Date();
      const monthKey = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
      const submission = await storage.createInternalLandingSubmission({
        landingPageId: page.id,
        monthKey,
        revenueRange,
        nicheText,
        qualified,
        name: name || null,
        phone: phone ? normalizePhone(phone) : null,
        ipAddress: (req.headers["x-forwarded-for"] as string)?.split(",")[0] || req.socket.remoteAddress || null,
        userAgent: req.headers["user-agent"] || null,
        referrer: req.headers["referer"] || null,
        acceptLanguage: req.headers["accept-language"] || null,
        timezone: timezone || null,
      });

      // Fire tracking beacon if configured
      if (page.trackingPixelUrl && qualified) {
        try {
          const trackingUrl = new URL(page.trackingPixelUrl);
          trackingUrl.searchParams.set("submission_id", submission.id);
          trackingUrl.searchParams.set("page_slug", page.slug);
          trackingUrl.searchParams.set("qualified", "true");
          fetch(trackingUrl.toString()).catch(() => {});
        } catch (e) {
          console.error("Tracking beacon error:", e);
        }
      }

      // Send webhook if enabled (async, non-blocking)
      if (page.webhookEnabled && page.webhookUrl && qualified) {
        import("./webhookSender").then(({ sendLandingPageWebhookAsync }) => {
          sendLandingPageWebhookAsync(
            page,
            {
              id: submission.id,
              name: name || "",
              phone: phone ? normalizePhone(phone) : "",
              phoneRaw: phone || "",
              services: nicheText,
              monthlyRevenueRange: revenueRange,
              qualified,
              createdAt: submission.createdAt.toISOString(),
            },
            async (attempt: any) => {
              await storage.createWebhookAttempt(attempt);
            },
            submission.id
          );
        }).catch(e => console.error("Webhook import error:", e));
      }

      // Create internal lead for qualified submissions with name and phone
      if (qualified && name && phone) {
        try {
          const normalizedPhone = normalizePhone(phone);
          const existingLead = await storage.getInternalLeadByPhone(normalizedPhone);
          if (!existingLead) {
            const { STAGE_DURATIONS } = await import("@shared/schema");
            const duration = STAGE_DURATIONS["OPT_IN"];
            const nextFireAt = duration >= 0 ? new Date(now.getTime() + duration) : null;
            await storage.createInternalLead({
              fullName: name,
              firstName: name.split(" ")[0] || null,
              lastName: name.split(" ").slice(1).join(" ") || null,
              phone: normalizedPhone,
              revenueRange: revenueRange || null,
              serviceType: nicheText || null,
              timezone: timezone || null,
              sourcePage: `/takeoff/default`,
              submissionId: submission.id,
              stage: "OPT_IN",
              timerStatus: "running",
              stageEnteredAt: now,
              nextFireAt,
            });
            console.log(`[InternalPipeline] Created internal lead for ${normalizedPhone}`);
          }
        } catch (e) {
          console.error("Create internal lead error:", e);
        }
      }

      res.status(201).json({
        success: true,
        submissionId: submission.id,
        qualified,
      });
    } catch (error) {
      console.error("Submit internal landing form error:", error);
      res.status(500).json({ error: "Failed to submit form" });
    }
  });

  // Public: Submit form on landing page with slug
  app.post("/api/internal-landing/public/:slug/submit", async (req, res) => {
    try {
      const page = await storage.getLiveInternalLandingPageBySlug(req.params.slug);
      if (!page) {
        return res.status(404).json({ error: "Landing page not found" });
      }
      const { revenueRange, nicheText, qualified, name, phone, timezone } = req.body;
      if (!revenueRange || !nicheText || qualified === undefined) {
        return res.status(400).json({ error: "Missing required fields" });
      }
      const now = new Date();
      const monthKey = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
      const submission = await storage.createInternalLandingSubmission({
        landingPageId: page.id,
        monthKey,
        revenueRange,
        nicheText,
        qualified,
        name: name || null,
        phone: phone ? normalizePhone(phone) : null,
        ipAddress: (req.headers["x-forwarded-for"] as string)?.split(",")[0] || req.socket.remoteAddress || null,
        userAgent: req.headers["user-agent"] || null,
        referrer: req.headers["referer"] || null,
        acceptLanguage: req.headers["accept-language"] || null,
        timezone: timezone || null,
      });

      // Fire tracking beacon if configured
      if (page.trackingPixelUrl && qualified) {
        try {
          const trackingUrl = new URL(page.trackingPixelUrl);
          trackingUrl.searchParams.set("submission_id", submission.id);
          trackingUrl.searchParams.set("page_slug", page.slug);
          trackingUrl.searchParams.set("qualified", "true");
          fetch(trackingUrl.toString()).catch(() => {});
        } catch (e) {
          console.error("Tracking beacon error:", e);
        }
      }

      // Send webhook if enabled (async, non-blocking)
      if (page.webhookEnabled && page.webhookUrl && qualified) {
        import("./webhookSender").then(({ sendLandingPageWebhookAsync }) => {
          sendLandingPageWebhookAsync(
            page,
            {
              id: submission.id,
              name: name || "",
              phone: phone ? normalizePhone(phone) : "",
              phoneRaw: phone || "",
              services: nicheText,
              monthlyRevenueRange: revenueRange,
              qualified,
              createdAt: submission.createdAt.toISOString(),
            },
            async (attempt: any) => {
              await storage.createWebhookAttempt(attempt);
            },
            submission.id
          );
        }).catch(e => console.error("Webhook import error:", e));
      }

      // Create internal lead for qualified submissions with name and phone
      if (qualified && name && phone) {
        try {
          const normalizedPhone = normalizePhone(phone);
          const existingLead = await storage.getInternalLeadByPhone(normalizedPhone);
          if (!existingLead) {
            const { STAGE_DURATIONS } = await import("@shared/schema");
            const duration = STAGE_DURATIONS["OPT_IN"];
            const nextFireAt = duration >= 0 ? new Date(now.getTime() + duration) : null;
            await storage.createInternalLead({
              fullName: name,
              firstName: name.split(" ")[0] || null,
              lastName: name.split(" ").slice(1).join(" ") || null,
              phone: normalizedPhone,
              revenueRange: revenueRange || null,
              serviceType: nicheText || null,
              timezone: timezone || null,
              sourcePage: `/takeoff/${req.params.slug || page.slug || "default"}`,
              submissionId: submission.id,
              stage: "OPT_IN",
              timerStatus: "running",
              stageEnteredAt: now,
              nextFireAt,
            });
            console.log(`[InternalPipeline] Created internal lead for ${normalizedPhone}`);
          }
        } catch (e) {
          console.error("Create internal lead error:", e);
        }
      }

      res.status(201).json({
        success: true,
        submissionId: submission.id,
        qualified,
      });
    } catch (error) {
      console.error("Submit internal landing form error:", error);
      res.status(500).json({ error: "Failed to submit form" });
    }
  });

  // ============================================
  // INTERNAL LEADS PIPELINE API ROUTES
  // ============================================

  // Get all internal leads
  app.get("/api/internal-pipeline/leads", async (_req, res) => {
    try {
      const leads = await storage.getAllInternalLeads();
      res.json(leads);
    } catch (error) {
      console.error("Get internal leads error:", error);
      res.status(500).json({ error: "Failed to fetch internal leads" });
    }
  });

  // Get internal leads by stage
  app.get("/api/internal-pipeline/leads/stage/:stage", async (req, res) => {
    try {
      const leads = await storage.getInternalLeadsByStage(req.params.stage);
      res.json(leads);
    } catch (error) {
      console.error("Get internal leads by stage error:", error);
      res.status(500).json({ error: "Failed to fetch internal leads by stage" });
    }
  });

  // Get a single internal lead
  app.get("/api/internal-pipeline/leads/:id", async (req, res) => {
    try {
      const lead = await storage.getInternalLeadById(req.params.id);
      if (!lead) {
        return res.status(404).json({ error: "Internal lead not found" });
      }
      res.json(lead);
    } catch (error) {
      console.error("Get internal lead error:", error);
      res.status(500).json({ error: "Failed to fetch internal lead" });
    }
  });

  // Create a new internal lead
  app.post("/api/internal-pipeline/leads", async (req, res) => {
    try {
      const { fullName, phone, firstName, lastName, revenueRange, serviceType, timezone, sourcePage, submissionId, stage } = req.body;
      if (!fullName || !phone) {
        return res.status(400).json({ error: "fullName and phone are required" });
      }
      
      const normalizedPhone = normalizePhone(phone);
      const existingLead = await storage.getInternalLeadByPhone(normalizedPhone);
      if (existingLead) {
        return res.status(409).json({ error: "Lead with this phone already exists", existingLead });
      }

      const now = new Date();
      const { STAGE_DURATIONS, INTERNAL_LEAD_STAGES } = await import("@shared/schema");
      const validStages = Object.values(INTERNAL_LEAD_STAGES);
      const initialStage = (stage && validStages.includes(stage)) ? stage : "OPT_IN";
      const duration = STAGE_DURATIONS[initialStage] ?? 0;
      const nextFireAt = duration >= 0 ? new Date(now.getTime() + duration) : null;

      const lead = await storage.createInternalLead({
        fullName,
        phone: normalizedPhone,
        firstName: firstName || null,
        lastName: lastName || null,
        revenueRange: revenueRange || null,
        serviceType: serviceType || null,
        timezone: timezone || null,
        sourcePage: sourcePage || null,
        submissionId: submissionId || null,
        stage: initialStage,
        timerStatus: "running",
        stageEnteredAt: now,
        nextFireAt,
      });
      res.status(201).json(lead);
    } catch (error) {
      console.error("Create internal lead error:", error);
      res.status(500).json({ error: "Failed to create internal lead" });
    }
  });

  // Update internal lead stage
  app.patch("/api/internal-pipeline/leads/:id/stage", async (req, res) => {
    try {
      const { stage } = req.body;
      if (!stage) {
        return res.status(400).json({ error: "stage is required" });
      }
      
      const { STAGE_DURATIONS, PAUSE_STAGES, INTERNAL_LEAD_STAGES } = await import("@shared/schema");
      const validStages = Object.values(INTERNAL_LEAD_STAGES);
      if (!validStages.includes(stage)) {
        return res.status(400).json({ error: "Invalid stage value" });
      }
      
      const now = new Date();
      const isPauseStage = PAUSE_STAGES.includes(stage);
      const duration = STAGE_DURATIONS[stage] ?? 0;
      const nextFireAt = (!isPauseStage && duration >= 0) ? new Date(now.getTime() + duration) : null;
      
      const lead = await storage.updateInternalLead(req.params.id, {
        stage,
        stageEnteredAt: now,
        nextFireAt,
        timerStatus: isPauseStage ? "paused" : "running",
      });
      res.json(lead);
    } catch (error) {
      console.error("Update internal lead stage error:", error);
      res.status(500).json({ error: "Failed to update internal lead stage" });
    }
  });

  // Update internal lead
  app.patch("/api/internal-pipeline/leads/:id", async (req, res) => {
    try {
      const allowedFields = ["fullName", "firstName", "lastName", "phone", "revenueRange", "serviceType", "timezone", "timerStatus"];
      const updates: Record<string, any> = {};
      for (const field of allowedFields) {
        if (req.body[field] !== undefined) {
          updates[field] = req.body[field];
        }
      }
      const lead = await storage.updateInternalLead(req.params.id, updates);
      res.json(lead);
    } catch (error) {
      console.error("Update internal lead error:", error);
      res.status(500).json({ error: "Failed to update internal lead" });
    }
  });

  // Delete internal lead
  app.delete("/api/internal-pipeline/leads/:id", async (req, res) => {
    try {
      await storage.deleteInternalLead(req.params.id);
      res.json({ success: true });
    } catch (error) {
      console.error("Delete internal lead error:", error);
      res.status(500).json({ error: "Failed to delete internal lead" });
    }
  });

  // Schedule meeting for a lead — sends confirmation SMS immediately, then timer handles the rest
  app.post("/api/internal-pipeline/leads/:id/meeting", async (req, res) => {
    try {
      const { meetingDateStr, meetingTimeStr, meetingLink } = req.body;
      if (!meetingDateStr || !meetingTimeStr || !meetingLink) {
        return res.status(400).json({ error: "meetingDateStr, meetingTimeStr, and meetingLink are required" });
      }

      // Convert ET date/time to proper UTC
      const etDateTimeStr = `${meetingDateStr}T${meetingTimeStr}:00`;
      
      // Use Intl to find the ET offset for this specific date/time
      const etFormatter = new Intl.DateTimeFormat("en-US", {
        timeZone: "America/New_York",
        year: "numeric", month: "2-digit", day: "2-digit",
        hour: "2-digit", minute: "2-digit", second: "2-digit",
        hour12: false,
      });
      const checkDate = new Date(`${meetingDateStr}T12:00:00Z`);
      const etParts = etFormatter.formatToParts(checkDate);
      const etHour = parseInt(etParts.find(p => p.type === "hour")?.value || "0");
      const etOffsetHours = etHour - 12; // -4 (EDT) or -5 (EST)
      
      const [hourStr, minStr] = meetingTimeStr.split(":");
      const meetingHourET = parseInt(hourStr);
      const meetingMinET = parseInt(minStr);
      
      const meetingTimeUTC = new Date(`${meetingDateStr}T00:00:00Z`);
      meetingTimeUTC.setUTCHours(meetingHourET - etOffsetHours, meetingMinET, 0, 0);

      const now = new Date();

      console.log(`[Meeting] ET input: ${etDateTimeStr}, ET offset: ${etOffsetHours}h, UTC result: ${meetingTimeUTC.toISOString()}`);

      // Preflight: verify template and webhook exist BEFORE moving the lead
      const webhookUrlMain = await storage.getPipelineSetting("zapier_webhook_url");
      const meetingWebhookUrl = await storage.getPipelineSetting("meeting_webhook_url");
      const webhookUrl = (meetingWebhookUrl && meetingWebhookUrl.trim()) || webhookUrlMain;

      if (!webhookUrl) {
        console.error(`[Meeting] No webhook URL configured, cannot send confirmation SMS`);
        return res.status(400).json({ error: "No webhook URL configured. Cannot schedule meeting without SMS capability." });
      }

      const template = await storage.getSmsTemplateByStage("MEETING_CONFIRMATION");
      if (!template || !template.isActive || !template.template) {
        console.error(`[Meeting] No active MEETING_CONFIRMATION template found. Cannot schedule meeting.`);
        return res.status(400).json({ error: "Meeting Confirmation SMS template is missing or inactive. Please add it under SMS Templates first." });
      }

      // Full reset: clear any prior meeting/sending state so re-entry works cleanly
      const lead = await storage.updateInternalLead(req.params.id, {
        stage: "MEETING_CONFIRMATION_SENT",
        stageEnteredAt: now,
        timerStatus: "paused",
        nextFireAt: null,
        isSending: false,
        meetingScheduledAtET: meetingTimeUTC,
        meetingLink,
        meetingSetAt: now,
        meetingAutomationStatus: "MEETING_CONFIRMATION_SENT",
        lastSentAt: now,
        lastSentStage: "MEETING_CONFIRMATION_SENT",
      });

      if (!lead) {
        return res.status(404).json({ error: "Lead not found" });
      }

      console.log(`[Meeting] Lead ${lead.fullName} scheduled for meeting at ${meetingTimeUTC.toISOString()} (${etDateTimeStr} ET)`);

      // Send confirmation SMS immediately (template + webhook already verified above)
      const etTimeStr = meetingTimeUTC.toLocaleString("en-US", {
        timeZone: "America/New_York",
        month: "short", day: "numeric", hour: "numeric", minute: "2-digit", hour12: true,
      });
      
      let localTimeStr = etTimeStr;
      if (lead.timezone) {
        try {
          localTimeStr = meetingTimeUTC.toLocaleString("en-US", {
            timeZone: lead.timezone,
            month: "short", day: "numeric", hour: "numeric", minute: "2-digit", hour12: true,
          });
        } catch { localTimeStr = etTimeStr; }
      }

      let messageBody = template.template;
      messageBody = messageBody.replace(/\{\{first_name\}\}/g, lead.firstName || lead.fullName.split(" ")[0] || "");
      messageBody = messageBody.replace(/\{\{full_name\}\}/g, lead.fullName || "");
      messageBody = messageBody.replace(/\{\{meeting_time_et\}\}/g, etTimeStr);
      messageBody = messageBody.replace(/\{\{meeting_time_local\}\}/g, localTimeStr);
      messageBody = messageBody.replace(/\{\{meeting_link\}\}/g, meetingLink);

      const messageLog = await storage.createMessageLog({
        leadId: lead.id,
        stage: "MEETING_CONFIRMATION_SENT",
        messageBody,
        phone: lead.phone,
        status: "pending",
      });

      try {
        const response = await fetch(webhookUrl, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ phone: lead.phone, body: messageBody }),
        });
        const responseText = await response.text();
        
        await storage.updateMessageLogStatus(
          messageLog.id,
          response.ok ? "sent" : "failed",
          response.status,
          responseText,
          response.ok ? undefined : `HTTP ${response.status}`
        );
        
        console.log(`[Meeting] Confirmation SMS sent for ${lead.fullName}: ${response.status}`);
      } catch (smsError) {
        const errorMsg = smsError instanceof Error ? smsError.message : "Unknown error";
        await storage.updateMessageLogStatus(messageLog.id, "failed", undefined, undefined, errorMsg);
        console.error(`[Meeting] Confirmation SMS error for ${lead.fullName}:`, errorMsg);
      }

      res.json(lead);
    } catch (error) {
      console.error("Schedule meeting error:", error);
      res.status(500).json({ error: "Failed to schedule meeting" });
    }
  });

  // Get message logs for a lead
  app.get("/api/internal-pipeline/leads/:id/messages", async (req, res) => {
    try {
      const logs = await storage.getMessageLogsByLeadId(req.params.id);
      res.json(logs);
    } catch (error) {
      console.error("Get message logs error:", error);
      res.status(500).json({ error: "Failed to fetch message logs" });
    }
  });

  // Get all SMS templates
  app.get("/api/internal-pipeline/templates", async (_req, res) => {
    try {
      const templates = await storage.getAllSmsTemplates();
      res.json(templates);
    } catch (error) {
      console.error("Get SMS templates error:", error);
      res.status(500).json({ error: "Failed to fetch SMS templates" });
    }
  });

  // Update an SMS template
  app.put("/api/internal-pipeline/templates/:stage", async (req, res) => {
    try {
      const { template, isActive } = req.body;
      if (template === undefined) {
        return res.status(400).json({ error: "template is required" });
      }
      const updated = await storage.updateSmsTemplate(req.params.stage, template, isActive);
      res.json(updated);
    } catch (error) {
      console.error("Update SMS template error:", error);
      res.status(500).json({ error: "Failed to update SMS template" });
    }
  });

  // Get all pipeline settings
  app.get("/api/internal-pipeline/settings", async (_req, res) => {
    try {
      const settings = await storage.getAllPipelineSettings();
      res.json(settings);
    } catch (error) {
      console.error("Get pipeline settings error:", error);
      res.status(500).json({ error: "Failed to fetch pipeline settings" });
    }
  });

  // Get a specific pipeline setting
  app.get("/api/internal-pipeline/settings/:key", async (req, res) => {
    try {
      const value = await storage.getPipelineSetting(req.params.key);
      if (value === null) {
        return res.status(404).json({ error: "Setting not found" });
      }
      res.json({ key: req.params.key, value });
    } catch (error) {
      console.error("Get pipeline setting error:", error);
      res.status(500).json({ error: "Failed to fetch pipeline setting" });
    }
  });

  // Set a pipeline setting
  app.put("/api/internal-pipeline/settings/:key", async (req, res) => {
    try {
      const { value, description } = req.body;
      if (value === undefined) {
        return res.status(400).json({ error: "value is required" });
      }
      await storage.setPipelineSetting(req.params.key, value, description);
      res.json({ success: true, key: req.params.key, value });
    } catch (error) {
      console.error("Set pipeline setting error:", error);
      res.status(500).json({ error: "Failed to set pipeline setting" });
    }
  });

  // Test webhook - sends a test payload without affecting leads
  app.post("/api/internal-pipeline/test-webhook", async (_req, res) => {
    try {
      const webhookUrl = await storage.getPipelineSetting("zapier_webhook_url");
      if (!webhookUrl) {
        return res.status(400).json({ error: "Webhook URL not configured" });
      }

      const testPayload = {
        phone: "+15555555555",
        body: "Test message from Ghost Leads internal pipeline webhook."
      };

      const response = await fetch(webhookUrl, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(testPayload),
      });

      if (response.ok) {
        res.json({ success: true, statusCode: response.status });
      } else {
        res.status(400).json({ 
          success: false, 
          error: "Webhook returned error", 
          statusCode: response.status 
        });
      }
    } catch (error: any) {
      console.error("Test webhook error:", error);
      res.status(500).json({ success: false, error: error.message || "Failed to send test webhook" });
    }
  });

  // Manually fire a lead (send SMS now)
  app.post("/api/internal-pipeline/leads/:id/fire", async (req, res) => {
    try {
      const { manuallyFireLead } = await import("./internalPipelineTimer");
      const result = await manuallyFireLead(req.params.id);
      if (result.success) {
        res.json({ success: true });
      } else {
        res.status(400).json({ error: result.error });
      }
    } catch (error) {
      console.error("Manual fire lead error:", error);
      res.status(500).json({ error: "Failed to fire lead" });
    }
  });

  // ============================================
  // GHOST SCRAPER MODULE ROUTES
  // ============================================

  // Scraper Bots
  app.get("/api/scraper/bots", async (_req, res) => {
    try {
      const bots = await storage.getAllScraperBots();
      res.json(bots);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch bots" });
    }
  });

  app.get("/api/scraper/bots/:id", async (req, res) => {
    try {
      const bot = await storage.getScraperBotById(req.params.id);
      if (!bot) {
        return res.status(404).json({ error: "Bot not found" });
      }
      res.json(bot);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch bot" });
    }
  });

  app.post("/api/scraper/bots", async (req, res) => {
    try {
      const validatedData = insertScraperBotSchema.parse(req.body);
      const bot = await storage.createScraperBot(validatedData);
      res.status(201).json(bot);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ error: "Invalid bot data", details: error.errors });
      }
      res.status(500).json({ error: "Failed to create bot" });
    }
  });

  app.patch("/api/scraper/bots/:id", async (req, res) => {
    try {
      const bot = await storage.updateScraperBot(req.params.id, req.body);
      res.json(bot);
    } catch (error) {
      res.status(500).json({ error: "Failed to update bot" });
    }
  });

  app.delete("/api/scraper/bots/:id", async (req, res) => {
    try {
      await storage.deleteScraperBot(req.params.id);
      res.json({ success: true });
    } catch (error) {
      res.status(500).json({ error: "Failed to delete bot" });
    }
  });

  // Bot Login - login to platform and save session cookies
  app.post("/api/scraper/bots/:id/login", async (req, res) => {
    try {
      const { loginScraperBot } = await import("./services/bot-login-worker");
      const result = await loginScraperBot(req.params.id);
      
      if (result.success) {
        res.json({ success: true, message: "Bot logged in successfully" });
      } else {
        res.status(400).json({ success: false, error: result.errorMessage });
      }
    } catch (error) {
      console.error("[Routes] Bot login error:", error);
      res.status(500).json({ error: "Failed to login bot" });
    }
  });

  // Bot Monitor - scan feed for keywords
  app.post("/api/scraper/sources/:id/scan", async (req, res) => {
    try {
      const source = await storage.getScraperSourceById(req.params.id);
      if (!source) {
        return res.status(404).json({ error: "Source not found" });
      }
      
      // Reddit uses API - no bot needed
      if (source.platform === 'reddit') {
        const { monitorRedditSource } = await import("./services/reddit-monitor");
        const result = await monitorRedditSource(source.id);
        return res.json(result);
      }
      
      // Nextdoor uses browser automation - needs bot
      if (!source.botId) {
        return res.status(400).json({ error: "No bot assigned to this source" });
      }
      
      const { runBotMonitorScan } = await import("./services/bot-monitor-worker");
      const result = await runBotMonitorScan(source.botId, source.id);
      
      res.json(result);
    } catch (error) {
      console.error("[Routes] Monitor scan error:", error);
      res.status(500).json({ error: "Failed to run monitor scan" });
    }
  });

  // Scraper Sources
  app.get("/api/scraper/sources", async (_req, res) => {
    try {
      const sources = await storage.getAllScraperSources();
      res.json(sources);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch sources" });
    }
  });

  app.get("/api/scraper/sources/:id", async (req, res) => {
    try {
      const source = await storage.getScraperSourceById(req.params.id);
      if (!source) {
        return res.status(404).json({ error: "Source not found" });
      }
      res.json(source);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch source" });
    }
  });

  app.post("/api/scraper/sources", async (req, res) => {
    try {
      const validatedData = insertScraperSourceSchema.parse(req.body);
      const source = await storage.createScraperSource(validatedData);
      res.status(201).json(source);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ error: "Invalid source data", details: error.errors });
      }
      res.status(500).json({ error: "Failed to create source" });
    }
  });

  app.patch("/api/scraper/sources/:id", async (req, res) => {
    try {
      const source = await storage.updateScraperSource(req.params.id, req.body);
      res.json(source);
    } catch (error) {
      res.status(500).json({ error: "Failed to update source" });
    }
  });

  app.delete("/api/scraper/sources/:id", async (req, res) => {
    try {
      await storage.deleteScraperSource(req.params.id);
      res.json({ success: true });
    } catch (error) {
      res.status(500).json({ error: "Failed to delete source" });
    }
  });

  // Scraper Leads
  app.get("/api/scraper/leads", async (_req, res) => {
    try {
      const leads = await storage.getAllScraperLeads();
      res.json(leads);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch leads" });
    }
  });

  app.get("/api/scraper/leads/:id", async (req, res) => {
    try {
      const lead = await storage.getScraperLeadById(req.params.id);
      if (!lead) {
        return res.status(404).json({ error: "Lead not found" });
      }
      res.json(lead);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch lead" });
    }
  });

  app.patch("/api/scraper/leads/:id/status", async (req, res) => {
    try {
      const { status } = req.body;
      await storage.updateScraperLeadStatus(req.params.id, status);
      res.json({ success: true });
    } catch (error) {
      res.status(500).json({ error: "Failed to update lead status" });
    }
  });

  app.delete("/api/scraper/leads/:id", async (req, res) => {
    try {
      await storage.deleteScraperLead(req.params.id);
      res.json({ success: true });
    } catch (error) {
      res.status(500).json({ error: "Failed to delete lead" });
    }
  });

  // Scraper Campaigns
  app.get("/api/scraper/campaigns", async (_req, res) => {
    try {
      const campaigns = await storage.getAllScraperCampaigns();
      res.json(campaigns);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch campaigns" });
    }
  });

  app.get("/api/scraper/campaigns/:id", async (req, res) => {
    try {
      const campaign = await storage.getScraperCampaignById(req.params.id);
      if (!campaign) {
        return res.status(404).json({ error: "Campaign not found" });
      }
      res.json(campaign);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch campaign" });
    }
  });

  app.post("/api/scraper/campaigns", async (req, res) => {
    try {
      const validatedData = insertScraperCampaignSchema.parse(req.body);
      const campaign = await storage.createScraperCampaign(validatedData);
      res.status(201).json(campaign);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ error: "Invalid campaign data", details: error.errors });
      }
      res.status(500).json({ error: "Failed to create campaign" });
    }
  });

  app.patch("/api/scraper/campaigns/:id", async (req, res) => {
    try {
      const campaign = await storage.updateScraperCampaign(req.params.id, req.body);
      res.json(campaign);
    } catch (error) {
      res.status(500).json({ error: "Failed to update campaign" });
    }
  });

  app.delete("/api/scraper/campaigns/:id", async (req, res) => {
    try {
      await storage.deleteScraperCampaign(req.params.id);
      res.json({ success: true });
    } catch (error) {
      res.status(500).json({ error: "Failed to delete campaign" });
    }
  });

  // Campaign Steps
  app.get("/api/scraper/campaigns/:campaignId/steps", async (req, res) => {
    try {
      const steps = await storage.getScraperCampaignSteps(req.params.campaignId);
      res.json(steps);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch campaign steps" });
    }
  });

  app.post("/api/scraper/campaigns/:campaignId/steps", async (req, res) => {
    try {
      const validatedData = insertScraperCampaignStepSchema.parse({
        ...req.body,
        campaignId: req.params.campaignId
      });
      const step = await storage.createScraperCampaignStep(validatedData);
      res.status(201).json(step);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ error: "Invalid step data", details: error.errors });
      }
      res.status(500).json({ error: "Failed to create campaign step" });
    }
  });

  app.patch("/api/scraper/steps/:id", async (req, res) => {
    try {
      const step = await storage.updateScraperCampaignStep(req.params.id, req.body);
      res.json(step);
    } catch (error) {
      res.status(500).json({ error: "Failed to update campaign step" });
    }
  });

  app.delete("/api/scraper/steps/:id", async (req, res) => {
    try {
      await storage.deleteScraperCampaignStep(req.params.id);
      res.json({ success: true });
    } catch (error) {
      res.status(500).json({ error: "Failed to delete campaign step" });
    }
  });

  // Message Logs
  app.get("/api/scraper/logs", async (req, res) => {
    try {
      const leadId = req.query.leadId as string | undefined;
      const logs = await storage.getScraperMessageLogs(leadId);
      res.json(logs);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch message logs" });
    }
  });

  // Account Factory endpoints
  app.get("/api/account-factory/jobs", async (req, res) => {
    try {
      const jobs = await storage.getAllAccountFactoryJobs();
      res.json(jobs);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch account factory jobs" });
    }
  });

  app.get("/api/account-factory/jobs/:id", async (req, res) => {
    try {
      const job = await storage.getAccountFactoryJobById(req.params.id);
      if (!job) {
        return res.status(404).json({ error: "Job not found" });
      }
      res.json(job);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch job" });
    }
  });

  app.post("/api/account-factory/jobs", async (req, res) => {
    try {
      const job = await storage.createAccountFactoryJob(req.body);
      res.status(201).json(job);
    } catch (error) {
      res.status(500).json({ error: "Failed to create job" });
    }
  });

  app.patch("/api/account-factory/jobs/:id", async (req, res) => {
    try {
      const job = await storage.updateAccountFactoryJob(req.params.id, req.body);
      res.json(job);
    } catch (error) {
      res.status(500).json({ error: "Failed to update job" });
    }
  });

  app.delete("/api/account-factory/jobs/:id", async (req, res) => {
    try {
      await storage.deleteAccountFactoryJob(req.params.id);
      res.status(204).send();
    } catch (error) {
      res.status(500).json({ error: "Failed to delete job" });
    }
  });

  // Account Factory: Retry a failed job
  app.post("/api/account-factory/jobs/:id/retry", async (req, res) => {
    try {
      const job = await storage.getAccountFactoryJobById(req.params.id);
      if (!job) {
        return res.status(404).json({ error: "Job not found" });
      }
      
      if (job.status !== "failed") {
        return res.status(400).json({ error: "Can only retry failed jobs" });
      }
      
      // Reset job status
      await storage.updateAccountFactoryJob(job.id, {
        status: "pending",
        currentStep: "waiting",
        errorMessage: null,
        phoneNumber: null,
        verificationId: null,
        smsCode: null,
      });
      
      // Get API key from environment
      const apiKey = process.env.TEXTVERIFIED_API_KEY;
      if (!apiKey) {
        return res.status(400).json({ error: "No TextVerified API key configured" });
      }
      
      // Start the worker
      const { startAccountFactoryWorker } = await import("./services/account-factory-worker");
      startAccountFactoryWorker(apiKey).catch(err => {
        console.error("[AccountFactory] Retry worker error:", err);
      });
      
      res.json({ message: "Job retry started", job: { ...job, status: "pending" } });
    } catch (error) {
      console.error("Account factory retry error:", error);
      res.status(500).json({ error: "Failed to retry job" });
    }
  });

  // Account Factory: Get saved API key status
  app.get("/api/account-factory/config", (req, res) => {
    const hasApiKey = !!process.env.TEXTVERIFIED_API_KEY;
    res.json({ hasApiKey });
  });

  // Account Factory: Start factory process (supports single bot or bulk import)
  app.post("/api/account-factory/start", async (req, res) => {
    try {
      const { textVerifiedApiKey, baseEmail, bots, trainingMode, learningMode } = req.body;
      
      // Use provided API key or fall back to environment variable
      const apiKey = textVerifiedApiKey || process.env.TEXTVERIFIED_API_KEY;
      
      if (!apiKey || !baseEmail) {
        return res.status(400).json({ error: "Missing required fields: textVerifiedApiKey (or saved secret), baseEmail" });
      }

      if (!bots || !Array.isArray(bots) || bots.length === 0) {
        return res.status(400).json({ error: "No bot data provided" });
      }

      // Validate each bot has required fields including address
      for (const bot of bots) {
        if (!bot.firstName || !bot.lastName || !bot.proxy) {
          return res.status(400).json({ error: "Each bot requires firstName, lastName, and proxy" });
        }
        if (!bot.address || !bot.city || !bot.state || !bot.zipCode) {
          return res.status(400).json({ error: "Each bot requires address, city, state, and zipCode for Nextdoor signup" });
        }
      }

      // Create jobs for each bot
      const jobs = [];
      for (let i = 0; i < bots.length; i++) {
        const bot = bots[i];
        // Generate unique email alias with random suffix to avoid collisions
        const [emailUser, emailDomain] = baseEmail.split("@");
        const uniqueSuffix = Math.floor(Math.random() * 1000);
        const generatedEmail = `${emailUser}+${bot.firstName.toLowerCase()}${uniqueSuffix}@${emailDomain}`;
        
        // Generate password if not provided
        const password = bot.password || `Nd${bot.firstName.charAt(0)}${bot.lastName.charAt(0)}${Math.random().toString(36).slice(-8)}!`;
        
        const job = await storage.createAccountFactoryJob({
          status: "pending",
          proxyString: bot.proxy,
          baseEmail,
          generatedEmail,
          firstName: bot.firstName,
          lastName: bot.lastName,
          password,
          address: bot.address || "",
          city: bot.city || "",
          state: bot.state || "",
          zipCode: bot.zipCode || ""
        });
        jobs.push(job);
      }

      // Import and start the worker (runs in background)
      const { startAccountFactoryWorker } = await import("./services/account-factory-worker");
      
      console.log(`[AccountFactory] Starting worker with trainingMode=${!!trainingMode}, learningMode=${!!learningMode}`);
      
      // Start processing in background (don't await)
      // Training mode runs browser non-headless for VNC viewing
      // Learning mode records user interactions to learn selectors
      startAccountFactoryWorker(apiKey, !!trainingMode, !!learningMode).catch(err => {
        console.error("[AccountFactory] Worker error:", err);
      });

      const modeMsg = trainingMode ? " (Training mode - view in VNC)" : (learningMode ? " (Learning mode - interact with browser)" : "");
      res.status(201).json({ 
        message: `Created ${jobs.length} account creation job(s). Processing started.${modeMsg}`,
        jobs 
      });
    } catch (error) {
      console.error("Account factory start error:", error);
      res.status(500).json({ error: "Failed to start account factory" });
    }
  });

  // Account Factory: Run pending jobs
  app.post("/api/account-factory/run", async (req, res) => {
    try {
      const { textVerifiedApiKey, trainingMode, learningMode } = req.body;
      
      // Use provided API key or fall back to environment variable
      const apiKey = textVerifiedApiKey || process.env.TEXTVERIFIED_API_KEY;
      
      if (!apiKey) {
        return res.status(400).json({ error: "Missing textVerifiedApiKey (provide in request or save as secret)" });
      }

      const { startAccountFactoryWorker } = await import("./services/account-factory-worker");
      
      // Start processing in background
      // Training mode runs browser non-headless for VNC viewing
      // Learning mode records user interactions to learn selectors
      startAccountFactoryWorker(apiKey, !!trainingMode, !!learningMode).catch(err => {
        console.error("[AccountFactory] Worker error:", err);
      });

      const modeMsg = trainingMode ? " (Training mode - view in VNC)" : (learningMode ? " (Learning mode - interact with browser)" : "");
      res.json({ message: `Worker started processing pending jobs${modeMsg}` });
    } catch (error) {
      console.error("Account factory run error:", error);
      res.status(500).json({ error: "Failed to start worker" });
    }
  });

  // Account Factory: Get selector configuration
  app.get("/api/account-factory/selectors", async (req, res) => {
    try {
      const configJson = await storage.getAppSetting("account_factory_selectors");
      const defaults = {
        email: [
          'input[aria-label="Email address"]',
          'input[type="email"]',
          'input[name="email"]',
          'input[placeholder*="email" i]'
        ],
        password: [
          'input[placeholder="Create a password"]',
          'input[type="password"]',
          'input[name="password"]'
        ],
        firstName: [
          'input[placeholder="First name"]',
          'input[aria-label="First name"]',
          'input[name="firstName"]'
        ],
        lastName: [
          'input[placeholder="Last name"]',
          'input[aria-label="Last name"]',
          'input[name="lastName"]'
        ],
        address: [
          'input[placeholder="Street address"]',
          'input[aria-label="Street address"]',
          'input[name="address"]'
        ],
        phone: [
          'input[placeholder="Mobile number"]',
          'input[type="tel"]',
          'input[name="phone"]'
        ],
        verificationCode: [
          'input[name="code"]',
          'input[data-testid="verification-code"]',
          'input[type="text"]'
        ]
      };
      
      if (configJson) {
        res.json({ ...defaults, ...JSON.parse(configJson) });
      } else {
        res.json(defaults);
      }
    } catch (error) {
      console.error("Get selectors error:", error);
      res.status(500).json({ error: "Failed to get selectors" });
    }
  });

  // Account Factory: Update selector configuration
  app.post("/api/account-factory/selectors", async (req, res) => {
    try {
      const selectors = req.body;
      await storage.setAppSetting("account_factory_selectors", JSON.stringify(selectors));
      res.json({ message: "Selectors updated", selectors });
    } catch (error) {
      console.error("Update selectors error:", error);
      res.status(500).json({ error: "Failed to update selectors" });
    }
  });

  // Account Factory: Get learned selectors (from learning mode runs)
  app.get("/api/account-factory/learned-selectors", async (req, res) => {
    try {
      const configJson = await storage.getAppSetting("account_factory_learned_selectors");
      if (configJson) {
        res.json(JSON.parse(configJson));
      } else {
        res.json({});
      }
    } catch (error) {
      console.error("Get learned selectors error:", error);
      res.status(500).json({ error: "Failed to get learned selectors" });
    }
  });

  // Account Factory: Clear learned selectors
  app.delete("/api/account-factory/learned-selectors", async (req, res) => {
    try {
      await storage.setAppSetting("account_factory_learned_selectors", "{}");
      res.json({ message: "Learned selectors cleared" });
    } catch (error) {
      console.error("Clear learned selectors error:", error);
      res.status(500).json({ error: "Failed to clear learned selectors" });
    }
  });

  // ── Ghost Scraper V2 — Facebook Group Monitor ────────────────────────────

  // Locations
  app.get("/api/fb/locations", async (_req, res) => {
    try { res.json(await storage.getAllFbLocations()); }
    catch { res.status(500).json({ error: "Failed to fetch locations" }); }
  });

  app.get("/api/fb/locations/:id", async (req, res) => {
    try {
      const loc = await storage.getFbLocationById(req.params.id);
      if (!loc) return res.status(404).json({ error: "Location not found" });
      res.json(loc);
    } catch { res.status(500).json({ error: "Failed to fetch location" }); }
  });

  app.post("/api/fb/locations", async (req, res) => {
    try { res.status(201).json(await storage.createFbLocation(req.body)); }
    catch { res.status(500).json({ error: "Failed to create location" }); }
  });

  app.patch("/api/fb/locations/:id", async (req, res) => {
    try { res.json(await storage.updateFbLocation(req.params.id, req.body)); }
    catch { res.status(500).json({ error: "Failed to update location" }); }
  });

  app.delete("/api/fb/locations/:id", async (req, res) => {
    try { await storage.deleteFbLocation(req.params.id); res.json({ success: true }); }
    catch { res.status(500).json({ error: "Failed to delete location" }); }
  });

  // Clients
  app.get("/api/fb/locations/:id/clients", async (req, res) => {
    try { res.json(await storage.getFbClientsByLocation(req.params.id)); }
    catch { res.status(500).json({ error: "Failed to fetch clients" }); }
  });

  app.post("/api/fb/locations/:id/clients", async (req, res) => {
    try {
      const { services, ...clientData } = req.body;
      const client = await storage.createFbClient({ ...clientData, locationId: req.params.id });
      if (services && Array.isArray(services)) {
        await storage.setFbClientServices(client.id, services);
      }
      const clients = await storage.getFbClientsByLocation(req.params.id);
      res.status(201).json(clients.find(c => c.id === client.id) || client);
    } catch { res.status(500).json({ error: "Failed to create client" }); }
  });

  app.patch("/api/fb/clients/:id", async (req, res) => {
    try {
      const { services, ...updates } = req.body;
      const client = await storage.updateFbClient(req.params.id, updates);
      if (services && Array.isArray(services)) {
        await storage.setFbClientServices(req.params.id, services);
      }
      res.json(client);
    } catch { res.status(500).json({ error: "Failed to update client" }); }
  });

  app.delete("/api/fb/clients/:id", async (req, res) => {
    try { await storage.deleteFbClient(req.params.id); res.json({ success: true }); }
    catch { res.status(500).json({ error: "Failed to delete client" }); }
  });

  // Qualification prompt (bot reads this)
  app.get("/api/fb/qualification-prompt/:clientId", async (req, res) => {
    try {
      const client = await storage.getFbClientById(req.params.clientId);
      if (!client) return res.status(404).json({ error: "Client not found" });
      res.json({ qualificationDescription: client.qualificationDescription });
    } catch { res.status(500).json({ error: "Failed to fetch qualification prompt" }); }
  });

  // Facebook Accounts
  app.get("/api/fb/locations/:id/accounts", async (req, res) => {
    try { res.json(await storage.getFbAccountsByLocation(req.params.id)); }
    catch { res.status(500).json({ error: "Failed to fetch accounts" }); }
  });

  app.post("/api/fb/locations/:id/accounts", async (req, res) => {
    try { res.status(201).json(await storage.createFbAccount({ ...req.body, locationId: req.params.id })); }
    catch { res.status(500).json({ error: "Failed to create account" }); }
  });

  app.patch("/api/fb/accounts/:id", async (req, res) => {
    try { res.json(await storage.updateFbAccount(req.params.id, req.body)); }
    catch { res.status(500).json({ error: "Failed to update account" }); }
  });

  app.delete("/api/fb/accounts/:id", async (req, res) => {
    try { await storage.deleteFbAccount(req.params.id); res.json({ success: true }); }
    catch { res.status(500).json({ error: "Failed to delete account" }); }
  });

  // Facebook Groups
  app.get("/api/fb/locations/:id/groups", async (req, res) => {
    try { res.json(await storage.getFbGroupsByLocation(req.params.id)); }
    catch { res.status(500).json({ error: "Failed to fetch groups" }); }
  });

  app.post("/api/fb/locations/:id/groups", async (req, res) => {
    try {
      const { urls, name, groupUrl, ...rest } = req.body;
      if (urls && Array.isArray(urls)) {
        const groups = urls.map((url: string) => ({
          locationId: req.params.id,
          name: url,
          groupUrl: url,
          status: "active" as const,
          leadsFound: 0,
        }));
        res.status(201).json(await storage.bulkCreateFbGroups(groups));
      } else {
        res.status(201).json(await storage.createFbGroup({ ...rest, name, groupUrl, locationId: req.params.id }));
      }
    } catch { res.status(500).json({ error: "Failed to create group(s)" }); }
  });

  app.patch("/api/fb/groups/:id", async (req, res) => {
    try { res.json(await storage.updateFbGroup(req.params.id, req.body)); }
    catch { res.status(500).json({ error: "Failed to update group" }); }
  });

  app.delete("/api/fb/groups/:id", async (req, res) => {
    try { await storage.deleteFbGroup(req.params.id); res.json({ success: true }); }
    catch { res.status(500).json({ error: "Failed to delete group" }); }
  });

  // POST /api/fb/scout/start — create a scout job and proxy trigger to VPS
  app.post("/api/fb/scout/start", async (req, res) => {
    const { marketId, clientId, accountId, groupUrls } = req.body;
    if (!marketId || !Array.isArray(groupUrls) || groupUrls.length === 0) {
      return res.status(400).json({ error: "marketId and groupUrls are required" });
    }
    const normalizedUrls: string[] = Array.from(new Set(groupUrls.map((u: string) => u.trim()).filter((u: string) => u.length > 0))).slice(0, 20);
    if (normalizedUrls.length === 0) {
      return res.status(400).json({ error: "No valid group URLs provided" });
    }
    const vpsUrl = process.env.VPS_AGENT_URL;
    if (!vpsUrl) {
      return res.status(503).json({ error: "VPS_AGENT_URL not configured" });
    }
    if (!process.env.GHOST_SCRAPER_API_KEY) {
      return res.status(503).json({ error: "GHOST_SCRAPER_API_KEY not configured; VPS cannot deliver results" });
    }
    try {
      const job = await storage.createScoutJob({
        marketId,
        clientId: clientId || null,
        accountId: accountId || null,
        status: "running",
        groupUrls: normalizedUrls,
      });
      const callbackUrl = `${req.protocol}://${req.get("host")}/api/ghost-scraper/scout/callback`;
      fetch(vpsUrl, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-GS-API-Key": process.env.GHOST_SCRAPER_API_KEY || "",
        },
        body: JSON.stringify({ jobId: job.id, marketId, clientId, accountId, groupUrls, callbackUrl }),
      }).catch(err => console.error("[scout/start] VPS call failed:", err));
      res.status(201).json({ jobId: job.id });
    } catch (err) {
      console.error("[scout/start]", err);
      res.status(500).json({ error: "Failed to start scout job" });
    }
  });

  // GET /api/fb/scout/:jobId — poll job status + results
  app.get("/api/fb/scout/:jobId", async (req, res) => {
    try {
      const data = await storage.getScoutJob(req.params.jobId);
      if (!data) return res.status(404).json({ error: "Job not found" });
      res.json(data);
    } catch (err) {
      console.error("[scout/get]", err);
      res.status(500).json({ error: "Failed to fetch scout job" });
    }
  });

  // Leads — deduplication check
  app.get("/api/fb/leads/exists", async (req, res) => {
    try {
      const postUrl = req.query.postUrl as string;
      if (!postUrl) return res.status(400).json({ error: "postUrl required" });
      const existing = await storage.getFbLeadByPostUrl(postUrl);
      res.json({ exists: !!existing });
    } catch { res.status(500).json({ error: "Failed to check lead" }); }
  });

  // Leads — global feed (dashboard)
  app.get("/api/fb/leads", async (req, res) => {
    try {
      const { locationId, clientId, groupId, commentStatus, status, actionState } = req.query as Record<string, string>;
      res.json(await storage.getAllFbLeads({ locationId, clientId, groupId, commentStatus, status, actionState }));
    } catch { res.status(500).json({ error: "Failed to fetch leads" }); }
  });

  // Lead CRUD (dashboard mutations)
  app.patch("/api/fb/leads/:id", async (req, res) => {
    try { res.json(await storage.updateFbLead(req.params.id, req.body)); }
    catch { res.status(500).json({ error: "Failed to update lead" }); }
  });

  // Lead action logs (dashboard reads)
  app.get("/api/fb/leads/:id/actions", async (req, res) => {
    try { res.json(await storage.getFbOpportunityActions(req.params.id)); }
    catch { res.status(500).json({ error: "Failed to fetch actions" }); }
  });

  // Scraper stats (dashboard overview)
  app.get("/api/fb/scraper-stats", async (_req, res) => {
    try { res.json(await storage.getGhostScraperStats()); }
    catch { res.status(500).json({ error: "Failed to fetch stats" }); }
  });

  // System errors (dashboard reads + resolve)
  app.get("/api/fb/system-errors", async (req, res) => {
    try {
      const filters: { marketId?: string; severity?: string; resolved?: boolean } = {};
      if (req.query.marketId) filters.marketId = req.query.marketId as string;
      if (req.query.severity) filters.severity = req.query.severity as string;
      if (req.query.resolved !== undefined) filters.resolved = req.query.resolved === "true";
      res.json(await storage.getAllFbSystemErrors(filters));
    } catch { res.status(500).json({ error: "Failed to fetch system errors" }); }
  });

  app.patch("/api/fb/system-errors/:id/resolve", async (req, res) => {
    try { res.json(await storage.resolveFbSystemError(req.params.id)); }
    catch { res.status(500).json({ error: "Failed to resolve error" }); }
  });

  // Leads — per location
  app.get("/api/fb/locations/:id/leads", async (req, res) => {
    try { res.json(await storage.getAllFbLeads({ locationId: req.params.id })); }
    catch { res.status(500).json({ error: "Failed to fetch leads" }); }
  });

  // Leads — bot pushes new lead
  app.post("/api/fb/leads", async (req, res) => {
    try {
      const existing = await storage.getFbLeadByPostUrl(req.body.postUrl);
      if (existing) return res.status(409).json({ error: "Lead already exists", leadId: existing.id });
      res.status(201).json(await storage.createFbLead(req.body));
    } catch { res.status(500).json({ error: "Failed to create lead" }); }
  });

  // Leads — bot records a comment
  app.post("/api/fb/leads/:id/comment", async (req, res) => {
    try {
      const { commentNumber, commentText, accountUsed, timestamp } = req.body;
      const lead = await storage.getFbLeadByPostUrl("");
      const updates: Record<string, unknown> = { commentStatus: "commented" };
      if (commentNumber === 1) {
        updates.comment1Text = commentText;
        updates.comment1Timestamp = timestamp ? new Date(timestamp) : new Date();
      } else {
        updates.comment2Text = commentText;
        updates.comment2Timestamp = timestamp ? new Date(timestamp) : new Date();
      }
      const updated = await storage.updateFbLead(req.params.id, updates as any);
      await storage.createFbCommentLog({
        leadId: req.params.id,
        locationId: updated.locationId,
        groupName: null,
        postAuthor: updated.postAuthor,
        clientId: updated.clientId,
        accountId: accountUsed || updated.accountId,
        commentNumber,
        commentText,
        postUrl: updated.postUrl,
      });
      res.json(updated);
    } catch { res.status(500).json({ error: "Failed to record comment" }); }
  });

  // Leads — bot records a failed comment
  app.post("/api/fb/leads/:id/comment-failed", async (req, res) => {
    try {
      const updated = await storage.updateFbLead(req.params.id, { commentStatus: "failed" });
      res.json(updated);
    } catch { res.status(500).json({ error: "Failed to update lead" }); }
  });

  // Comment Logs
  app.get("/api/fb/comment-logs", async (req, res) => {
    try {
      const locationId = req.query.locationId as string | undefined;
      res.json(await storage.getAllFbCommentLogs(locationId));
    } catch { res.status(500).json({ error: "Failed to fetch comment logs" }); }
  });

  // ─────────────────────────────────────────────────────────────────────────────
  // GHOST SCRAPER — /api/ghost-scraper/* (external worker only)
  // Every route in this namespace requires X-GS-API-Key (enforced via app.use below).
  // The internal dashboard uses /api/fb/* for all data access — never /api/ghost-scraper/*.
  // ─────────────────────────────────────────────────────────────────────────────

  // API key guard — enforced on the entire /api/ghost-scraper/* namespace via app.use.
  // The internal dashboard exclusively uses /api/fb/* for all reads and mutations.
  const requireGsApiKey: express.RequestHandler = (req, res, next) => {
    const configuredKey = process.env.GHOST_SCRAPER_API_KEY;
    if (!configuredKey) {
      return res.status(503).json({ error: "Ghost Scraper API key not configured on server. Set GHOST_SCRAPER_API_KEY secret." });
    }
    const provided = req.headers["x-gs-api-key"];
    if (!provided || provided !== configuredKey) {
      return res.status(401).json({ error: "Unauthorized — missing or invalid X-GS-API-Key header" });
    }
    next();
  };
  app.use("/api/ghost-scraper", requireGsApiKey);

  // ── Config reads (bot-facing mirrors — all covered by namespace middleware) ──

  // GET /api/ghost-scraper/config/markets — all active markets
  app.get("/api/ghost-scraper/config/markets", async (_req, res) => {
    try { res.json(await storage.getAllFbLocations()); }
    catch { res.status(500).json({ error: "Failed to fetch markets" }); }
  });

  // GET /api/ghost-scraper/config/markets/:id/clients — clients + services for a market
  app.get("/api/ghost-scraper/config/markets/:id/clients", async (req, res) => {
    try { res.json(await storage.getFbClientsByLocation(req.params.id)); }
    catch { res.status(500).json({ error: "Failed to fetch clients" }); }
  });

  // GET /api/ghost-scraper/config/markets/:id/accounts — account slots for a market
  app.get("/api/ghost-scraper/config/markets/:id/accounts", async (req, res) => {
    try { res.json(await storage.getFbAccountsByLocation(req.params.id)); }
    catch { res.status(500).json({ error: "Failed to fetch accounts" }); }
  });

  // GET /api/ghost-scraper/config/markets/:id/groups — groups for a market
  app.get("/api/ghost-scraper/config/markets/:id/groups", async (req, res) => {
    try { res.json(await storage.getFbGroupsByLocation(req.params.id)); }
    catch { res.status(500).json({ error: "Failed to fetch groups" }); }
  });

  // GET /api/ghost-scraper/config/qualification-prompt/:clientId — qual description for LLM
  app.get("/api/ghost-scraper/config/qualification-prompt/:clientId", async (req, res) => {
    try {
      const client = await storage.getFbClientById(req.params.clientId);
      if (!client) return res.status(404).json({ error: "Client not found" });
      res.json({
        qualificationDescription: client.qualificationDescription,
        excludedServices: client.excludedServices ?? "",
        includeKeywords: client.includeKeywords ?? "",
        excludeKeywords: client.excludeKeywords ?? "",
      });
    } catch { res.status(500).json({ error: "Failed to fetch qualification prompt" }); }
  });

  // GET /api/ghost-scraper/config/leads/exists?postUrl=... — dedup check
  app.get("/api/ghost-scraper/config/leads/exists", async (req, res) => {
    try {
      const postUrl = req.query.postUrl as string;
      if (!postUrl) return res.status(400).json({ error: "postUrl required" });
      const existing = await storage.getFbLeadByPostUrl(postUrl);
      res.json({ exists: !!existing, leadId: existing?.id || null });
    } catch { res.status(500).json({ error: "Failed to check lead" }); }
  });

  // GET /api/ghost-scraper/stats — covered by namespace middleware
  app.get("/api/ghost-scraper/stats", async (_req, res) => {
    try {
      const stats = await storage.getGhostScraperStats();
      res.json(stats);
    } catch { res.status(500).json({ error: "Failed to fetch stats" }); }
  });

  // GET /api/ghost-scraper/opportunities — list with full filters
  app.get("/api/ghost-scraper/opportunities", async (req, res) => {
    try {
      const filters: { locationId?: string; clientId?: string; groupId?: string; status?: string; actionState?: string; commentStatus?: string } = {};
      if (req.query.locationId) filters.locationId = req.query.locationId as string;
      if (req.query.clientId) filters.clientId = req.query.clientId as string;
      if (req.query.groupId) filters.groupId = req.query.groupId as string;
      if (req.query.status) filters.status = req.query.status as string;
      if (req.query.actionState) filters.actionState = req.query.actionState as string;
      if (req.query.commentStatus) filters.commentStatus = req.query.commentStatus as string;
      res.json(await storage.getAllFbLeads(filters));
    } catch { res.status(500).json({ error: "Failed to fetch opportunities" }); }
  });

  // POST /api/ghost-scraper/opportunities — ingest from external worker (dedup by postUrl)
  app.post("/api/ghost-scraper/opportunities", async (req, res) => {
    try {
      const existing = await storage.getFbLeadByPostUrl(req.body.postUrl);
      if (existing) return res.status(200).json({ ...existing, _deduplicated: true });
      const lead = await storage.createFbLead(req.body);
      res.status(201).json(lead);
    } catch (err: any) {
      if (err?.code === "23505") return res.status(200).json({ _deduplicated: true });
      res.status(500).json({ error: "Failed to create opportunity" });
    }
  });

  // PATCH /api/ghost-scraper/opportunities/:id — update status / actionState / fields
  app.patch("/api/ghost-scraper/opportunities/:id", async (req, res) => {
    try {
      const updated = await storage.updateFbLead(req.params.id, req.body);
      res.json(updated);
    } catch { res.status(500).json({ error: "Failed to update opportunity" }); }
  });

  // GET /api/ghost-scraper/opportunities/:id/actions — get action logs
  app.get("/api/ghost-scraper/opportunities/:id/actions", async (req, res) => {
    try {
      res.json(await storage.getFbOpportunityActions(req.params.id));
    } catch { res.status(500).json({ error: "Failed to fetch actions" }); }
  });

  // POST /api/ghost-scraper/opportunity-actions — log an action attempt
  app.post("/api/ghost-scraper/opportunity-actions", async (req, res) => {
    try {
      const action = await storage.createFbOpportunityAction(req.body);
      res.status(201).json(action);
    } catch { res.status(500).json({ error: "Failed to create action log" }); }
  });

  // GET /api/ghost-scraper/errors — list system errors with filters
  app.get("/api/ghost-scraper/errors", async (req, res) => {
    try {
      const filters: { marketId?: string; severity?: string; resolved?: boolean } = {};
      if (req.query.marketId) filters.marketId = req.query.marketId as string;
      if (req.query.severity) filters.severity = req.query.severity as string;
      if (req.query.resolved !== undefined) filters.resolved = req.query.resolved === "true";
      res.json(await storage.getAllFbSystemErrors(filters));
    } catch { res.status(500).json({ error: "Failed to fetch errors" }); }
  });

  // POST /api/ghost-scraper/errors — ingest error from external worker
  app.post("/api/ghost-scraper/errors", async (req, res) => {
    try {
      if (!req.body.message) {
        return res.status(400).json({ error: "message is required" });
      }
      const payload = {
        source: "bot",
        severity: "error",
        ...req.body,
      };
      const error = await storage.createFbSystemError(payload);
      res.status(201).json(error);
    } catch (err) {
      console.error("[ghost-scraper/errors]", err);
      res.status(500).json({ error: "Failed to log error" });
    }
  });

  // PATCH /api/ghost-scraper/errors/:id/resolve — mark error as resolved
  app.patch("/api/ghost-scraper/errors/:id/resolve", async (req, res) => {
    try {
      const updated = await storage.resolveFbSystemError(req.params.id);
      res.json(updated);
    } catch { res.status(500).json({ error: "Failed to resolve error" }); }
  });

  // PATCH /api/ghost-scraper/groups/:id/scan-meta — update last scanned metadata from worker
  app.patch("/api/ghost-scraper/groups/:id/scan-meta", async (req, res) => {
    try {
      const { lastScannedAt, lastSuccessAt, lastErrorAt } = req.body;
      const updates: Record<string, any> = {};
      if (lastScannedAt) updates.lastScannedAt = new Date(lastScannedAt);
      if (lastSuccessAt) updates.lastSuccessAt = new Date(lastSuccessAt);
      if (lastErrorAt) updates.lastErrorAt = new Date(lastErrorAt);
      const updated = await storage.updateFbGroup(req.params.id, updates);
      res.json(updated);
    } catch { res.status(500).json({ error: "Failed to update group scan meta" }); }
  });

  // PATCH /api/ghost-scraper/account-slots/:id/link-meta — update account slot metadata from worker
  app.patch("/api/ghost-scraper/account-slots/:id/link-meta", async (req, res) => {
    try {
      const { externalReferenceId, lastLinkedAt, notes } = req.body;
      const updates: Record<string, any> = {};
      if (externalReferenceId !== undefined) updates.externalReferenceId = externalReferenceId;
      if (lastLinkedAt) updates.lastLinkedAt = new Date(lastLinkedAt);
      if (notes !== undefined) updates.notes = notes;
      const updated = await storage.updateFbAccount(req.params.id, updates);
      res.json(updated);
    } catch { res.status(500).json({ error: "Failed to update account slot meta" }); }
  });

  // POST /api/ghost-scraper/scout/callback — VPS pushes per-group scout results
  app.post("/api/ghost-scraper/scout/callback", async (req, res) => {
    const { jobId, groupUrl, decision, reason, samplePosts, matchingPosts, marketId, clientId, accountId } = req.body;
    if (!jobId || !groupUrl || !decision) {
      return res.status(400).json({ error: "jobId, groupUrl, and decision are required" });
    }
    if (decision !== "approve" && decision !== "skip") {
      return res.status(400).json({ error: "decision must be 'approve' or 'skip'" });
    }
    // Resolve effective samplePosts: prefer explicit field, fall back to matchingPosts
    const effectiveSamplePosts: string[] | null =
      Array.isArray(samplePosts) && samplePosts.length > 0
        ? samplePosts
        : Array.isArray(matchingPosts) && matchingPosts.length > 0
          ? matchingPosts.map((p: unknown) => (typeof p === "string" ? p : JSON.stringify(p)))
          : null;
    try {
      // Ensure the parent job row exists before inserting the FK-constrained result
      if (marketId) {
        await storage.upsertScoutJobById(jobId, {
          marketId,
          clientId: clientId || null,
          accountId: accountId || null,
          groupUrls: [groupUrl],
        });
      }
      await storage.addScoutResult({
        jobId,
        groupUrl,
        decision,
        reason: reason || null,
        samplePosts: effectiveSamplePosts,
      });
      const data = await storage.getScoutJob(jobId);
      if (data) {
        const allDone = data.job.groupUrls.every(url =>
          data.results.some(r => r.groupUrl === url && r.decision)
        );
        if (allDone) {
          await storage.updateScoutJob(jobId, { status: "complete", completedAt: new Date() });
        }
      }
      res.json({ success: true });
    } catch (err) {
      console.error("[ghost-scraper/scout/callback]", err);
      res.status(500).json({ error: "Failed to record scout result" });
    }
  });

  return httpServer;
}

// Helper: slugify name
function slugify(name: string): string {
  return name
    .toLowerCase()
    .trim()
    .replace(/\s+/g, "-")
    .replace(/[^a-z0-9-]/g, "")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "");
}

// Helper function for phone normalization
function normalizePhone(raw: string): string {
  const digits = raw.replace(/\D/g, "");
  if (digits.length === 10) {
    return `+1${digits}`;
  } else if (digits.length === 11 && digits.startsWith("1")) {
    return `+${digits}`;
  }
  return raw;
}

// Helper function to extract nested field values using dot notation
function extractFieldValue(obj: Record<string, any>, path: string | undefined): string | undefined {
  if (!path || !obj) return undefined;
  
  const parts = path.split(".");
  let current: any = obj;
  
  for (const part of parts) {
    if (current === null || current === undefined) return undefined;
    current = current[part];
  }
  
  return current !== null && current !== undefined ? String(current) : undefined;
}

// Helper: Parse object storage path
function parseObjectPath(path: string): { bucketName: string; objectName: string } {
  if (!path.startsWith("/")) path = `/${path}`;
  const pathParts = path.split("/");
  if (pathParts.length < 3) throw new Error("Invalid path");
  const bucketName = pathParts[1];
  const objectName = pathParts.slice(2).join("/");
  return { bucketName, objectName };
}

// Helper: Generate signed PDF with signature page
async function generateSignedPdf(
  originalPdfStorageKey: string,
  signerName: string,
  signerDate: string,
  signatureImageStorageKey: string,
  signedAt: Date,
  ipAddress: string | null
): Promise<{ signedPdfBuffer: Buffer; signedPdfStorageKey: string }> {
  const privateObjectDir = process.env.PRIVATE_OBJECT_DIR || "";
  
  // Download original PDF
  const { bucketName, objectName } = parseObjectPath(
    originalPdfStorageKey.startsWith("/objects/") 
      ? `${privateObjectDir}/${originalPdfStorageKey.slice(9)}` 
      : originalPdfStorageKey
  );
  const bucket = objectStorageClient.bucket(bucketName);
  const pdfFile = bucket.file(objectName);
  const [originalPdfBuffer] = await pdfFile.download();

  // Download signature image
  const sigPath = signatureImageStorageKey.startsWith("/objects/")
    ? `${privateObjectDir}/${signatureImageStorageKey.slice(9)}`
    : signatureImageStorageKey;
  const { bucketName: sigBucket, objectName: sigObject } = parseObjectPath(sigPath);
  const sigFile = objectStorageClient.bucket(sigBucket).file(sigObject);
  const [signatureBuffer] = await sigFile.download();

  // Load the original PDF
  const pdfDoc = await PDFDocument.load(originalPdfBuffer);
  const font = await pdfDoc.embedFont(StandardFonts.Helvetica);
  const boldFont = await pdfDoc.embedFont(StandardFonts.HelveticaBold);

  // Add a new signature page
  const page = pdfDoc.addPage([612, 792]); // US Letter
  const { width, height } = page.getSize();

  // Title
  page.drawText("SIGNATURE PAGE", {
    x: 50,
    y: height - 60,
    size: 18,
    font: boldFont,
    color: rgb(0, 0, 0),
  });

  // Horizontal line
  page.drawLine({
    start: { x: 50, y: height - 75 },
    end: { x: width - 50, y: height - 75 },
    thickness: 1,
    color: rgb(0.7, 0.7, 0.7),
  });

  // Signer info
  const labelX = 50;
  const valueX = 180;
  let currentY = height - 120;

  page.drawText("Signed By:", { x: labelX, y: currentY, size: 12, font: boldFont });
  page.drawText(signerName, { x: valueX, y: currentY, size: 12, font });
  currentY -= 25;

  page.drawText("Date Signed:", { x: labelX, y: currentY, size: 12, font: boldFont });
  page.drawText(signerDate, { x: valueX, y: currentY, size: 12, font });
  currentY -= 25;

  page.drawText("Signed At:", { x: labelX, y: currentY, size: 12, font: boldFont });
  page.drawText(signedAt.toISOString(), { x: valueX, y: currentY, size: 12, font });
  currentY -= 25;

  if (ipAddress) {
    page.drawText("IP Address:", { x: labelX, y: currentY, size: 12, font: boldFont });
    page.drawText(ipAddress, { x: valueX, y: currentY, size: 12, font });
    currentY -= 25;
  }

  currentY -= 30;
  page.drawText("Signature:", { x: labelX, y: currentY, size: 12, font: boldFont });
  currentY -= 20;

  // Embed signature image
  try {
    const signatureImage = await pdfDoc.embedPng(signatureBuffer);
    const maxWidth = 300;
    const maxHeight = 100;
    const scale = Math.min(maxWidth / signatureImage.width, maxHeight / signatureImage.height);
    page.drawImage(signatureImage, {
      x: labelX,
      y: currentY - (signatureImage.height * scale),
      width: signatureImage.width * scale,
      height: signatureImage.height * scale,
    });
  } catch (e) {
    page.drawText("[Signature on file]", { x: labelX, y: currentY - 20, size: 11, font, color: rgb(0.5, 0.5, 0.5) });
  }

  // Footer
  page.drawText("This document was electronically signed.", {
    x: 50,
    y: 50,
    size: 9,
    font,
    color: rgb(0.5, 0.5, 0.5),
  });

  // Save the signed PDF
  const signedPdfBytes = await pdfDoc.save();
  const signedPdfBuffer = Buffer.from(signedPdfBytes);

  // Upload signed PDF
  const signedPdfId = `signed-${Date.now()}-${Math.random().toString(36).slice(2)}`;
  const signedPdfPath = `${privateObjectDir}/uploads/${signedPdfId}`;
  const { bucketName: uploadBucket, objectName: uploadObject } = parseObjectPath(signedPdfPath);
  const uploadFile = objectStorageClient.bucket(uploadBucket).file(uploadObject);
  await uploadFile.save(signedPdfBuffer, { contentType: "application/pdf" });

  return {
    signedPdfBuffer,
    signedPdfStorageKey: `/objects/uploads/${signedPdfId}`,
  };
}
