// Account Factory Worker - Puppeteer automation for Nextdoor signup
import type { Browser, Page, ElementHandle } from "puppeteer";
import { TextVerifiedService } from "./textverified";
import { storage } from "../storage";
import type { AccountFactoryJob } from "@shared/schema";

// Use puppeteer-real-browser for better anti-detection
// This library patches Chrome DevTools Protocol traces that sites use to detect automation
let realBrowserConnect: any = null;

async function getRealBrowserConnect() {
  if (!realBrowserConnect) {
    const module = await import("puppeteer-real-browser");
    realBrowserConnect = module.connect;
  }
  return realBrowserConnect;
}

interface WorkerConfig {
  textVerifiedApiKey: string;
  headless?: boolean;
  trainingMode?: boolean;  // Run with visible browser and capture screenshots
  learningMode?: boolean;  // Record user interactions and save selectors for future runs
}

// Recorded selectors from learning mode
interface RecordedSelectors {
  email?: string;
  password?: string;
  firstName?: string;
  lastName?: string;
  address?: string;
  phone?: string;
  verificationCode?: string;
  continueButton?: string;
}

// Module-level flag to prevent concurrent runs
let isWorkerRunning = false;

export class AccountFactoryWorker {
  private config: WorkerConfig;
  private textVerified: TextVerifiedService;
  private recordedSelectors: RecordedSelectors = {};
  private savedSelectors: RecordedSelectors | null = null;

  constructor(config: WorkerConfig) {
    this.config = config;
    this.textVerified = new TextVerifiedService(config.textVerifiedApiKey);
  }

  // Load saved selectors from database
  private async loadSavedSelectors(): Promise<RecordedSelectors | null> {
    try {
      const json = await storage.getAppSetting("account_factory_learned_selectors");
      if (json) {
        return JSON.parse(json);
      }
    } catch (error) {
      console.log("[AccountFactory] No saved selectors found");
    }
    return null;
  }

  // Save recorded selectors to database
  private async saveRecordedSelectors(): Promise<void> {
    if (Object.keys(this.recordedSelectors).length > 0) {
      await storage.setAppSetting("account_factory_learned_selectors", JSON.stringify(this.recordedSelectors));
      console.log("[AccountFactory] Saved recorded selectors:", this.recordedSelectors);
    }
  }

  // Inject learning mode script to capture user interactions
  private async injectLearningScript(page: Page): Promise<void> {
    // Expose function for page to call back to Node.js
    await page.exposeFunction("recordSelector", (fieldType: string, selector: string) => {
      console.log(`[AccountFactory] LEARNED: ${fieldType} -> ${selector}`);
      this.recordedSelectors[fieldType as keyof RecordedSelectors] = selector;
    });

    // Inject the interaction capture script
    await page.evaluateOnNewDocument(() => {
      // Build a unique CSS selector for an element
      function buildSelector(el: Element): string {
        // Priority 1: ID
        if (el.id) return `#${el.id}`;
        
        // Priority 2: Unique attributes
        const placeholder = el.getAttribute('placeholder');
        if (placeholder) return `input[placeholder="${placeholder}"]`;
        
        const ariaLabel = el.getAttribute('aria-label');
        if (ariaLabel) return `input[aria-label="${ariaLabel}"]`;
        
        const name = el.getAttribute('name');
        if (name) return `input[name="${name}"]`;
        
        const type = el.getAttribute('type');
        if (type && type !== 'text') return `input[type="${type}"]`;
        
        // Priority 3: Data attributes
        const testId = el.getAttribute('data-testid');
        if (testId) return `[data-testid="${testId}"]`;
        
        // Fallback: class-based selector
        if (el.className) {
          const classes = el.className.split(' ').filter((c: string) => c && !c.includes('hover') && !c.includes('focus'));
          if (classes.length > 0) {
            return `${el.tagName.toLowerCase()}.${classes.slice(0, 2).join('.')}`;
          }
        }
        
        return el.tagName.toLowerCase();
      }

      // Determine field type based on context
      function guessFieldType(el: Element): string | null {
        const placeholder = (el.getAttribute('placeholder') || '').toLowerCase();
        const name = (el.getAttribute('name') || '').toLowerCase();
        const ariaLabel = (el.getAttribute('aria-label') || '').toLowerCase();
        const type = el.getAttribute('type') || '';
        const text = placeholder + ' ' + name + ' ' + ariaLabel;
        
        if (type === 'email' || text.includes('email')) return 'email';
        if (type === 'password' || text.includes('password')) return 'password';
        if (text.includes('first') && text.includes('name')) return 'firstName';
        if (text.includes('last') && text.includes('name')) return 'lastName';
        if (text.includes('address') || text.includes('street')) return 'address';
        if (type === 'tel' || text.includes('phone') || text.includes('mobile')) return 'phone';
        if (text.includes('code') || text.includes('verif')) return 'verificationCode';
        
        return null;
      }

      // Listen for focus events on inputs
      document.addEventListener('focusin', (e) => {
        const target = e.target as Element;
        if (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA') {
          const fieldType = guessFieldType(target);
          if (fieldType) {
            const selector = buildSelector(target);
            (window as any).recordSelector(fieldType, selector);
          }
        }
      }, true);

      // Listen for button clicks
      document.addEventListener('click', (e) => {
        const target = e.target as Element;
        if (target.tagName === 'BUTTON' || target.closest('button')) {
          const btn = target.tagName === 'BUTTON' ? target : target.closest('button');
          if (btn) {
            const text = (btn.textContent || '').toLowerCase();
            if (text.includes('continue') || text.includes('next') || text.includes('submit')) {
              const selector = buildSelector(btn);
              (window as any).recordSelector('continueButton', selector);
            }
          }
        }
      }, true);

      console.log('[AccountFactory] Learning mode active - your interactions are being recorded');
    });
  }

