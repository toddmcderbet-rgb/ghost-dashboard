// Account Factory Worker - Puppeteer automation for Nextdoor signup
import type { Browser, Page, ElementHandle } from "puppeteer";
import { TextVerifiedService } from "./textverified";
import { storage } from "../storage";
import type { AccountFactoryJob } from "@shared/schema";

// Lazy initialization of puppeteer to avoid blocking server startup
let puppeteerInstance: any = null;

async function getPuppeteer() {
  if (!puppeteerInstance) {
    const puppeteer = (await import("puppeteer-extra")).default;
    const StealthPlugin = (await import("puppeteer-extra-plugin-stealth")).default;
    puppeteer.use(StealthPlugin());
    puppeteerInstance = puppeteer;
  }
  return puppeteerInstance;
}

interface WorkerConfig {
  textVerifiedApiKey: string;
  headless?: boolean;
  trainingMode?: boolean;  // Run with visible browser and capture screenshots
}

// Module-level flag to prevent concurrent runs
let isWorkerRunning = false;

export class AccountFactoryWorker {
  private config: WorkerConfig;
  private textVerified: TextVerifiedService;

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

  // Launch browser with proxy
  private async launchBrowser(proxyString: string): Promise<Browser> {
    const proxy = this.parseProxy(proxyString);
    const puppeteer = await getPuppeteer();
    
    // Resolve Chromium path: prefer env var, then try common locations
    const chromiumPath = process.env.PUPPETEER_EXECUTABLE_PATH || 
      (await this.findChromium());
    
    // Training mode forces non-headless for VNC viewing
    const isHeadless = this.config.trainingMode ? false : (this.config.headless ?? true);
    
    const browser = await puppeteer.launch({
      headless: isHeadless,
      executablePath: chromiumPath,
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
    
    if (this.config.trainingMode) {
      console.log("[AccountFactory] Training mode enabled - browser visible in VNC");
    }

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
  private async clickButtonByText(page: Page, buttonText: string): Promise<void> {
    const clicked = await page.evaluate((text) => {
      const buttons = Array.from(document.querySelectorAll('button'));
      for (const button of buttons) {
        if (button.textContent?.includes(text)) {
          (button as HTMLElement).click();
          return true;
        }
      }
      // Also check divs that act as buttons
      const divButtons = Array.from(document.querySelectorAll('div[role="button"]'));
      for (const div of divButtons) {
        if (div.textContent?.includes(text)) {
          (div as HTMLElement).click();
          return true;
        }
      }
      return false;
    }, buttonText);
    
    if (!clicked) {
      throw new Error(`Could not find button with text: ${buttonText}`);
    }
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
      
      // Update job status to in_progress
      await storage.updateAccountFactoryJob(job.id, { status: "in_progress", currentStep: "launching" });

      // Launch browser with proxy
      browser = await this.launchBrowser(job.proxyString);
      const page = await browser.newPage();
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
      
      // Try multiple email input selectors for robustness
      const emailSelectors = [
        'input[aria-label="Email address"]',
        'input[type="email"]',
        'input[name="email"]',
        'input[placeholder*="email" i]',
        'input[id*="email" i]'
      ];
      
      let emailFilled = false;
      for (const selector of emailSelectors) {
        try {
          await this.humanType(page, selector, job.generatedEmail);
          console.log(`[AccountFactory] Email filled using selector: ${selector}`);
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
      
      // Password input - try multiple selectors
      const passwordSelectors = [
        'input[aria-label="Create a password"]',
        'input[type="password"]',
        'input[name="password"]',
        'input[placeholder*="password" i]'
      ];
      
      let passwordFilled = false;
      for (const selector of passwordSelectors) {
        try {
          await this.humanType(page, selector, job.password);
          console.log(`[AccountFactory] Password filled using selector: ${selector}`);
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
      
      // Click Continue button
      await this.clickButtonByText(page, 'Continue');
      await this.humanDelay(3000, 5000);

      // Training mode: capture after email step
      await this.captureScreenshot(page, job.id, "after-email");
      await this.trainingPause("Email step complete - verify name form loaded");

      // STEP 2: First and Last Name
      console.log("[AccountFactory] Step 2: Filling name...");
      await storage.updateAccountFactoryJob(job.id, { currentStep: "step2_name" });
      
      // Wait for page to settle after email step
      await this.humanDelay(2000, 3000);
      
      // Log current URL after email submission for debugging
      const afterEmailUrl = page.url();
      console.log(`[AccountFactory] After email step, URL: ${afterEmailUrl}`);
      
      // First name - try multiple selectors (placeholder-based works best for Nextdoor)
      const firstNameSelectors = [
        'input[placeholder="First name"]',
        'input[placeholder*="First name" i]',
        'input[aria-label="First name"]',
        'input[name="firstName"]',
        'input[name="first_name"]',
        'input[autocomplete="given-name"]',
        // Nextdoor specific: first input in the name form
        '#nd-page-main form input:first-of-type'
      ];
      
      let firstNameFilled = false;
      for (const selector of firstNameSelectors) {
        try {
          await page.waitForSelector(selector, { timeout: 5000 });
          await this.humanType(page, selector, job.firstName);
          console.log(`[AccountFactory] First name filled using selector: ${selector}`);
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
      
      // Last name - try multiple selectors (placeholder-based works best for Nextdoor)
      const lastNameSelectors = [
        'input[placeholder="Last name"]',
        'input[placeholder*="Last name" i]',
        'input[aria-label="Last name"]',
        'input[name="lastName"]',
        'input[name="last_name"]',
        'input[autocomplete="family-name"]',
        // Nextdoor specific: second input in the name form
        '#nd-page-main form input:nth-of-type(2)'
      ];
      
      let lastNameFilled = false;
      for (const selector of lastNameSelectors) {
        try {
          await page.waitForSelector(selector, { timeout: 3000 });
          await this.humanType(page, selector, job.lastName);
          console.log(`[AccountFactory] Last name filled using selector: ${selector}`);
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
      
      // Wait for and fill street address - try multiple selectors
      const addressSelectors = [
        'input[placeholder="Street address"]',
        'input[placeholder*="Street address" i]',
        'input[aria-label="Street address"]',
        'input[name="address"]',
        'input[name="street"]',
        'input[name="streetAddress"]',
        'input[autocomplete="street-address"]',
        // Nextdoor specific: main address input in form
        '#nd-page-main form input[type="text"]'
      ];
      
      let addressFilled = false;
      for (const selector of addressSelectors) {
        try {
          await page.waitForSelector(selector, { timeout: 5000 });
          await this.humanType(page, selector, job.address || "");
          console.log(`[AccountFactory] Address filled using selector: ${selector}`);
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
      
      // Phone input - try multiple selectors
      const phoneSelectors = [
        'input[placeholder="Mobile number"]',
        'input[placeholder*="Mobile number" i]',
        'input[aria-label="Mobile number"]',
        'input[type="tel"]',
        'input[name="phone"]',
        'input[name="mobile"]',
        'input[name="phoneNumber"]',
        'input[autocomplete="tel"]',
        // Nextdoor specific: phone input in the verification form
        '#nd-page-main input[type="tel"]',
        'div.blocks-e9y5s6 input'
      ];
      
      let phoneInputFound = false;
      let phoneSelector = '';
      for (const selector of phoneSelectors) {
        try {
          await page.waitForSelector(selector, { timeout: 5000 });
          phoneSelector = selector;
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
      
      // Enter verification code - try different selectors
      try {
        await this.humanType(page, 'input[name="code"]', smsCode);
      } catch {
        try {
          await this.humanType(page, 'input[data-testid="verification-code"]', smsCode);
        } catch {
          // Try any visible text input that appeared after phone step
          await this.humanType(page, 'input[type="text"]', smsCode);
        }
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
export async function startAccountFactoryWorker(apiKey: string, trainingMode?: boolean): Promise<void> {
  if (isWorkerRunning) {
    console.log("[AccountFactory] Worker already running, request ignored");
    return;
  }
  
  const worker = new AccountFactoryWorker({
    textVerifiedApiKey: apiKey,
    headless: !trainingMode,  // Training mode uses non-headless for VNC
    trainingMode: trainingMode ?? false,
  });
  
  await worker.processPendingJobs();
}

export function isFactoryWorkerRunning(): boolean {
  return isWorkerRunning;
}
