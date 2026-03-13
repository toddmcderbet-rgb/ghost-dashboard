import express, { type Request, Response, NextFunction } from "express";
import session from "express-session";
import { registerRoutes } from "./routes";
import { serveStatic } from "./static";
import { startInternalPipelineTimer } from "./internalPipelineTimer";
import { createServer } from "http";
import connectPgSimple from "connect-pg-simple";
import { pool } from "./db";

const app = express();
const httpServer = createServer(app);

declare module "http" {
  interface IncomingMessage {
    rawBody: unknown;
  }
}

declare module "express-session" {
  interface SessionData {
    isAuthenticated: boolean;
    userEmail: string;
  }
}

const PgStore = connectPgSimple(session);

app.use(
  express.json({
    verify: (req, _res, buf) => {
      req.rawBody = buf;
    },
  }),
);

app.use(express.urlencoded({ extended: false }));

// Serve attached_assets folder for uploaded files with proper video headers
app.use("/attached_assets", express.static("attached_assets", {
  setHeaders: (res, filePath) => {
    // Ensure proper Content-Type for video files
    if (filePath.endsWith(".mp4")) {
      res.setHeader("Content-Type", "video/mp4");
    }
  }
}));

// Session middleware for authentication with PostgreSQL storage
const sessionStore = new PgStore({
  pool: pool,
  tableName: "session",
  createTableIfMissing: true,
});

app.use(
  session({
    secret: process.env.SESSION_SECRET || "ghost-leads-fallback-secret",
    resave: false,
    saveUninitialized: false,
    store: sessionStore,
    cookie: {
      secure: false, // Set to true only with HTTPS
      httpOnly: true,
      maxAge: 24 * 60 * 60 * 1000, // 24 hours
    },
  })
);

// Domain-based route gating middleware
const PUBLIC_FORM_DOMAIN = process.env.PUBLIC_FORM_DOMAIN || "localhomepros-contactus.com";
const ADMIN_DOMAIN = process.env.ADMIN_DOMAIN || "ghostleads.app";

// Allowed routes for public form domain
const PUBLIC_ALLOWED_ROUTES = ["/f/", "/thanks/", "/api/forms/slug/", "/api/forms/", "/api/config/", "/assets/", "/@", "/objects/", "/api/external-leads/"];
const PUBLIC_BLOCKED_PATTERNS = ["/dashboard", "/admin", "/c/", "/api/clients", "/api/leads", "/api/stats", "/api/client-submissions"];

app.use((req, res, next) => {
  const host = req.get("host") || "";
  const path = req.path;
  
  // Attach domain info to request for frontend use
  (req as any).isPublicDomain = host.includes(PUBLIC_FORM_DOMAIN) || host.includes("localhomepros");
  (req as any).publicFormDomain = PUBLIC_FORM_DOMAIN;
  
  // If on public form domain, restrict routes
  if ((req as any).isPublicDomain) {
    // Allow root path
    if (path === "/" || path === "") {
      return next();
    }
    
    // Check if route is allowed
    const isAllowed = PUBLIC_ALLOWED_ROUTES.some(route => path.startsWith(route));
    const isBlocked = PUBLIC_BLOCKED_PATTERNS.some(pattern => path.startsWith(pattern));
    
    // Block internal routes on public domain
    if (isBlocked || (!isAllowed && !path.startsWith("/api/forms"))) {
      // For API routes, return 404 JSON
      if (path.startsWith("/api/")) {
        return res.status(404).json({ error: "Not found" });
      }
      // For page routes, redirect to homepage
      return res.redirect("/");
    }
  }
  
  next();
});

// Expose domain config to frontend via API
app.get("/api/config/domain", (req, res) => {
  res.json({
    isPublicDomain: (req as any).isPublicDomain || false,
    publicFormDomain: PUBLIC_FORM_DOMAIN,
    adminDomain: ADMIN_DOMAIN,
  });
});

// Authentication endpoints
app.post("/api/auth/login", (req, res) => {
  const { email, password } = req.body;
  
  if (!email || !password) {
    return res.status(400).json({ error: "Email and password are required" });
  }
  
  const adminEmail1 = process.env.ADMIN_EMAIL_1;
  const adminPassword1 = process.env.ADMIN_PASSWORD_1;
  const adminEmail2 = process.env.ADMIN_EMAIL_2;
  const adminPassword2 = process.env.ADMIN_PASSWORD_2;
  
  const isValidUser1 = email === adminEmail1 && password === adminPassword1;
  const isValidUser2 = email === adminEmail2 && password === adminPassword2;
  
  if (isValidUser1 || isValidUser2) {
    req.session.isAuthenticated = true;
    req.session.userEmail = email;
    return res.json({ success: true, email });
  }
  
  return res.status(401).json({ error: "Invalid credentials" });
});