  // In learning mode, capture screenshot and log all input elements (no VNC wait needed)
  private async learningCapture(page: Page, jobId: string, stepName: string, field: keyof RecordedSelectors): Promise<void> {
    if (!this.config.learningMode) return;
    
    console.log(`\n[LEARNING MODE] Step: ${stepName}`);
    console.log(`[LEARNING MODE] Looking for ${field} field...`);
    
    // Capture screenshot for this step
    await this.captureScreenshot(page, jobId, `learning_${field}`);
    
    // Log all input elements on the page to help identify correct selectors
    try {
      const inputs = await page.evaluate(() => {
        const elements = Array.from(document.querySelectorAll('input, textarea, select'));
        return elements.map((el, i) => ({
          index: i,
          tag: el.tagName,
          type: el.getAttribute('type') || '',
          name: el.getAttribute('name') || '',
          id: el.getAttribute('id') || '',
          placeholder: el.getAttribute('placeholder') || '',
          ariaLabel: el.getAttribute('aria-label') || '',
          className: el.className.slice(0, 50),
          visible: (el as HTMLElement).offsetParent !== null
        }));
      });
      
      console.log(`[LEARNING MODE] Found ${inputs.length} input elements on page:`);
      inputs.forEach(inp => {
        if (inp.visible) {
          console.log(`  [${inp.index}] ${inp.tag} type="${inp.type}" name="${inp.name}" id="${inp.id}" placeholder="${inp.placeholder}" aria-label="${inp.ariaLabel}"`);
        }
      });
    } catch (e) {
      console.log(`[LEARNING MODE] Could not enumerate inputs: ${e}`);
    }
  }

  // Get the best selector for a field (saved > recorded > default)
  private getSelector(field: keyof RecordedSelectors, defaults: string[]): string[] {
    const saved = this.savedSelectors?.[field];
    const recorded = this.recordedSelectors[field];
    
    if (saved) {
      console.log(`[AccountFactory] Using saved selector for ${field}: ${saved}`);
      return [saved, ...defaults];
    }
    if (recorded) {
      console.log(`[AccountFactory] Using recorded selector for ${field}: ${recorded}`);
      return [recorded, ...defaults];
    }
    return defaults;
  }

  // Parse proxy string into Puppeteer format
  private parseProxy(proxyString: string): { server: string; host: string; port: string; username?: string; password?: string } {
    // Format: http://username:password@host:port
    try {
      const url = new URL(proxyString);
      return {
        server: `${url.protocol}//${url.hostname}:${url.port}`,
        host: url.hostname,
        port: url.port,
        username: url.username || undefined,
        password: url.password || undefined,
      };
    } catch {
      // Fallback: assume it's just host:port
      const parts = proxyString.split(':');
      return { 
        server: proxyString,
        host: parts[0] || proxyString,
        port: parts[1] || '80'
      };
    }
  }

  // Find Chromium executable in common locations
  private async findChromium(): Promise<string> {
    const { execSync } = await import("child_process");
    try {
      // Try to find chromium using which command
      const path = execSync("which chromium", { encoding: "utf-8" }).trim();
      if (path) return path;
    } catch {
      // which failed, try common paths
    }
    
    // Common Nix/Linux paths
    const commonPaths = [
      "/usr/bin/chromium",
      "/usr/bin/chromium-browser",
      "/usr/bin/google-chrome",
    ];
    
    const { existsSync } = await import("fs");
    for (const p of commonPaths) {
      if (existsSync(p)) return p;
    }
    
    throw new Error("Chromium not found. Set PUPPETEER_EXECUTABLE_PATH environment variable.");
  }

  // Launch browser with proxy using puppeteer-real-browser for anti-detection
  private async launchBrowser(proxyString: string): Promise<{ browser: Browser; page: Page }> {
    const proxy = this.parseProxy(proxyString);
    const connect = await getRealBrowserConnect();
    
    // Training mode or learning mode forces non-headless for VNC viewing
    const isHeadless = (this.config.trainingMode || this.config.learningMode) ? false : (this.config.headless ?? true);
    
    console.log(`[AccountFactory] Browser config: headless=${isHeadless}, trainingMode=${this.config.trainingMode}, learningMode=${this.config.learningMode}`);
    console.log(`[AccountFactory] Using puppeteer-real-browser for anti-detection`);
    console.log(`[AccountFactory] Proxy server: ${proxy.server}`);
    
    // puppeteer-real-browser uses a different API - connect() returns { browser, page }
    const { browser, page } = await connect({
      headless: isHeadless,
      turnstile: true,  // Auto-solve Cloudflare/CAPTCHA challenges
      args: [
        "--no-sandbox",
        "--disable-setuid-sandbox",
        "--disable-dev-shm-usage",
        "--window-size=1280,800",
        "--display=:0",
        "--lang=en-US,en",
      ],
      customConfig: {},
      connectOption: {
        defaultViewport: { width: 1280, height: 800 }
      },
      disableXvfb: false,
      // Proxy configuration
      proxy: proxy.username ? {
        host: proxy.host,
        port: proxy.port,
        username: proxy.username,
        password: proxy.password
      } : undefined
    });
    
    console.log("[AccountFactory] Browser launched successfully with anti-detection");
    
    if (this.config.trainingMode) {
      console.log("[AccountFactory] Training mode enabled - browser visible in VNC");
    }
    if (this.config.learningMode) {
      console.log("[AccountFactory] Learning mode enabled - your interactions will be recorded");
      console.log("[AccountFactory] >>> LOOK FOR BROWSER WINDOW IN VNC OUTPUT PANEL <<<");
    }

    return { browser, page };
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

    // Additional anti-detection: override navigator properties before page loads
    await page.evaluateOnNewDocument(() => {
      // Hide webdriver
      Object.defineProperty(navigator, 'webdriver', {
        get: () => undefined,
      });

      // Override plugins to look like a real browser
      Object.defineProperty(navigator, 'plugins', {
        get: () => [
          { name: 'Chrome PDF Plugin', filename: 'internal-pdf-viewer', description: 'Portable Document Format' },
          { name: 'Chrome PDF Viewer', filename: 'mhjfbmdgcfjbbpaeojofohoefgiehjai', description: '' },
          { name: 'Native Client', filename: 'internal-nacl-plugin', description: '' },
        ],
      });

      // Override languages
      Object.defineProperty(navigator, 'languages', {
        get: () => ['en-US', 'en'],
      });

      // Override platform
      Object.defineProperty(navigator, 'platform', {
        get: () => 'Win32',
      });

      // Override hardwareConcurrency
      Object.defineProperty(navigator, 'hardwareConcurrency', {
        get: () => 8,
      });

      // Override deviceMemory
      Object.defineProperty(navigator, 'deviceMemory', {
        get: () => 8,
      });

      // Make permissions look normal
      const originalQuery = window.navigator.permissions?.query;
      if (originalQuery) {
        window.navigator.permissions.query = (parameters: any) => {
          if (parameters.name === 'notifications') {
            return Promise.resolve({ state: 'denied', onchange: null } as PermissionStatus);
          }
          return originalQuery(parameters);
        };
      }

      // Override chrome property
      (window as any).chrome = {
        runtime: {},
        loadTimes: function() {},
        csi: function() {},
        app: {},
      };
    });
  }

