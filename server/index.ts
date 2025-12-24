import express, { type Request, Response, NextFunction } from "express";
import { registerRoutes } from "./routes";
import { serveStatic } from "./static";
import { createServer } from "http";

const app = express();
const httpServer = createServer(app);

declare module "http" {
  interface IncomingMessage {
    rawBody: unknown;
  }
}

app.use(
  express.json({
    verify: (req, _res, buf) => {
      req.rawBody = buf;
    },
  }),
);

app.use(express.urlencoded({ extended: false }));

// Domain-based route gating middleware
const PUBLIC_FORM_DOMAIN = process.env.PUBLIC_FORM_DOMAIN || "home-pros-local.com";
const ADMIN_DOMAIN = process.env.ADMIN_DOMAIN || "ghostleads.app";

// Allowed routes for public form domain
const PUBLIC_ALLOWED_ROUTES = ["/f/", "/thanks/", "/api/forms/slug/", "/api/forms/", "/api/config/", "/assets/", "/@"];
const PUBLIC_BLOCKED_PATTERNS = ["/dashboard", "/admin", "/c/", "/api/clients", "/api/leads", "/api/stats", "/api/client-submissions"];

app.use((req, res, next) => {
  const host = req.get("host") || "";
  const path = req.path;
  
  // Attach domain info to request for frontend use
  (req as any).isPublicDomain = host.includes(PUBLIC_FORM_DOMAIN) || host.includes("home-pros");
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

export function log(message: string, source = "express") {
  const formattedTime = new Date().toLocaleTimeString("en-US", {
    hour: "numeric",
    minute: "2-digit",
    second: "2-digit",
    hour12: true,
  });

  console.log(`${formattedTime} [${source}] ${message}`);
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
    },
  );
})();
