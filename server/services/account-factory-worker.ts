// Account Factory Worker - Puppeteer automation for Nextdoor signup
import puppeteer from "puppeteer-extra";
import StealthPlugin from "puppeteer-extra-plugin-stealth";
import { Browser, Page } from "puppeteer";
import { TextVerifiedService } from "./textverified";
import { storage } from "../storage";
import type { AccountFactoryJob } from "@shared/schema";

// Add stealth plugin to avoid detection
puppeteer.use(StealthPlugin());

interface WorkerConfig {
  textVerifiedApiKey: string;
  headless?: boolean;
}

export class AccountFactoryWorker {
  private config: WorkerConfig;
  private textVerified: TextVerifiedService;
  private isRunning = false;

  constructor(config: WorkerConfig) {
    this.config = config;
    this.textVerified = new TextVerifiedService(config.textVerifiedApiKey);
  }

  // Parse proxy string into Puppeteer format
  private parseProxy(proxyString: string): { server: string; username?: string; password?: string } {
    // Format: http://username:password@host:port
    try {
      const url = new URL(proxyString);
      return {
        server: `${url.protocol}//${url.hostname}:${url.port}`,
        username: url.username || undefined,
        password: url.password || undefined,
      };
    } catch {
      // Fallback: assume it's just host:port
      return { server: proxyString };
    }
  }

  // Launch browser with proxy
  private async launchBrowser(proxyString: string): Promise<Browser> {
    const proxy = this.parseProxy(proxyString);
    
    const browser = await puppeteer.launch({
      headless: this.config.headless ?? true,
      args: [
        `--proxy-server=${proxy.server}`,
        "--no-sandbox",
        "--disable-setuid-sandbox",
        "--disable-dev-shm-usage",
        "--disable-accelerated-2d-canvas",
        "--disable-gpu",
        "--window-size=1280,800",
      ],
    });

    return browser;
  }

  // Configure page with proxy auth and realistic settings
  private async configurePage(page: Page, proxyString: string): Promise<void> {
    const proxy = this.parseProxy(proxyString);
    
    // Set proxy authentication if needed
    if (proxy.username && proxy.password) {
      await page.authenticate({
        username: proxy.username,
        password: proxy.password,
      });
    }

    // Set realistic viewport
    await page.setViewport({ width: 1280, height: 800 });

    // Set user agent
    await page.setUserAgent(
      "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36"
    );
  }

  // Random delay for human-like behavior
  private async humanDelay(min: number = 500, max: number = 2000): Promise<void> {
    const delay = Math.floor(Math.random() * (max - min + 1)) + min;
    await new Promise(resolve => setTimeout(resolve, delay));
  }

  // Type with human-like speed
  private async humanType(page: Page, selector: string, text: string): Promise<void> {
    await page.waitForSelector(selector, { visible: true });
    await page.click(selector);
    await this.humanDelay(100, 300);
    
    for (const char of text) {
      await page.keyboard.type(char, { delay: Math.floor(Math.random() * 100) + 50 });
    }
  }