  // Random delay for human-like behavior
  private async humanDelay(min: number = 500, max: number = 2000): Promise<void> {
    const delay = Math.floor(Math.random() * (max - min + 1)) + min;
    await new Promise(resolve => setTimeout(resolve, delay));
  }

  // Type with human-like speed
  private async humanType(page: Page, selector: string, text: string): Promise<void> {
    await page.waitForSelector(selector, { visible: true, timeout: 15000 });
    await page.click(selector);
    await this.humanDelay(100, 300);
    
    for (const char of text) {
      await page.keyboard.type(char, { delay: Math.floor(Math.random() * 100) + 50 });
    }
  }

  // Find button by text content (Puppeteer-compatible)
  private async findButtonByText(page: Page, textPatterns: string[]): Promise<ElementHandle<Element> | null> {
    const buttons = await page.$$('button');
    
    for (const button of buttons) {
      const text = await page.evaluate(el => el.textContent?.toLowerCase() || '', button);
      for (const pattern of textPatterns) {
        if (text.includes(pattern.toLowerCase())) {
          return button;
        }
      }
    }
    return null;
  }

  // Click button by exact text (for Nextdoor buttons with div:contains pattern)
  // Uses Puppeteer's native click which simulates proper mouse events
  private async clickButtonByText(page: Page, buttonText: string): Promise<void> {
    // First find the button element
    const buttonHandle = await page.evaluateHandle((text) => {
      const buttons = Array.from(document.querySelectorAll('button'));
      for (const button of buttons) {
        if (button.textContent?.includes(text) && (button as HTMLElement).offsetParent !== null) {
          return button;
        }
      }
      // Also check divs that act as buttons
      const divButtons = Array.from(document.querySelectorAll('div[role="button"]'));
      for (const div of divButtons) {
        if (div.textContent?.includes(text) && (div as HTMLElement).offsetParent !== null) {
          return div;
        }
      }
      return null;
    }, buttonText);
    
    const element = buttonHandle.asElement();
    if (!element) {
      throw new Error(`Could not find button with text: ${buttonText}`);
    }
    
    // Scroll element into view first
    await element.evaluate((el: HTMLElement) => el.scrollIntoView({ behavior: 'smooth', block: 'center' }));
    await this.humanDelay(200, 400);
    
    // Use Puppeteer's native click which simulates proper mouse events
    await element.click({ delay: Math.floor(Math.random() * 50) + 30 });
  }

  // Check if we're on a success/dashboard page
  private async isOnDashboard(page: Page): Promise<boolean> {
    const url = page.url();
    // Success indicators: moved past signup/verify pages
    const successIndicators = ['/feed', '/news_feed', '/neighborhood', '/home', '/discover', '/get_started'];
    const urlSuccess = successIndicators.some(indicator => url.includes(indicator));
    
    // Also check for auth cookies as confirmation
    const cookies = await page.cookies();
    const hasAuthCookie = cookies.some(c => 
      c.name.includes('session') || 
      c.name.includes('auth') || 
      c.name.includes('csrf') ||
      c.name.includes('user')
    );
    
    return urlSuccess || hasAuthCookie;
  }
  
  // Verify authentication by checking for logged-in UI elements
  private async verifyLoggedIn(page: Page): Promise<boolean> {
    try {
      // Common logged-in indicators for Nextdoor
      const loggedInSelectors = [
        '[data-testid="user-menu"]',
        '[class*="avatar"]',
        '[class*="profile"]',
        'nav [href*="profile"]',
        '[class*="newsfeed"]',
        '[class*="feed"]',
      ];
      
      for (const selector of loggedInSelectors) {
        const element = await page.$(selector);
        if (element) {
          console.log(`[AccountFactory] Found logged-in indicator: ${selector}`);
          return true;
        }
      }
      
      // Fallback: check URL
      return await this.isOnDashboard(page);
    } catch {
      return false;
    }
  }

  // Check for error messages on page
  private async getPageError(page: Page): Promise<string | null> {
    try {
      const errorElement = await page.$('[class*="error"], [class*="Error"], [role="alert"]');
      if (errorElement) {
        const errorText = await page.evaluate(el => el.textContent || '', errorElement);
        if (errorText.trim()) {
          return errorText.trim();
        }
      }
    } catch {}
    return null;
  }

