// Bot Monitor Worker - Monitors Nextdoor feed for keywords and creates leads
import type { Browser, Page } from "puppeteer";
import { storage } from "../storage";
import type { ScraperBot, ScraperSource } from "@shared/schema";

let realBrowserConnect: any = null;

async function getRealBrowserConnect() {
  if (!realBrowserConnect) {
    const module = await import("puppeteer-real-browser");
    realBrowserConnect = module.connect;
  }
  return realBrowserConnect;
}

interface DetectedPost {
  postId: string;
  authorName: string;
  content: string;
  matchedKeywords: string[];
  postUrl?: string;
  timestamp?: string;
}

interface MonitorResult {
  success: boolean;
  postsScanned: number;
  leadsCreated: number;
  posts: DetectedPost[];
  errorMessage?: string;
}

export class BotMonitorWorker {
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
      console.error("[BotMonitor] Failed to parse proxy:", proxyString);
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

  private matchesKeywords(text: string, keywords: string[]): string[] {
    const lowerText = text.toLowerCase();
    return keywords.filter(kw => lowerText.includes(kw.toLowerCase()));
  }

  async loginWithCookies(page: Page, cookies: string): Promise<boolean> {
    try {
      const parsedCookies = JSON.parse(cookies);
      await page.setCookie(...parsedCookies);
      return true;
    } catch (e) {
      console.error("[BotMonitor] Failed to set cookies:", e);
      return false;
    }
  }

  async loginWithCredentials(page: Page, username: string, password: string): Promise<boolean> {
    try {
      await page.goto("https://nextdoor.com/login/", {
        waitUntil: "networkidle2",
        timeout: 60000,
      });

      await this.delay(2000 + Math.random() * 2000);

      const emailSelector = 'input[type="email"], input[name="email"], input[aria-label*="email" i]';
      const passwordSelector = 'input[type="password"], input[name="password"]';

      await page.waitForSelector(emailSelector, { timeout: 30000 });
      await this.humanType(page, emailSelector, username);
      await this.delay(500);

      await page.waitForSelector(passwordSelector, { timeout: 30000 });
      await this.humanType(page, passwordSelector, password);
      await this.delay(500);

      await page.keyboard.press("Enter");
      await this.delay(5000);

      const currentUrl = page.url();
      return currentUrl.includes("/feed") || currentUrl.includes("/nearby") || currentUrl.includes("/news_feed");
    } catch (e) {
      console.error("[BotMonitor] Login failed:", e);
      return false;
    }
  }