  // Process a single job
  async processJob(job: AccountFactoryJob): Promise<void> {
    let browser: Browser | null = null;
    
    try {
      console.log(`[AccountFactory] Processing job ${job.id} for ${job.firstName} ${job.lastName}`);
      
      // Update job status to in_progress
      await storage.updateAccountFactoryJob(job.id, { status: "in_progress" });

      // Launch browser with proxy
      browser = await this.launchBrowser(job.proxyString);
      const page = await browser.newPage();
      await this.configurePage(page, job.proxyString);

      // Navigate to Nextdoor signup
      console.log("[AccountFactory] Navigating to Nextdoor signup...");
      await page.goto("https://nextdoor.com/join/", { waitUntil: "networkidle2", timeout: 60000 });
      await this.humanDelay(2000, 4000);

      // Fill signup form
      console.log("[AccountFactory] Filling signup form...");
      
      // First name
      await this.humanType(page, 'input[name="firstName"], input[data-testid="first-name"]', job.firstName);
      await this.humanDelay();
      
      // Last name
      await this.humanType(page, 'input[name="lastName"], input[data-testid="last-name"]', job.lastName);
      await this.humanDelay();
      
      // Email
      await this.humanType(page, 'input[name="email"], input[type="email"]', job.generatedEmail);
      await this.humanDelay();
      
      // Password
      await this.humanType(page, 'input[name="password"], input[type="password"]', job.password);
      await this.humanDelay(1000, 2000);

      // Click signup/continue button
      const signupButton = await page.$('button[type="submit"], button[data-testid="signup-button"]');
      if (signupButton) {
        await signupButton.click();
        await this.humanDelay(3000, 5000);
      }

      // Wait for phone verification screen
      console.log("[AccountFactory] Waiting for phone verification screen...");
      await page.waitForSelector('input[type="tel"], input[name="phone"]', { timeout: 30000 });

      // Update status to verifying
      await storage.updateAccountFactoryJob(job.id, { status: "verifying" });

      // Rent a phone number from TextVerified
      console.log("[AccountFactory] Renting phone number from TextVerified...");
      const rental = await this.textVerified.rentNumber();
      
      await storage.updateAccountFactoryJob(job.id, {
        phoneNumber: rental.number,
        verificationId: rental.id,
      });

      // Enter phone number
      await this.humanType(page, 'input[type="tel"], input[name="phone"]', rental.number);
      await this.humanDelay();

      // Click send code button
      const sendCodeButton = await page.$('button[type="submit"], button:has-text("Send"), button:has-text("Verify")');
      if (sendCodeButton) {
        await sendCodeButton.click();
        console.log("[AccountFactory] Code sent, polling for SMS...");
        await this.humanDelay(2000, 3000);
      }

      // Poll for SMS code
      const smsCode = await this.textVerified.pollForCode(rental.id);
      
      if (!smsCode) {
        throw new Error("Failed to receive SMS verification code");
      }

      console.log(`[AccountFactory] Received SMS code: ${smsCode}`);
      await storage.updateAccountFactoryJob(job.id, { smsCode });

      // Enter verification code
      await this.humanType(page, 'input[name="code"], input[data-testid="verification-code"]', smsCode);
      await this.humanDelay();

      // Submit verification
      const verifyButton = await page.$('button[type="submit"], button:has-text("Verify"), button:has-text("Continue")');
      if (verifyButton) {
        await verifyButton.click();
        await this.humanDelay(3000, 5000);
      }

      // Check if verification was successful
      console.log("[AccountFactory] Checking verification status...");
      await this.humanDelay(5000, 6000);

      // Export cookies
      const cookies = await page.cookies();
      const cookiesJson = JSON.stringify(cookies);

      // Create bot record
      const bot = await storage.createScraperBot({
        name: `${job.firstName} ${job.lastName}`,
        platform: "nextdoor",
        username: job.generatedEmail,
        password: job.password,
        proxyString: job.proxyString,
        status: "active",
        cookies: cookiesJson,
      });

      // Update job as completed
      await storage.updateAccountFactoryJob(job.id, {
        status: "completed",
        cookies: cookiesJson,
        botId: bot.id,
      });

      console.log(`[AccountFactory] Job ${job.id} completed successfully! Bot ID: ${bot.id}`);

    } catch (error) {
      console.error(`[AccountFactory] Job ${job.id} failed:`, error);
      
      await storage.updateAccountFactoryJob(job.id, {
        status: "failed",
        errorMessage: error instanceof Error ? error.message : "Unknown error",
      });
    } finally {
      if (browser) {
        await browser.close();
      }
    }
  }

  // Process all pending jobs
  async processPendingJobs(): Promise<void> {
    if (this.isRunning) {
      console.log("[AccountFactory] Worker already running");
      return;
    }

    this.isRunning = true;
    
    try {
      const jobs = await storage.getAllAccountFactoryJobs();
      const pendingJobs = jobs.filter(j => j.status === "pending");
      
      console.log(`[AccountFactory] Found ${pendingJobs.length} pending jobs`);
      
      // Process jobs sequentially to avoid RAM issues
      for (const job of pendingJobs) {
        await this.processJob(job);
        // Add delay between jobs for anti-detection
        await this.humanDelay(5000, 10000);
      }
    } finally {
      this.isRunning = false;
    }
  }
}

// Singleton instance for running the worker
let workerInstance: AccountFactoryWorker | null = null;

export async function startAccountFactoryWorker(apiKey: string): Promise<void> {
  workerInstance = new AccountFactoryWorker({
    textVerifiedApiKey: apiKey,
    headless: true,
  });
  
  await workerInstance.processPendingJobs();
}

export function getAccountFactoryWorker(): AccountFactoryWorker | null {
  return workerInstance;
}