  // Capture screenshot in training mode and save to temp
  private async captureScreenshot(page: Page, jobId: number, stepName: string): Promise<string | null> {
    if (!this.config.trainingMode) return null;
    
    try {
      const fs = await import("fs/promises");
      const path = await import("path");
      
      // Create screenshots directory
      const screenshotDir = "/tmp/account-factory-screenshots";
      await fs.mkdir(screenshotDir, { recursive: true });
      
      const filename = `job-${jobId}-${stepName}-${Date.now()}.png`;
      const filepath = path.join(screenshotDir, filename);
      
      await page.screenshot({ path: filepath, fullPage: true });
      console.log(`[AccountFactory] Training mode screenshot saved: ${filename}`);
      
      return filepath;
    } catch (error) {
      console.error(`[AccountFactory] Failed to capture screenshot: ${error}`);
      return null;
    }
  }

  // In training mode, pause to allow manual inspection
  private async trainingPause(message: string, durationMs: number = 3000): Promise<void> {
    if (!this.config.trainingMode) return;
    
    console.log(`[AccountFactory] TRAINING: ${message} - pausing ${durationMs}ms for VNC viewing...`);
    await new Promise(resolve => setTimeout(resolve, durationMs));
  }

  // Process a single job
  async processJob(job: AccountFactoryJob): Promise<void> {
    let browser: Browser | null = null;
    let rentalId: string | null = null;  // Track for cleanup
    
    try {
      console.log(`[AccountFactory] Processing job ${job.id} for ${job.firstName} ${job.lastName}`);
      
      // Load saved selectors from previous learning sessions
      this.savedSelectors = await this.loadSavedSelectors();
      if (this.savedSelectors) {
        console.log("[AccountFactory] Using saved selectors from previous learning session");
      }
      
      // Update job status to in_progress
      await storage.updateAccountFactoryJob(job.id, { status: "in_progress", currentStep: "launching" });

      // Launch browser with proxy using puppeteer-real-browser
      const launched = await this.launchBrowser(job.proxyString);
      browser = launched.browser;
      const page = launched.page;
      
      // Inject learning script BEFORE configuring page (must be before navigation)
      if (this.config.learningMode) {
        await this.injectLearningScript(page);
      }
      
      // Configure page (proxy auth already handled by puppeteer-real-browser)
      await this.configurePage(page, job.proxyString);

      // Navigate to Nextdoor signup
      console.log("[AccountFactory] Navigating to Nextdoor signup...");
      await page.goto("https://nextdoor.com/create-account/", { waitUntil: "networkidle2", timeout: 60000 });
      await this.humanDelay(3000, 5000);

      // Log current URL and page title for debugging
      const currentUrl = page.url();
      const pageTitle = await page.title();
      console.log(`[AccountFactory] Page loaded: ${currentUrl} - ${pageTitle}`);
      
      // Training mode: capture initial page state
      await this.captureScreenshot(page, job.id, "initial");
      await this.trainingPause("Page loaded - inspect signup form");

      // Check for initial page error
      const initialError = await this.getPageError(page);
      if (initialError) {
        throw new Error(`Page load error: ${initialError}`);
      }

      // STEP 1: Email and Password
      console.log("[AccountFactory] Step 1: Filling email and password...");
      await storage.updateAccountFactoryJob(job.id, { currentStep: "step1_email" });
      
      // In learning mode, capture screenshot and log inputs
      await this.learningCapture(page, job.id, "Email Entry", "email");
      
      // Try saved/recorded selectors first, then defaults
      const emailSelectors = this.getSelector('email', [
        'input[aria-label="Email address"]',
        'input[type="email"]',
        'input[name="email"]',
        'input[placeholder*="email" i]',
        'input[id*="email" i]'
      ]);
      
      let emailFilled = false;
      for (const selector of emailSelectors) {
        try {
          await this.humanType(page, selector, job.generatedEmail);
          console.log(`[AccountFactory] Email filled using selector: ${selector}`);
          // Record successful selector
          if (!this.recordedSelectors.email) {
            this.recordedSelectors.email = selector;
          }
          emailFilled = true;
          break;
        } catch {
          continue;
        }
      }
      
      if (!emailFilled) {
        // Log what inputs we can see on the page
        const visibleInputs = await page.evaluate(() => {
          const inputs = Array.from(document.querySelectorAll('input'));
          return inputs.map(i => ({
            type: i.type,
            name: i.name,
            placeholder: i.placeholder,
            ariaLabel: i.getAttribute('aria-label'),
            id: i.id
          }));
        });
        console.log(`[AccountFactory] Available inputs on page: ${JSON.stringify(visibleInputs)}`);
        throw new Error(`Could not find email input. Page URL: ${currentUrl}`);
      }
      
      await this.humanDelay();
      
      // In learning mode, capture screenshot and log inputs
      await this.learningCapture(page, job.id, "Password Entry", "password");
      
      // Password input - try saved/recorded selectors first
      const passwordSelectors = this.getSelector('password', [
        'input[aria-label="Create a password"]',
        'input[type="password"]',
        'input[name="password"]',
        'input[placeholder*="password" i]'
      ]);
      
      let passwordFilled = false;
      for (const selector of passwordSelectors) {
        try {
          await this.humanType(page, selector, job.password);
          console.log(`[AccountFactory] Password filled using selector: ${selector}`);
          if (!this.recordedSelectors.password) {
            this.recordedSelectors.password = selector;
          }
          passwordFilled = true;
          break;
        } catch {
          continue;
        }
      }
      
      if (!passwordFilled) {
        throw new Error("Could not find password input");
      }
      
      await this.humanDelay(1000, 2000);
      
      // Click Continue button - try multiple variations and log available buttons
      console.log("[AccountFactory] Looking for submit button...");
      const buttons = await page.evaluate(() => {
        const btns = Array.from(document.querySelectorAll('button, input[type="submit"], [role="button"]'));
        return btns.map(b => ({
          text: (b.textContent || '').trim().slice(0, 50),
          type: b.getAttribute('type'),
          className: b.className.slice(0, 50),
          visible: (b as HTMLElement).offsetParent !== null
        }));
      });
      console.log(`[AccountFactory] Available buttons: ${JSON.stringify(buttons.filter(b => b.visible))}`);
      
      // Use keyboard navigation to submit form (more human-like than clicking)
      console.log("[AccountFactory] Using keyboard navigation to submit form...");
      
      // Random small movements before submit to appear more human
      await this.humanDelay(500, 1000);
      
      // Move focus from password field to submit button using Tab
      await page.keyboard.press('Tab');
      await this.humanDelay(100, 300);
      
      // Check if Continue/submit button is focused
      const focusedElement = await page.evaluate(() => {
        const el = document.activeElement;
        if (el && (el.tagName === 'BUTTON' || el.getAttribute('type') === 'submit')) {
          return { type: 'button', text: el.textContent?.trim() || '' };
        }
        return { type: el?.tagName || 'unknown', text: '' };
      });
      console.log(`[AccountFactory] Focused element after Tab: ${JSON.stringify(focusedElement)}`);
      
      // If not on a button, try pressing Tab more times
      let tabAttempts = 0;
      while (focusedElement.type !== 'button' && tabAttempts < 5) {
        await page.keyboard.press('Tab');
        await this.humanDelay(100, 200);
        tabAttempts++;
        const newFocus = await page.evaluate(() => {
          const el = document.activeElement;
          return { type: el?.tagName === 'BUTTON' || el?.getAttribute('type') === 'submit' ? 'button' : 'other' };
        });
        if (newFocus.type === 'button') break;
      }
      
      // Press Enter to submit the form
      console.log("[AccountFactory] Pressing Enter to submit form...");
      await page.keyboard.press('Enter');
      console.log("[AccountFactory] Form submitted via keyboard");
      
      // Wait for navigation or page change after form submit
      console.log("[AccountFactory] Waiting for page to respond after form submit...");
      try {
        await Promise.race([
          page.waitForNavigation({ timeout: 10000, waitUntil: 'networkidle2' }),
          new Promise(resolve => setTimeout(resolve, 8000))
        ]);
      } catch {
        console.log("[AccountFactory] No navigation detected, page may be using SPA routing");
      }
      
      await this.humanDelay(3000, 5000);
      
      // Comprehensive page state check after clicking
      const pageState = await page.evaluate(() => {
        // Check for any validation errors
        const errors = Array.from(document.querySelectorAll('[class*="error"], [class*="Error"], [role="alert"], [aria-invalid="true"]'));
        const errorTexts = errors.map(e => (e.textContent || '').trim()).filter(t => t.length > 0);
        
        // Check for loading states
        const loadingElements = document.querySelectorAll('[class*="loading"], [class*="Loading"], [class*="spinner"], .spinner');
        
        // Check for CAPTCHA
        const captchaFrames = document.querySelectorAll('iframe[src*="captcha"], iframe[src*="recaptcha"], iframe[title*="captcha"]');
        const captchaDivs = document.querySelectorAll('[class*="captcha"], [class*="Captcha"], #captcha, .g-recaptcha, [data-sitekey]');
        
        // Check for any visible modal/dialog
        const dialogs = document.querySelectorAll('[role="dialog"], [class*="modal"], [class*="Modal"]');
        const visibleDialogs = Array.from(dialogs).filter(d => (d as HTMLElement).offsetParent !== null);
        
        // Check current page heading/title
        const heading = document.querySelector('h1, h2, [class*="title"], [class*="Title"]');
        const headingText = heading ? (heading.textContent || '').trim().slice(0, 100) : '';
        
        // Check what's in the form now
        const inputs = Array.from(document.querySelectorAll('input:not([type="hidden"])'));
        const inputInfo = inputs.map(i => ({
          type: i.getAttribute('type'),
          name: i.getAttribute('name'),
          ariaLabel: i.getAttribute('aria-label'),
          value: (i as HTMLInputElement).value ? 'has value' : 'empty'
        }));
        
        return {
          url: window.location.href,
          errorTexts: errorTexts.slice(0, 5),
          hasLoadingState: loadingElements.length > 0,
          hasCaptcha: captchaFrames.length > 0 || captchaDivs.length > 0,
          hasDialog: visibleDialogs.length > 0,
          dialogText: visibleDialogs.length > 0 ? (visibleDialogs[0].textContent || '').trim().slice(0, 200) : '',
          heading: headingText,
          inputs: inputInfo.slice(0, 5)
        };
      });
      
      console.log(`[AccountFactory] Page state after submit: ${JSON.stringify(pageState)}`);
      
      if (pageState.hasCaptcha) {
        throw new Error("CAPTCHA detected - bot protection triggered");
      }
      
      if (pageState.errorTexts.length > 0) {
        console.log(`[AccountFactory] Validation errors: ${pageState.errorTexts.join(', ')}`);
      }

      // Training mode: capture after email step
      await this.captureScreenshot(page, job.id, "after-email");
      await this.trainingPause("Email step complete - verify name form loaded");

      // STEP 2: First and Last Name
      console.log("[AccountFactory] Step 2: Filling name...");
      await storage.updateAccountFactoryJob(job.id, { currentStep: "step2_name" });
      
      // Wait for page to transition - look for name fields to appear
      console.log("[AccountFactory] Waiting for name fields to appear...");
      let namePageReady = false;
      for (let attempt = 0; attempt < 10; attempt++) {
        await this.humanDelay(1000, 1500);
        const hasNameField = await page.evaluate(() => {
          const inputs = Array.from(document.querySelectorAll('input'));
          return inputs.some(i => 
            i.placeholder?.toLowerCase().includes('first') ||
            i.getAttribute('aria-label')?.toLowerCase().includes('first') ||
            i.getAttribute('autocomplete') === 'given-name'
          );
        });
        if (hasNameField) {
          namePageReady = true;
          console.log("[AccountFactory] Name fields detected on page");
          break;
        }
        console.log(`[AccountFactory] Waiting for name page... attempt ${attempt + 1}/10`);
      }
      
      // Log current URL after email submission for debugging
      const afterEmailUrl = page.url();
      console.log(`[AccountFactory] After email step, URL: ${afterEmailUrl}`);
      
      // In learning mode, capture screenshot and log inputs
      await this.learningCapture(page, job.id, "First Name Entry", "firstName");
      
      if (!namePageReady) {
        // Log what inputs we do have
        const inputs = await page.evaluate(() => {
          return Array.from(document.querySelectorAll('input')).map(i => ({
            type: i.type,
            name: i.name,
            placeholder: i.placeholder,
            ariaLabel: i.getAttribute('aria-label'),
            autocomplete: i.autocomplete,
            visible: (i as HTMLElement).offsetParent !== null
          }));
        });
        console.log(`[AccountFactory] Current inputs on page: ${JSON.stringify(inputs)}`);
        throw new Error(`Name page did not load. Still on: ${afterEmailUrl}`);
      }
      
      // First name - try saved/recorded selectors first
      const firstNameSelectors = this.getSelector('firstName', [
        'input[placeholder="First name"]',
        'input[placeholder*="First name" i]',
        'input[aria-label="First name"]',
        'input[name="firstName"]',
        'input[name="first_name"]',
        'input[autocomplete="given-name"]',
        '#nd-page-main form input:first-of-type'
      ]);
      
      let firstNameFilled = false;
      for (const selector of firstNameSelectors) {
        try {
          await page.waitForSelector(selector, { timeout: 5000 });
          await this.humanType(page, selector, job.firstName);
          console.log(`[AccountFactory] First name filled using selector: ${selector}`);
          if (!this.recordedSelectors.firstName) {
            this.recordedSelectors.firstName = selector;
          }
          firstNameFilled = true;
          break;
        } catch {
          continue;
        }
      }
      
      if (!firstNameFilled) {
        // Log available inputs for debugging
        const inputs = await page.evaluate(() => {
          return Array.from(document.querySelectorAll('input')).map(i => ({
            type: i.type,
            name: i.name,
            placeholder: i.placeholder,
            ariaLabel: i.getAttribute('aria-label'),
            id: i.id,
            autocomplete: i.autocomplete
          }));
        });
        console.log(`[AccountFactory] Available inputs: ${JSON.stringify(inputs)}`);
        throw new Error(`Could not find first name input. URL: ${afterEmailUrl}`);
      }
      
      await this.humanDelay();
      
      // In learning mode, capture screenshot and log inputs
      await this.learningCapture(page, job.id, "Last Name Entry", "lastName");
      
      // Last name - try saved/recorded selectors first
      const lastNameSelectors = this.getSelector('lastName', [
        'input[placeholder="Last name"]',
        'input[placeholder*="Last name" i]',
        'input[aria-label="Last name"]',
        'input[name="lastName"]',
        'input[name="last_name"]',
        'input[autocomplete="family-name"]',
        '#nd-page-main form input:nth-of-type(2)'
      ]);
      
      let lastNameFilled = false;
      for (const selector of lastNameSelectors) {
        try {
          await page.waitForSelector(selector, { timeout: 3000 });
          await this.humanType(page, selector, job.lastName);
          console.log(`[AccountFactory] Last name filled using selector: ${selector}`);
          if (!this.recordedSelectors.lastName) {
            this.recordedSelectors.lastName = selector;
          }
          lastNameFilled = true;
          break;
        } catch {
          continue;
        }
      }
      
      // Fallback: Try to find inputs by position if selectors failed
      if (!lastNameFilled) {
        try {
          console.log("[AccountFactory] Trying fallback: fill second visible input");
          const inputs = await page.$$('input[type="text"], input:not([type])');
          if (inputs.length >= 2) {
            await inputs[1].click();
            await this.humanDelay(300, 500);
            await inputs[1].type(job.lastName, { delay: 50 + Math.random() * 70 });
            console.log("[AccountFactory] Last name filled using index-based fallback");
            lastNameFilled = true;
          }
        } catch (e) {
          console.log(`[AccountFactory] Fallback failed: ${e}`);
        }
      }
      
      if (!lastNameFilled) {
        // Log available inputs for debugging
        const inputs = await page.evaluate(() => {
          return Array.from(document.querySelectorAll('input')).map(i => ({
            type: i.type,
            name: i.name,
            placeholder: i.placeholder,
            ariaLabel: i.getAttribute('aria-label'),
            id: i.id,
            visible: i.offsetParent !== null
          }));
        });
        console.log(`[AccountFactory] Available inputs for last name: ${JSON.stringify(inputs)}`);
        throw new Error("Could not find last name input");
      }
      
      await this.humanDelay(1000, 2000);
      
      // Click Continue button
      await this.clickButtonByText(page, 'Continue');
      await this.humanDelay(3000, 5000);

      // Training mode: capture after name step
      await this.captureScreenshot(page, job.id, "after-name");
      await this.trainingPause("Name step complete - verify address form loaded");

      // STEP 3: Address Entry
      console.log("[AccountFactory] Step 3: Entering address...");
      await storage.updateAccountFactoryJob(job.id, { currentStep: "step3_address" });
      
      // Click "Type address instead" to bypass geolocation
      try {
        await this.clickButtonByText(page, 'Type address instead');
        await this.humanDelay(2000, 3000);
      } catch {
        console.log("[AccountFactory] 'Type address instead' button not found, trying direct address input");
      }
      
      // In learning mode, capture screenshot and log inputs
      await this.learningCapture(page, job.id, "Address Entry", "address");
      
      // Wait for and fill street address - try saved/recorded selectors first
      const addressSelectors = this.getSelector('address', [
        'input[placeholder="Street address"]',
        'input[placeholder*="Street address" i]',
        'input[aria-label="Street address"]',
        'input[name="address"]',
        'input[name="street"]',
        'input[name="streetAddress"]',
        'input[autocomplete="street-address"]',
        '#nd-page-main form input[type="text"]'
      ]);
      
      let addressFilled = false;
      for (const selector of addressSelectors) {
        try {
          await page.waitForSelector(selector, { timeout: 5000 });
          await this.humanType(page, selector, job.address || "");
          console.log(`[AccountFactory] Address filled using selector: ${selector}`);
          if (!this.recordedSelectors.address) {
            this.recordedSelectors.address = selector;
          }
          addressFilled = true;
          break;
        } catch {
          continue;
        }
      }
      
      if (!addressFilled) {
        const inputs = await page.evaluate(() => {
          return Array.from(document.querySelectorAll('input')).map(i => ({
            type: i.type,
            name: i.name,
            placeholder: i.placeholder,
            ariaLabel: i.getAttribute('aria-label'),
            id: i.id
          }));
        });
        console.log(`[AccountFactory] Available inputs on address page: ${JSON.stringify(inputs)}`);
        throw new Error("Could not find address input");
      }
      
      await this.humanDelay(2000, 3000);
      
      // Wait for address suggestions and click the matching one
      try {
        // Look for suggestion dropdown with matching address
        const suggestionClicked = await page.evaluate((address) => {
          const suggestions = Array.from(document.querySelectorAll('div[role="button"]'));
          for (const suggestion of suggestions) {
            if (suggestion.textContent?.includes(address.split(',')[0])) {
              (suggestion as HTMLElement).click();
              return true;
            }
          }
          return false;
        }, job.address || "");
        
        if (suggestionClicked) {
          await this.humanDelay(2000, 3000);
        }
      } catch {
        console.log("[AccountFactory] Could not click address suggestion, trying continue");
      }
      
      // Click Continue button
      await this.clickButtonByText(page, 'Continue');
      await this.humanDelay(3000, 5000);

      // Check for post-signup errors
      const postSignupError = await this.getPageError(page);
      if (postSignupError) {
        throw new Error(`Signup error: ${postSignupError}`);
      }

      // Training mode: capture after address step
      await this.captureScreenshot(page, job.id, "after-address");
      await this.trainingPause("Address step complete - verify phone form loaded");

      // STEP 4: Phone verification screen
      console.log("[AccountFactory] Waiting for phone verification screen...");
      await storage.updateAccountFactoryJob(job.id, { currentStep: "step4_phone" });
      
      // In learning mode, capture screenshot and log inputs
      await this.learningCapture(page, job.id, "Phone Entry", "phone");
      
      // Phone input - try saved/recorded selectors first
      const phoneSelectors = this.getSelector('phone', [
        'input[placeholder="Mobile number"]',
        'input[placeholder*="Mobile number" i]',
        'input[aria-label="Mobile number"]',
        'input[type="tel"]',
        'input[name="phone"]',
        'input[name="mobile"]',
        'input[name="phoneNumber"]',
        'input[autocomplete="tel"]',
        '#nd-page-main input[type="tel"]',
        'div.blocks-e9y5s6 input'
      ]);
      
      let phoneInputFound = false;
      let phoneSelector = '';
      for (const selector of phoneSelectors) {
        try {
          await page.waitForSelector(selector, { timeout: 5000 });
          phoneSelector = selector;
          if (!this.recordedSelectors.phone) {
            this.recordedSelectors.phone = selector;
          }
          phoneInputFound = true;
          console.log(`[AccountFactory] Phone input found with selector: ${selector}`);
          break;
        } catch {
          continue;
        }
      }
      
      if (!phoneInputFound) {
        const inputs = await page.evaluate(() => {
          return Array.from(document.querySelectorAll('input')).map(i => ({
            type: i.type,
            name: i.name,
            placeholder: i.placeholder,
            ariaLabel: i.getAttribute('aria-label'),
            id: i.id
          }));
        });
        console.log(`[AccountFactory] Available inputs on phone page: ${JSON.stringify(inputs)}`);
        throw new Error("Could not find phone number input");
      }

      // Update status to verifying
      await storage.updateAccountFactoryJob(job.id, { status: "verifying" });

      // Training mode: capture phone verification screen
      await this.captureScreenshot(page, job.id, "phone-form");
      await this.trainingPause("Phone verification form - inspect phone input");

      // Rent a phone number from TextVerified
      console.log("[AccountFactory] Renting phone number from TextVerified...");
      const rental = await this.textVerified.rentNumber();
      rentalId = rental.id;  // Track for cleanup on failure
      
      await storage.updateAccountFactoryJob(job.id, {
        phoneNumber: rental.number,
        verificationId: rental.id,
      });

      // Enter phone number using found selector
      await this.humanType(page, phoneSelector, rental.number);
      await this.humanDelay();
      
      // Training mode: capture after phone number entry
      await this.captureScreenshot(page, job.id, "phone-entered");
      await this.trainingPause("Phone number entered - verify before sending code");

      // Click "Text me a code" button using verified selector
      await this.clickButtonByText(page, 'Text me a code');
      console.log("[AccountFactory] Code request sent, polling for SMS...");
      await this.humanDelay(2000, 3000);

      // Poll for SMS code
      const smsCode = await this.textVerified.pollForCode(rental.id);
      
      if (!smsCode) {
        throw new Error("Failed to receive SMS verification code after multiple attempts");
      }

      console.log(`[AccountFactory] Received SMS code: ${smsCode}`);
      await storage.updateAccountFactoryJob(job.id, { smsCode });

      // Wait for code input field
      await this.humanDelay(1000, 2000);
      
      // In learning mode, capture screenshot and log inputs
      await this.learningCapture(page, job.id, "Verification Code Entry", "verificationCode");
      
      // Enter verification code - try saved/recorded selectors first
      const codeSelectors = this.getSelector('verificationCode', [
        'input[name="code"]',
        'input[data-testid="verification-code"]',
        'input[placeholder*="code" i]',
        'input[aria-label*="code" i]',
        'input[type="text"]'
      ]);
      
      let codeFilled = false;
      for (const selector of codeSelectors) {
        try {
          await this.humanType(page, selector, smsCode);
          console.log(`[AccountFactory] Verification code filled using selector: ${selector}`);
          if (!this.recordedSelectors.verificationCode) {
            this.recordedSelectors.verificationCode = selector;
          }
          codeFilled = true;
          break;
        } catch {
          continue;
        }
      }
      
      if (!codeFilled) {
        throw new Error("Could not find verification code input");
      }
      await this.humanDelay();
      
      // Training mode: capture after code entry
      await this.captureScreenshot(page, job.id, "code-entered");
      await this.trainingPause("Verification code entered - verify before submitting");

      // Submit verification
      let verifyButton: Awaited<ReturnType<typeof page.$>> = await page.$('button[type="submit"]');
      if (!verifyButton) {
        verifyButton = await this.findButtonByText(page, ['verify', 'continue', 'confirm', 'submit']) as Awaited<ReturnType<typeof page.$>>;
      }
      
      if (verifyButton) {
        await verifyButton.click();
        await this.humanDelay(5000, 8000);
      }

      // Verify we reached success state
      console.log("[AccountFactory] Checking for success state...");
      
      // Wait for navigation or success indicators
      await this.humanDelay(3000, 5000);
      
      // Training mode: capture final state
      await this.captureScreenshot(page, job.id, "final-state");
      await this.trainingPause("Final state - verify account creation success");
      
      // Check for errors
      const verificationError = await this.getPageError(page);
      if (verificationError && verificationError.toLowerCase().includes('error')) {
        throw new Error(`Verification failed: ${verificationError}`);
      }

      // Check if we reached a logged-in state using multiple methods
      const finalUrl = page.url();
      console.log(`[AccountFactory] Current URL: ${finalUrl}`);
      
      const isLoggedIn = await this.verifyLoggedIn(page);
      const isOnDash = await this.isOnDashboard(page);
      
      if (!isLoggedIn && !isOnDash) {
        // Nextdoor may require additional steps
        if (finalUrl.includes('address')) {
          throw new Error("Account requires address verification - manually complete setup");
        }
        if (finalUrl.includes('verify') || finalUrl.includes('phone')) {
          throw new Error("Phone verification incomplete - SMS code may have been invalid");
        }
        if (finalUrl.includes('join') || finalUrl.includes('signup')) {
          throw new Error("Still on signup page - form submission may have failed");
        }
        // Allow continuing if we're past phone verification but on an unknown page
        console.log("[AccountFactory] Warning: Unknown post-verification page, proceeding with cookie export");
      }

      // Export cookies
      const cookies = await page.cookies();
      
      // Require at least some cookies as basic validation
      if (cookies.length < 3) {
        throw new Error(`Insufficient cookies (${cookies.length}) - account may not be authenticated`);
      }
      
      // Check for specific auth-related cookies
      const hasSessionCookie = cookies.some(c => 
        c.name.toLowerCase().includes('session') || 
        c.name.toLowerCase().includes('auth') ||
        c.name.toLowerCase().includes('user')
      );
      
      if (!hasSessionCookie && !isLoggedIn) {
        console.log("[AccountFactory] Warning: No obvious auth cookie found, but proceeding");
      }
      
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
      
      // Save learned selectors if we recorded any during this run
      if (Object.keys(this.recordedSelectors).length > 0) {
        console.log("[AccountFactory] Saving learned selectors:", JSON.stringify(this.recordedSelectors));
        await storage.setAppSetting(
          "account_factory_learned_selectors",
          JSON.stringify(this.recordedSelectors)
        );
      }

    } catch (error) {
      console.error(`[AccountFactory] Job ${job.id} failed:`, error);
      
      // Cancel TextVerified rental to avoid wasting credits
      if (rentalId) {
        console.log(`[AccountFactory] Cancelling TextVerified rental ${rentalId}`);
        await this.textVerified.cancelVerification(rentalId).catch(() => {});
      }
      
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
    if (isWorkerRunning) {
      console.log("[AccountFactory] Worker already running, skipping");
      return;
    }

    isWorkerRunning = true;
    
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
      isWorkerRunning = false;
    }
  }
}

// Export function to start worker
export async function startAccountFactoryWorker(
  apiKey: string, 
  trainingMode?: boolean,
  learningMode?: boolean
): Promise<void> {
  if (isWorkerRunning) {
    console.log("[AccountFactory] Worker already running, request ignored");
    return;
  }
  
  // Both training and learning modes run non-headless for VNC interaction
  const needsVnc = trainingMode || learningMode;
  
  const worker = new AccountFactoryWorker({
    textVerifiedApiKey: apiKey,
    headless: !needsVnc,
    trainingMode: trainingMode ?? false,
    learningMode: learningMode ?? false,
  });
  
  await worker.processPendingJobs();
}

export function isFactoryWorkerRunning(): boolean {
  return isWorkerRunning;
}
