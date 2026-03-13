import { storage } from "./storage";
import { 
  STAGE_DURATIONS, 
  STAGE_TRANSITIONS, 
  PAUSE_STAGES,
  MEETING_STAGES,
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

function replaceMeetingTokens(template: string, lead: InternalLead): string {
  let result = replaceTokens(template, lead);
  
  if (lead.meetingScheduledAtET) {
    const meetingTime = new Date(lead.meetingScheduledAtET);
    const etTimeStr = meetingTime.toLocaleString("en-US", {
      timeZone: "America/New_York",
      month: "short", day: "numeric", hour: "numeric", minute: "2-digit", hour12: true,
    });
    
    let localTimeStr = etTimeStr;
    if (lead.timezone) {
      try {
        localTimeStr = meetingTime.toLocaleString("en-US", {
          timeZone: lead.timezone,
          month: "short", day: "numeric", hour: "numeric", minute: "2-digit", hour12: true,
        });
      } catch { localTimeStr = etTimeStr; }
    }
    
    result = result.replace(/\{\{meeting_time_et\}\}/g, etTimeStr);
    result = result.replace(/\{\{meeting_time_local\}\}/g, localTimeStr);
  }
  
  result = result.replace(/\{\{meeting_link\}\}/g, lead.meetingLink || "");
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

async function sendMeetingStageMessage(
  lead: InternalLead,
  templateStage: string,
  nextStage: string,
  webhookUrl: string
): Promise<void> {
  await storage.setLeadSending(lead.id, true);
  
  try {
    const template = await storage.getSmsTemplateByStage(templateStage);
    
    if (template && template.isActive && template.template) {
      const messageBody = replaceMeetingTokens(template.template, lead);
      
      const messageLog = await storage.createMessageLog({
        leadId: lead.id,
        stage: nextStage,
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
    } else {
      console.log(`[MeetingPipeline] No active template for ${templateStage}, skipping send`);
    }
    
    const now = new Date();
    await storage.updateInternalLead(lead.id, {
      stage: nextStage,
      stageEnteredAt: now,
      lastSentAt: now,
      lastSentStage: nextStage,
      meetingAutomationStatus: nextStage,
    });
    
    console.log(`[MeetingPipeline] Lead ${lead.id} moved to ${nextStage}`);
  } catch (error) {
    console.error(`[MeetingPipeline] Error processing lead ${lead.id}:`, error);
  } finally {
    await storage.setLeadSending(lead.id, false);
  }
}

function getMeetingDayReminderTimeUTC(meetingTimeUTC: Date): Date {
  // Day-of reminder fires at 9:00 AM ET on the meeting day
  // Convert meeting time to ET date, then find 9 AM ET on that day in UTC
  const meetingDateET = meetingTimeUTC.toLocaleDateString("en-US", { timeZone: "America/New_York" });
  const [month, day, year] = meetingDateET.split("/");
  const dateStr = `${year}-${month.padStart(2, "0")}-${day.padStart(2, "0")}`;
  
  // Find ET offset on this date using the same method as the endpoint
  const etFormatter = new Intl.DateTimeFormat("en-US", {
    timeZone: "America/New_York",
    hour: "2-digit", hour12: false,
  });
  const checkDate = new Date(`${dateStr}T12:00:00Z`);
  const etHour = parseInt(etFormatter.format(checkDate));
  const etOffsetHours = etHour - 12; // -4 (EDT) or -5 (EST)
  
  // 9 AM ET in UTC = 9 - etOffsetHours (e.g., 9 - (-4) = 13:00 UTC for EDT)
  const reminderUTC = new Date(`${dateStr}T00:00:00Z`);
  reminderUTC.setUTCHours(9 - etOffsetHours, 0, 0, 0);
  return reminderUTC;
}

async function processMeetingLeads(webhookUrl: string): Promise<void> {
  const allLeads = await storage.getAllInternalLeads();
  const meetingLeads = allLeads.filter(
    l => MEETING_STAGES.includes(l.stage as any) && !l.isSending && l.meetingScheduledAtET
  );
  
  if (meetingLeads.length === 0) return;
  
  const now = new Date();
  
  for (const lead of meetingLeads) {
    const meetingTimeUTC = new Date(lead.meetingScheduledAtET!);
    const msUntilMeeting = meetingTimeUTC.getTime() - now.getTime();
    
    // Guard: require minimum 2 seconds between stage transitions to prevent fast-forwarding
    if (lead.stageEnteredAt) {
      const stageAge = now.getTime() - new Date(lead.stageEnteredAt).getTime();
      if (stageAge < 5000) continue; // skip if entered stage less than 5s ago
    }
    
    // STAGE: MEETING_SCHEDULED → send confirmation immediately
    if (lead.stage === "MEETING_SCHEDULED") {
      await sendMeetingStageMessage(lead, "MEETING_CONFIRMATION", "MEETING_CONFIRMATION_SENT", webhookUrl);
      await new Promise(resolve => setTimeout(resolve, 500));
      continue;
    }
    
    // STAGE: MEETING_CONFIRMATION_SENT → wait until 9 AM ET on meeting day
    if (lead.stage === "MEETING_CONFIRMATION_SENT") {
      const dayOfReminderUTC = getMeetingDayReminderTimeUTC(meetingTimeUTC);
      
      // Only fire if we've reached or passed 9 AM ET on the meeting day
      if (now.getTime() >= dayOfReminderUTC.getTime()) {
        // But skip if meeting is already past (don't send day-of for past meetings)
        if (msUntilMeeting <= 0) {
          console.log(`[MeetingPipeline] Meeting already passed for lead ${lead.id}, skipping to MEETING_COMPLETED`);
          await storage.updateInternalLead(lead.id, {
            stage: "MEETING_COMPLETED",
            stageEnteredAt: now,
            meetingAutomationStatus: "MEETING_COMPLETED",
          });
          continue;
        }
        await sendMeetingStageMessage(lead, "MEETING_DAY_REMINDER", "MEETING_DAY_REMINDER_SENT", webhookUrl);
        await new Promise(resolve => setTimeout(resolve, 500));
      }
      continue;
    }
    
    // STAGE: MEETING_DAY_REMINDER_SENT → wait until 1 hour before meeting
    if (lead.stage === "MEETING_DAY_REMINDER_SENT") {
      // If meeting already passed, skip to completed
      if (msUntilMeeting <= 0) {
        console.log(`[MeetingPipeline] Meeting already passed for lead ${lead.id}, skipping to MEETING_COMPLETED`);
        await storage.updateInternalLead(lead.id, {
          stage: "MEETING_COMPLETED",
          stageEnteredAt: now,
          meetingAutomationStatus: "MEETING_COMPLETED",
        });
        continue;
      }
      // Fire when 1 hour or less remains
      if (msUntilMeeting <= 60 * 60 * 1000) {
        await sendMeetingStageMessage(lead, "MEETING_ONE_HOUR", "MEETING_1HR_REMINDER_SENT", webhookUrl);
        await new Promise(resolve => setTimeout(resolve, 500));
      }
      continue;
    }
    
    // STAGE: MEETING_1HR_REMINDER_SENT → wait until 5 minutes before meeting
    if (lead.stage === "MEETING_1HR_REMINDER_SENT") {
      if (msUntilMeeting <= 0) {
        console.log(`[MeetingPipeline] Meeting already passed for lead ${lead.id}, skipping to MEETING_COMPLETED`);
        await storage.updateInternalLead(lead.id, {
          stage: "MEETING_COMPLETED",
          stageEnteredAt: now,
          meetingAutomationStatus: "MEETING_COMPLETED",
        });
        continue;
      }
      if (msUntilMeeting <= 5 * 60 * 1000) {
        await sendMeetingStageMessage(lead, "MEETING_FIVE_MIN", "MEETING_5MIN_REMINDER_SENT", webhookUrl);
        await new Promise(resolve => setTimeout(resolve, 500));
      }
      continue;
    }
    
    // STAGE: MEETING_5MIN_REMINDER_SENT → wait until meeting time passes
    if (lead.stage === "MEETING_5MIN_REMINDER_SENT") {
      if (msUntilMeeting <= 0) {
        await storage.updateInternalLead(lead.id, {
          stage: "MEETING_COMPLETED",
          stageEnteredAt: now,
          meetingAutomationStatus: "MEETING_COMPLETED",
        });
        console.log(`[MeetingPipeline] Lead ${lead.id} moved to MEETING_COMPLETED`);
      }
      continue;
    }
  }
}

async function tick(): Promise<void> {
  try {
    const webhookUrl = await storage.getPipelineSetting("zapier_webhook_url");
    const meetingWebhookUrl = await storage.getPipelineSetting("meeting_webhook_url");
    const effectiveMeetingUrl = (meetingWebhookUrl && meetingWebhookUrl.trim()) || webhookUrl;
    
    if (webhookUrl) {
      const leadsToFire = await storage.getLeadsReadyToFire();
      
      if (leadsToFire.length > 0) {
        console.log(`[InternalPipeline] Processing ${leadsToFire.length} leads ready to fire`);
        
        for (const lead of leadsToFire) {
          await processLead(lead, webhookUrl);
          await new Promise(resolve => setTimeout(resolve, 500));
        }
      }
    }
    
    if (effectiveMeetingUrl) {
      await processMeetingLeads(effectiveMeetingUrl);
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
