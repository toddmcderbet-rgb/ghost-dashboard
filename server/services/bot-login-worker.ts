// Bot Login Worker - Logs into Nextdoor with existing credentials
import type { Browser, Page } from "puppeteer";
import { storage } from "../storage";
import type { ScraperBot } from "@shared/schema";

let realBrowserConnect: any = null;

async function getRealBrowserConnect() {
  if (!realBrowserConnect) {
    const module = await import("puppeteer-real-browser");
    realBrowserConnect = module.connect;
  }
  return realBrowserConnect;
}

interface LoginResult {
  success: boolean;
  cookies?: string;
  errorMessage?: string;
}

export class BotLoginWorker {
  private headless: boolean;

  constructor(headless: boolean = false) {
    this.headless = headless;
  }

  private parseProxy(proxyString: string): { host: string; port: number; username: string; password: string } | null {
    try {
      const url = new URL(proxyString);
      return {
        host: url.hostname,
        port: parseInt(url.port, 10),
        username: decodeURIComponent(url.username),
        password: decodeURIComponent(url.password),
      };
    } catch (e) {
      console.error("[BotLogin] Failed to parse proxy:", proxyString);
      return null;
    }
  }

  private async delay(ms: number): Promise<void> {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }

  private async humanType(page: Page, selector: string, text: string): Promise<void> {
    await page.focus(selector);
    await this.delay(100 + Math.random() * 200);
    
    for (const char of text) {
      await page.keyboard.type(char);
      await this.delay(50 + Math.random() * 100);
    }
  }

  async loginBot(bot: ScraperBot): Promise<LoginResult> {
    console.log(`[BotLogin] Starting login for bot: ${bot.name}`);
    
    const proxy = this.parseProxy(bot.proxyString);
    if (!proxy) {
      return { success: false, errorMessage: "Invalid proxy string" };
    }

    let browser: Browser | null = null;
    let page: Page | null = null;

    try {
      const connect = await getRealBrowserConnect();
      
      console.log(`[BotLogin] Launching browser with proxy ${proxy.host}:${proxy.port}`);
      
      const result = await connect({
        headless: this.headless,
        args: [
          "--no-sandbox",
          "--disable-setuid-sandbox",
          "--disable-dev-shm-usage",
          "--disable-blink-features=AutomationControlled",
          `--proxy-server=http://${proxy.host}:${proxy.port}`,
        ],
        customConfig: {},
        turnstile: true,
        connectOption: {},
        disableXvfb: false,
        ignoreAllFlags: false,
        proxy: {
          host: proxy.host,
          port: proxy.port,
          username: proxy.username,
          password: proxy.password,
        }
      });

      browser = result.browser;
      page = result.page;

      console.log("[BotLogin] Browser launched, navigating to login page...");

      await page.goto("https://nextdoor.com/login/", {
        waitUntil: "networkidle2",
        timeout: 60000,
      });

      await this.delay(2000 + Math.random() * 2000);

      console.log("[BotLogin] On login page, URL:", page.url());

      const emailSelector = 'input[type="email"], input[name="email"], input[aria-label*="email" i]';
      const passwordSelector = 'input[type="password"], input[name="password"]';

      await page.waitForSelector(emailSelector, { timeout: 30000 });
      console.log("[BotLogin] Found email input");

      await this.humanType(page, emailSelector, bot.username);
      console.log("[BotLogin] Entered email");

      await this.delay(500 + Math.random() * 500);

      await page.waitForSelector(passwordSelector, { timeout: 30000 });
      console.log("[BotLogin] Found password input");

      await this.humanType(page, passwordSelector, bot.password);
      console.log("[BotLogin] Entered password");

      await this.delay(500 + Math.random() * 500);

      const submitSelector = 'button[type="submit"], button[data-testid="login-button"], button:has-text("Sign in"), button:has-text("Log in")';
      
      try {
        await page.waitForSelector(submitSelector, { timeout: 5000 });
        await page.click(submitSelector);
      } catch {
        console.log("[BotLogin] No submit button found, pressing Enter");
        await page.keyboard.press("Enter");
      }

      console.log("[BotLogin] Submitted login form, waiting for redirect...");

      await this.delay(5000);

      const currentUrl = page.url();
      console.log("[BotLogin] After submit, URL:", currentUrl);

      if (currentUrl.includes("/feed") || currentUrl.includes("/nearby") || currentUrl.includes("/news_feed")) {
        console.log("[BotLogin] Login successful! On feed page.");
        
        const cookies = await page.cookies();
        const cookiesJson = JSON.stringify(cookies);

        await browser.close();

        return {
          success: true,
          cookies: cookiesJson,
        };
      }

      if (currentUrl.includes("/verify") || currentUrl.includes("/challenge")) {
        await browser.close();
        return {
          success: false,
          errorMessage: "Login requires 2FA verification. Please check your email/phone.",
        };
      }

      const pageContent = await page.content();
      
      if (pageContent.includes("incorrect") || pageContent.includes("Invalid") || pageContent.includes("wrong password")) {
        await browser.close();
        return {
          success: false,
          errorMessage: "Invalid email or password",
        };
      }

      await browser.close();
      return {
        success: false,
        errorMessage: `Login failed. Ended on URL: ${currentUrl}`,
      };

    } catch (error) {
      console.error("[BotLogin] Error during login:", error);
      
      if (browser) {
        try {
          await browser.close();
        } catch (e) {
          console.error("[BotLogin] Failed to close browser:", e);
        }
      }

      return {
        success: false,
        errorMessage: error instanceof Error ? error.message : String(error),
      };
    }
  }
}

export async function loginScraperBot(botId: string): Promise<LoginResult> {
  const bot = await storage.getScraperBotById(botId);
  
  if (!bot) {
    return { success: false, errorMessage: "Bot not found" };
  }

  if (bot.platform !== "nextdoor") {
    return { success: false, errorMessage: "Only Nextdoor bots are supported" };
  }

  const worker = new BotLoginWorker(false);
  const result = await worker.loginBot(bot);

  if (result.success && result.cookies) {
    await storage.updateScraperBot(botId, {
      cookies: result.cookies,
      status: "active",
      errorMessage: null,
      lastActiveAt: new Date(),
    });
    console.log(`[BotLogin] Bot ${bot.name} logged in and cookies saved`);
  } else {
    await storage.updateScraperBot(botId, {
      status: "error",
      errorMessage: result.errorMessage,
    });
    console.log(`[BotLogin] Bot ${bot.name} login failed: ${result.errorMessage}`);
  }

  return result;
}
