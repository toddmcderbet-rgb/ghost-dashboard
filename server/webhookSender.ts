import crypto from "crypto";
import { InternalLandingPage } from "@shared/schema";

export interface WebhookLeadData {
  id: string;
  name: string;
  phone: string;
  phoneRaw: string;
  services: string;
  monthlyRevenueRange: string;
  qualified: boolean;
  createdAt: string;
}

export interface WebhookResult {
  success: boolean;
  statusCode?: number;
  responseSnippet?: string;
  errorMessage?: string;
}

export async function sendLandingPageWebhook(
  page: InternalLandingPage,
  lead: WebhookLeadData,
  isTest: boolean = false
): Promise<WebhookResult> {
  if (!page.webhookEnabled || !page.webhookUrl) {
    return { success: false, errorMessage: "Webhook not enabled or URL missing" };
  }

  const payload = {
    event: "lead.submitted",
    test: isTest,
    timestamp: new Date().toISOString(),
    landingPage: {
      id: page.id,
      name: page.name,
      slug: page.slug ? `/takeoff/${page.slug}` : "/takeoff",
    },
    lead: {
      id: lead.id,
      name: lead.name,
      phone: lead.phone,
      phoneRaw: lead.phoneRaw,
      services: lead.services,
      monthlyRevenueRange: lead.monthlyRevenueRange,
      qualified: lead.qualified,
      source: "internal_landing_page",
      createdAt: lead.createdAt,
    },
  };

  const body = JSON.stringify(payload);

  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    "X-GhostLeads-Event": "lead.submitted",
    "X-GhostLeads-Slug": page.slug ? `/takeoff/${page.slug}` : "/takeoff",
  };

  if (page.webhookSecret) {
    const signature = crypto
      .createHmac("sha256", page.webhookSecret)
      .update(body)
      .digest("hex");
    headers["X-GhostLeads-Signature"] = signature;
  }

  if (page.webhookHeaders) {
    try {
      const customHeaders = JSON.parse(page.webhookHeaders) as Array<{ key: string; value: string }>;
      for (const h of customHeaders) {
        if (h.key && h.value) {
          headers[h.key] = h.value;
        }
      }
    } catch (e) {
    }
  }

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 8000);

  try {
    const response = await fetch(page.webhookUrl, {
      method: "POST",
      headers,
      body,
      signal: controller.signal,
    });

    clearTimeout(timeoutId);

    let responseText = "";
    try {
      responseText = await response.text();
    } catch (e) {
    }

    const responseSnippet = responseText.slice(0, 500);

    if (response.ok) {
      return {
        success: true,
        statusCode: response.status,
        responseSnippet,
      };
    } else {
      return {
        success: false,
        statusCode: response.status,
        responseSnippet,
        errorMessage: `HTTP ${response.status}: ${response.statusText}`,
      };
    }
  } catch (error: any) {
    clearTimeout(timeoutId);

    if (error.name === "AbortError") {
      return {
        success: false,
        errorMessage: "Request timed out after 8 seconds",
      };
    }

    return {
      success: false,
      errorMessage: error.message || "Network error",
    };
  }
}

export async function sendLandingPageWebhookAsync(
  page: InternalLandingPage,
  lead: WebhookLeadData,
  logAttempt: (attempt: {
    landingPageId: string;
    submissionId?: string;
    targetUrl: string;
    success: boolean;
    statusCode?: number;
    responseSnippet?: string;
    errorMessage?: string;
    isTest: boolean;
  }) => Promise<void>,
  submissionId?: string
): Promise<void> {
  if (!page.webhookEnabled || !page.webhookUrl) {
    return;
  }

  const maxRetries = 2;
  let lastResult: WebhookResult = { success: false };

  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    if (attempt > 0) {
      await new Promise((resolve) => setTimeout(resolve, 1000 * Math.pow(2, attempt - 1)));
    }

    lastResult = await sendLandingPageWebhook(page, lead, false);

    if (lastResult.success) {
      break;
    }
  }

  try {
    await logAttempt({
      landingPageId: page.id,
      submissionId,
      targetUrl: page.webhookUrl,
      success: lastResult.success,
      statusCode: lastResult.statusCode,
      responseSnippet: lastResult.responseSnippet,
      errorMessage: lastResult.errorMessage,
      isTest: false,
    });
  } catch (e) {
    console.error("Failed to log webhook attempt:", e);
  }
}