app.post("/api/auth/logout", (req, res) => {
  req.session.destroy((err) => {
    if (err) {
      return res.status(500).json({ error: "Failed to logout" });
    }
    res.clearCookie("connect.sid");
    res.json({ success: true });
  });
});

app.get("/api/auth/check", (req, res) => {
  if (req.session.isAuthenticated) {
    return res.json({ authenticated: true, email: req.session.userEmail });
  }
  return res.json({ authenticated: false });
});

// Middleware to protect admin API routes
const PROTECTED_API_ROUTES = [
  "/api/clients",
  "/api/leads",
  "/api/stats",
  "/api/client-submissions",
  "/api/lead-metadata",
];

const PUBLIC_API_ROUTES = [
  "/api/forms/slug/",
  "/api/forms/", 
  "/api/config/",
  "/api/auth/",
  "/api/clients/token/",      // Client dashboard lookup by token (public)
  "/api/leads/client/",       // Client dashboard lead fetching (public)
  "/api/lead-metadata/client/", // Client dashboard lead metadata (public read + write)
];

app.use((req, res, next) => {
  const path = req.path;
  
  // Skip auth check for public API routes
  if (PUBLIC_API_ROUTES.some(route => path.startsWith(route))) {
    return next();
  }
  
  // Skip auth check for form submissions (public endpoint)
  if (path.includes("/submit")) {
    return next();
  }
  
  // Allow public POST to client-submissions (onboarding form) but protect GET
  if (path === "/api/client-submissions" && req.method === "POST") {
    return next();
  }
  
  // Check if route needs protection
  const needsAuth = PROTECTED_API_ROUTES.some(route => path.startsWith(route));
  
  if (needsAuth && !req.session.isAuthenticated) {
    return res.status(401).json({ error: "Authentication required" });
  }
  
  next();
});

export function log(message: string, source = "express") {
  const formattedTime = new Date().toLocaleTimeString("en-US", {
    hour: "numeric",
    minute: "2-digit",
    second: "2-digit",
    hour12: true,
  });

  console.log(`${formattedTime} [${source}] ${message}`);
}

// Seed the default /takeoff landing page if it doesn't exist
async function seedDefaultLandingPage() {
  const { db } = await import("./db");
  const { internalLandingPages } = await import("@shared/schema");
  const { eq } = await import("drizzle-orm");

  try {
    // Check if a default (empty slug) landing page already exists
    const [existingDefault] = await db.select()
      .from(internalLandingPages)
      .where(eq(internalLandingPages.slug, ""))
      .limit(1);

    if (!existingDefault) {
      // Create the default landing page
      const defaultPage = {
        id: crypto.randomUUID(),
        name: "Landscaping Leads",
        slug: "",
        status: "live" as const,
        heroVideoType: "url",
        heroVideoUrl: "https://cdn.shopify.com/videos/c/o/v/1a013eb9ead341c4b94a5b875dfcfdbb.mp4",
        heroVideoFilePath: null,
        heroPosterUrl: null,
        copyJson: JSON.stringify({
          page1Headline: "See If You Qualify",
          page2Headline: "You Qualify! We'd love to help you get leads!",
          disqualifyMessage: "Not a fit just yet — but keep us in mind as you grow!",
          successMessage: "Submitted! Our team will be in touch with you via text shortly!",
          mainHeadline: "LOCK IN $95 Leads BEFORE",
          mainSubheadline: "Wed | Jan 21",
          ctaText: "SEE IF YOU QUALIFY",
        }),
        configJson: JSON.stringify({
          revenueOptions: [
            { value: "1-15k", label: "$1K - $15K/mo", qualifies: false },
            { value: "15-50k", label: "$15K - $50K/mo", qualifies: true },
            { value: "50-100k", label: "$50K - $100K/mo", qualifies: true },
            { value: "100k+", label: "$100K+/mo", qualifies: true },
          ],
          nicheChips: ["Hardscaping", "Turf", "Pavers/Patios", "Landscape Lighting", "Sod", "Irrigation"],
        }),
        metaPixelId: null,
        trackingPixelUrl: null,
        visits: 0,
      };

      await db.insert(internalLandingPages).values(defaultPage);
      log("Default /takeoff landing page created");
    } else {
      log("Default /takeoff landing page already exists");
    }
  } catch (error) {
    console.error("Error seeding default landing page:", error);
  }
}

