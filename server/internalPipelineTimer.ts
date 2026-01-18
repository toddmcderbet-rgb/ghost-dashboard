import { storage } from "./storage";
import { 
  STAGE_DURATIONS, 
  STAGE_TRANSITIONS, 
  PAUSE_STAGES,
  type InternalLead 
} from "@shared/schema";

const POLL_INTERVAL = 10000; // 10 seconds

function replaceTokens(template: string, lead: InternalLead): string {
  let result = template;
  result = result.replace(/\{\{first_name\}\}/g, lead.firstName || lead.fullName.split(" ")[0] || "");
  result = result.replace(/\{\{full_name\}\}/g, lead.fullName || "");
  result = result.replace(/\{\{service_type\}\}/g, lead.serviceType || "landscaping");
  result = result.replace(/\{\{phone\}\}/g, lead.phone || "");
  return result;
}

async function sendSmsViaZapier(webhookUrl: string, phone: string, body: string): Promise<{ success: boolean; statusCode?: number; response?: string; error?: string }> {
  try {
    const payload = { phone, body };
    console.log(`[InternalPipeline] Sending SMS via Zapier: ${phone.substring(0, 6)}...`);
    
    const response = await fetch(webhookUrl, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    
    const responseText = await response.text();
    
    if (response.ok) {
      console.log(`[InternalPipeline] SMS sent successfully to ${phone.substring(0, 6)}...`);
      return { success: true, statusCode: response.status, response: responseText };
    } else {
      console.error(`[InternalPipeline] SMS failed: ${response.status} - ${responseText}`);
      return { success: false, statusCode: response.status, response: responseText, error: `HTTP ${response.status}` };
    }
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : "Unknown error";
    console.error(`[InternalPipeline] SMS error:`, errorMessage);
    return { success: false, error: errorMessage };
  }
}

async function processLead(lead: InternalLead, webhookUrl: string): Promise<void> {
  const stage = lead.stage;
  
  await storage.setLeadSending(lead.id, true);
  
  try {
    const template = await storage.getSmsTemplateByStage(stage);
    
    if (!template || !template.isActive || !template.template) {
      console.log(`[InternalPipeline] No active template for stage ${stage}, skipping send`);
      await transitionToNextStage(lead);
      return;
    }
    
    const messageBody = replaceTokens(template.template, lead);
    
    const messageLog = await storage.createMessageLog({
      leadId: lead.id,
      stage,
      messageBody,
      phone: lead.phone,
      status: "pending",
    });
    
    const result = await sendSmsViaZapier(webhookUrl, lead.phone, messageBody);
    
    await storage.updateMessageLogStatus(
      messageLog.id,
      result.success ? "sent" : "failed",
      result.statusCode,
      result.response,
      result.error
    );
    
    const now = new Date();
    await storage.updateInternalLead(lead.id, {
      lastSentAt: now,
      lastSentStage: stage,
    });
    
    await transitionToNextStage(lead);
    
  } catch (error) {
    console.error(`[InternalPipeline] Error processing lead ${lead.id}:`, error);
  } finally {
    await storage.setLeadSending(lead.id, false);
  }
}

async function transitionToNextStage(lead: InternalLead): Promise<void> {
  const nextStage = STAGE_TRANSITIONS[lead.stage];
  
  if (!nextStage) {
    console.log(`[InternalPipeline] Lead ${lead.id} at final stage ${lead.stage}`);
    await storage.updateInternalLead(lead.id, {
      nextFireAt: null,
      timerStatus: "paused",
    });
    return;
  }
  
  const now = new Date();
  const duration = STAGE_DURATIONS[nextStage];
  const nextFireAt = duration >= 0 ? new Date(now.getTime() + duration) : null;
  const isPauseStage = PAUSE_STAGES.includes(nextStage as any);
  
  await storage.updateInternalLead(lead.id, {
    stage: nextStage,
    stageEnteredAt: now,
    nextFireAt,
    timerStatus: isPauseStage ? "paused" : "running",
  });
  
  console.log(`[InternalPipeline] Lead ${lead.id} transitioned to ${nextStage}, next fire at ${nextFireAt?.toISOString() || "never"}`);
}

async function tick(): Promise<void> {
  try {
    const webhookUrl = await storage.getPipelineSetting("zapier_webhook_url");
    
    if (!webhookUrl) {
      return;
    }
    
    const leadsToFire = await storage.getLeadsReadyToFire();
    
    if (leadsToFire.length === 0) {
      return;
    }
    
    console.log(`[InternalPipeline] Processing ${leadsToFire.length} leads ready to fire`);
    
    for (const lead of leadsToFire) {
      await processLead(lead, webhookUrl);
      await new Promise(resolve => setTimeout(resolve, 500));
    }
    
  } catch (error) {
    console.error("[InternalPipeline] Timer tick error:", error);
  }
}

let timerInterval: NodeJS.Timeout | null = null;

export function startInternalPipelineTimer(): void {
  if (timerInterval) {
    console.log("[InternalPipeline] Timer already running");
    return;
  }
  
  console.log(`[InternalPipeline] Starting timer with ${POLL_INTERVAL / 1000}s interval`);
  
  tick();
  
  timerInterval = setInterval(tick, POLL_INTERVAL);
}

export function stopInternalPipelineTimer(): void {
  if (timerInterval) {
    clearInterval(timerInterval);
    timerInterval = null;
    console.log("[InternalPipeline] Timer stopped");
  }
}

export async function manuallyFireLead(leadId: string): Promise<{ success: boolean; error?: string }> {
  try {
    const lead = await storage.getInternalLeadById(leadId);
    if (!lead) {
      return { success: false, error: "Lead not found" };
    }
    
    const webhookUrl = await storage.getPipelineSetting("zapier_webhook_url");
    if (!webhookUrl) {
      return { success: false, error: "Zapier webhook URL not configured" };
    }
    
    await processLead(lead, webhookUrl);
    return { success: true };
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : "Unknown error";
    return { success: false, error: errorMessage };
  }
}