  async monitorFeed(bot: ScraperBot, source: ScraperSource): Promise<MonitorResult> {
    console.log(`[BotMonitor] Starting monitor for bot: ${bot.name}, source: ${source.name}`);
    
    const result: MonitorResult = {
      success: false,
      postsScanned: 0,
      leadsCreated: 0,
      posts: [],
    };

    const proxy = this.parseProxy(bot.proxyString);
    let browser: Browser | null = null;
    let page: Page | null = null;

    try {
      const connect = await getRealBrowserConnect();
      
      const browserArgs = [
        "--no-sandbox",
        "--disable-setuid-sandbox",
        "--disable-dev-shm-usage",
        "--disable-blink-features=AutomationControlled",
      ];

      const browserConfig: any = {
        headless: this.headless,
        args: browserArgs,
        customConfig: {},
        turnstile: true,
        connectOption: {},
        disableXvfb: false,
        ignoreAllFlags: false,
      };

      if (proxy) {
        browserArgs.push(`--proxy-server=http://${proxy.host}:${proxy.port}`);
        browserConfig.proxy = {
          host: proxy.host,
          port: proxy.port,
          username: proxy.username,
          password: proxy.password,
        };
      }
      
      console.log(`[BotMonitor] Launching browser...`);
      const browserResult = await connect(browserConfig);
      browser = browserResult.browser;
      page = browserResult.page;

      // Try to login with saved cookies first
      let loggedIn = false;
      if (bot.cookies) {
        console.log("[BotMonitor] Attempting login with saved cookies...");
        await this.loginWithCookies(page, bot.cookies);
        await page.goto("https://nextdoor.com/news_feed/", {
          waitUntil: "networkidle2",
          timeout: 60000,
        });
        await this.delay(3000);
        
        const url = page.url();
        loggedIn = url.includes("/news_feed") || url.includes("/feed") || url.includes("/nearby");
        console.log(`[BotMonitor] Cookie login result: ${loggedIn ? 'success' : 'failed'}, URL: ${url}`);
      }

      // Fall back to credential login
      if (!loggedIn) {
        console.log("[BotMonitor] Logging in with credentials...");
        loggedIn = await this.loginWithCredentials(page, bot.username, bot.password);
        
        if (loggedIn) {
          // Save cookies for next time
          const cookies = await page.cookies();
          await storage.updateScraperBot(bot.id, { 
            cookies: JSON.stringify(cookies),
            lastActiveAt: new Date(),
          });
          console.log("[BotMonitor] Saved new session cookies");
        }
      }

      if (!loggedIn) {
        result.errorMessage = "Failed to login to Nextdoor";
        await browser.close();
        return result;
      }

      console.log("[BotMonitor] Logged in successfully, navigating to feed...");
      
      // Navigate to the nearby/feed section
      await page.goto("https://nextdoor.com/news_feed/", {
        waitUntil: "networkidle2",
        timeout: 60000,
      });
      await this.delay(3000);

      console.log("[BotMonitor] On feed page:", page.url());

      // Scroll to load more posts
      for (let i = 0; i < 3; i++) {
        await page.evaluate(() => window.scrollBy(0, 1000));
        await this.delay(1500);
      }

      // Extract posts from the feed
      const posts = await page.evaluate(() => {
        const postElements = document.querySelectorAll('[data-testid="post-content"], article, [class*="post"], [class*="Post"]');
        const results: Array<{ id: string; author: string; content: string; url?: string }> = [];
        
        postElements.forEach((el, index) => {
          const content = el.textContent || "";
          if (content.length > 20) {
            const authorEl = el.querySelector('[class*="author"], [class*="Author"], [class*="name"], a[href*="/member/"]');
            const linkEl = el.querySelector('a[href*="/post/"], a[href*="/p/"]');
            
            results.push({
              id: `post-${index}-${Date.now()}`,
              author: authorEl?.textContent?.trim() || "Unknown",
              content: content.substring(0, 500),
              url: linkEl?.getAttribute("href") || undefined,
            });
          }
        });
        
        return results;
      });

      console.log(`[BotMonitor] Found ${posts.length} posts to scan`);
      result.postsScanned = posts.length;

      const keywords = source.keywords || [];
      if (keywords.length === 0) {
        console.log("[BotMonitor] No keywords configured for source");
        result.success = true;
        await browser.close();
        return result;
      }

      // Check each post for keyword matches
      for (const post of posts) {
        const matched = this.matchesKeywords(post.content, keywords);
        
        if (matched.length > 0) {
          console.log(`[BotMonitor] MATCH! Keywords: ${matched.join(", ")}`);
          console.log(`[BotMonitor] Content preview: ${post.content.substring(0, 100)}...`);
          
          const detectedPost: DetectedPost = {
            postId: post.id,
            authorName: post.author,
            content: post.content,
            matchedKeywords: matched,
            postUrl: post.url ? `https://nextdoor.com${post.url}` : undefined,
          };
          
          result.posts.push(detectedPost);

          // Create a lead in the database
          try {
            await storage.createScraperLead({
              sourceId: source.id,
              botId: bot.id,
              platform: "nextdoor",
              name: post.author,
              profileUrl: null,
              rawData: JSON.stringify(post),
              matchedKeywords: matched,
              status: "new",
            });
            result.leadsCreated++;
            console.log(`[BotMonitor] Created lead for: ${post.author}`);
          } catch (e) {
            console.error("[BotMonitor] Failed to create lead:", e);
          }
        }
      }

      // Update bot last active
      await storage.updateScraperBot(bot.id, { lastActiveAt: new Date() });
      
      // Update source last scraped
      await storage.updateScraperSource(source.id, { lastScrapedAt: new Date() });

      result.success = true;
      console.log(`[BotMonitor] Scan complete. Posts: ${result.postsScanned}, Leads: ${result.leadsCreated}`);

      await browser.close();
      return result;

    } catch (error) {
      console.error("[BotMonitor] Error during monitoring:", error);
      result.errorMessage = error instanceof Error ? error.message : String(error);
      
      if (browser) {
        try {
          await browser.close();
        } catch (e) {
          console.error("[BotMonitor] Failed to close browser:", e);
        }
      }

      return result;
    }
  }
}

// Run a single monitoring scan for a bot/source pair
export async function runBotMonitorScan(botId: string, sourceId: string): Promise<MonitorResult> {
  const bot = await storage.getScraperBotById(botId);
  const source = await storage.getScraperSourceById(sourceId);
  
  if (!bot) {
    return { success: false, postsScanned: 0, leadsCreated: 0, posts: [], errorMessage: "Bot not found" };
  }
  if (!source) {
    return { success: false, postsScanned: 0, leadsCreated: 0, posts: [], errorMessage: "Source not found" };
  }

  const worker = new BotMonitorWorker(false);
  return worker.monitorFeed(bot, source);
}

// Run monitoring for all active sources with assigned bots
export async function runAllActiveMonitors(): Promise<void> {
  console.log("[BotMonitor] Starting scheduled scan of all active sources...");
  
  const sources = await storage.getAllScraperSources();
  const activeSources = sources.filter(s => s.isActive && s.botId);
  
  console.log(`[BotMonitor] Found ${activeSources.length} active sources with bots`);
  
  for (const source of activeSources) {
    if (source.botId) {
      const result = await runBotMonitorScan(source.botId, source.id);
      console.log(`[BotMonitor] Source "${source.name}": ${result.success ? 'success' : 'failed'} - ${result.leadsCreated} leads`);
    }
  }
  
  console.log("[BotMonitor] Scheduled scan complete");
}