async function seedInternalPipelineDefaults() {
  try {
    const { storage } = await import("./storage");
    
    const existingTemplates = await storage.getAllSmsTemplates();
    const existingStages = new Set(existingTemplates.map(t => t.stage));

    const allDefaultTemplates = [
      { stage: "OPT_IN", template: "Hey {{first_name}} it's Gunther from Ghost Media 👋 Saw you're interested in leads for your {{service_type}} business. When's a good time for a quick call?" },
      { stage: "FOLLOW_UP_1", template: "Hey {{first_name}}, just following up! Ready to chat about getting you exclusive leads?" },
      { stage: "FOLLOW_UP_2", template: "Hi {{first_name}}, I know you're busy running your {{service_type}} business. Just wanted to check if you had a few minutes to discuss lead generation." },
      { stage: "FOLLOW_UP_3", template: "Hey {{first_name}}, still interested in growing your {{service_type}} business with exclusive leads? Let me know!" },
      { stage: "FOLLOW_UP_4", template: "Hi {{first_name}}, I don't want to bug you but wanted to make sure you saw my messages about lead generation for {{service_type}}. Any interest?" },
      { stage: "FOLLOW_UP_5", template: "Last check-in {{first_name}}! If you're interested in leads for your {{service_type}} business, just reply here. If not, no worries!" },
      { stage: "FINAL_FOLLOW_UP", template: "Hey {{first_name}}, it's been a while! Just wanted to reach out one more time about leads for your {{service_type}} business. Still interested?" },
      { stage: "MEETING_CONFIRMATION", template: "Hey {{first_name}}, it was great chatting with you. Looking forward to our meeting at {{meeting_time_local}}. ({{meeting_time_et}} Eastern)\nHere is the link: {{meeting_link}}" },
      { stage: "MEETING_DAY_REMINDER", template: "Hey {{first_name}}, friendly reminder our meeting is later today at {{meeting_time_local}} ({{meeting_time_et}} Eastern)" },
      { stage: "MEETING_ONE_HOUR", template: "Hey {{first_name}}, just a heads up our meeting is in one hour." },
      { stage: "MEETING_FIVE_MIN", template: "Hey {{first_name}}, see you in a few minutes.\nHere is the link again: {{meeting_link}}" },
    ];

    const missingTemplates = allDefaultTemplates.filter(t => !existingStages.has(t.stage));
    if (missingTemplates.length > 0) {
      log(`Seeding ${missingTemplates.length} missing SMS templates: ${missingTemplates.map(t => t.stage).join(", ")}`);
      for (const tmpl of missingTemplates) {
        await storage.updateSmsTemplate(tmpl.stage, tmpl.template, true);
      }
      log("Missing SMS templates seeded successfully");
    } else {
      log("All SMS templates present, skipping seed");
    }
    
    // Check if settings already exist
    const existingWebhook = await storage.getPipelineSetting("zapier_webhook_url");
    if (!existingWebhook) {
      log("Seeding default pipeline settings...");
      await storage.setPipelineSetting("zapier_webhook_url", "", "Zapier webhook URL for sending SMS messages");
      await storage.setPipelineSetting("sender_name", "Gunther", "Name to use in SMS messages");
      await storage.setPipelineSetting("company_name", "Ghost Media", "Company name to use in SMS messages");
      log("Default pipeline settings seeded successfully");
    } else {
      log("Pipeline settings already exist, skipping seed");
    }
  } catch (error) {
    console.error("Error seeding internal pipeline defaults:", error);
  }
}

app.use((req, res, next) => {
  const start = Date.now();
  const path = req.path;
  let capturedJsonResponse: Record<string, any> | undefined = undefined;

  const originalResJson = res.json;
  res.json = function (bodyJson, ...args) {
    capturedJsonResponse = bodyJson;
    return originalResJson.apply(res, [bodyJson, ...args]);
  };

  res.on("finish", () => {
    const duration = Date.now() - start;
    if (path.startsWith("/api")) {
      let logLine = `${req.method} ${path} ${res.statusCode} in ${duration}ms`;
      if (capturedJsonResponse) {
        logLine += ` :: ${JSON.stringify(capturedJsonResponse)}`;
      }

      log(logLine);
    }
  });

  next();
});

(async () => {
  await registerRoutes(httpServer, app);

  // Seed operations run in background to avoid blocking server startup
  setTimeout(async () => {
    try {
      await seedDefaultLandingPage();
      await seedInternalPipelineDefaults();
    } catch (error) {
      console.error("Background seeding error:", error);
    }
  }, 5000);

  app.use((err: any, _req: Request, res: Response, _next: NextFunction) => {
    const status = err.status || err.statusCode || 500;
    const message = err.message || "Internal Server Error";

    res.status(status).json({ message });
    throw err;
  });

  // importantly only setup vite in development and after
  // setting up all the other routes so the catch-all route
  // doesn't interfere with the other routes
  if (process.env.NODE_ENV === "production") {
    serveStatic(app);
  } else {
    const { setupVite } = await import("./vite");
    await setupVite(httpServer, app);
  }

  // ALWAYS serve the app on the port specified in the environment variable PORT
  // Other ports are firewalled. Default to 5000 if not specified.
  // this serves both the API and the client.
  // It is the only port that is not firewalled.
  const port = parseInt(process.env.PORT || "5000", 10);
  httpServer.listen(
    {
      port,
      host: "0.0.0.0",
      reusePort: true,
    },
    () => {
      log(`serving on port ${port}`);
      startInternalPipelineTimer();
    },
  );
})();
