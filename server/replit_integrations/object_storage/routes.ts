import type { Express } from "express";
import { ObjectStorageService, ObjectNotFoundError } from "./objectStorage";

/**
 * Register object storage routes for file uploads.
 *
 * This provides example routes for the presigned URL upload flow:
 * 1. POST /api/uploads/request-url - Get a presigned URL for uploading
 * 2. The client then uploads directly to the presigned URL
 *
 * IMPORTANT: These are example routes. Customize based on your use case:
 * - Add authentication middleware for protected uploads
 * - Add file metadata storage (save to database after upload)
 * - Add ACL policies for access control
 */
export function registerObjectStorageRoutes(app: Express): void {
  const objectStorageService = new ObjectStorageService();

  /**
   * Request a presigned URL for file upload.
   *
   * Request body (JSON):
   * {
   *   "name": "filename.jpg",
   *   "size": 12345,
   *   "contentType": "image/jpeg"
   * }
   *
   * Response:
   * {
   *   "uploadURL": "https://storage.googleapis.com/...",
   *   "objectPath": "/objects/uploads/uuid"
   * }
   *
   * IMPORTANT: The client should NOT send the file to this endpoint.
   * Send JSON metadata only, then upload the file directly to uploadURL.
   */
  app.post("/api/uploads/request-url", async (req, res) => {
    try {
      const { name, size, contentType } = req.body;

      if (!name) {
        return res.status(400).json({
          error: "Missing required field: name",
        });
      }

      const uploadURL = await objectStorageService.getObjectEntityUploadURL();

      // Extract object path from the presigned URL for later reference
      const objectPath = objectStorageService.normalizeObjectEntityPath(uploadURL);

      res.json({
        uploadURL,
        objectPath,
        // Echo back the metadata for client convenience
        metadata: { name, size, contentType },
      });
    } catch (error) {
      console.error("Error generating upload URL:", error);
      res.status(500).json({ error: "Failed to generate upload URL" });
    }
  });

  /**
   * Get a signed URL for directly accessing an object from GCS.
   * 
   * POST /api/objects/signed-url
   * Body: { "objectPath": "/objects/uploads/uuid" }
   * Response: { "signedUrl": "https://storage.googleapis.com/..." }
   * 
   * This bypasses the server proxy and allows browsers to stream directly from GCS,
   * which is more reliable in production deployments.
   */
  app.post("/api/objects/signed-url", async (req, res) => {
    try {
      const { objectPath } = req.body;

      if (!objectPath || typeof objectPath !== "string") {
        return res.status(400).json({ error: "Missing required field: objectPath" });
      }

      // Get a signed URL valid for 1 hour
      const signedUrl = await objectStorageService.getSignedReadUrl(objectPath, 3600);

      res.json({ signedUrl });
    } catch (error: any) {
      console.error("Error generating signed URL:", error?.message || error);

      if (error instanceof ObjectNotFoundError) {
        return res.status(404).json({ error: "Object not found" });
      }

      res.status(500).json({ error: "Failed to generate signed URL" });
    }
  });

  /**
   * Serve uploaded objects with Range request support for video streaming.
   *
   * GET /objects/:objectPath(*)
   *
   * This serves files from object storage. For public files, no auth needed.
   * For protected files, add authentication middleware and ACL checks.
   * 
   * IMPORTANT: Error responses must NOT return HTML to prevent browser video
   * players from receiving HTML when they expect video bytes, which causes
   * MEDIA_ERR_SRC_NOT_SUPPORTED errors.
   */
  app.get("/objects/:objectPath(*)", async (req, res) => {
    // Set headers early to prevent any middleware from returning HTML
    res.setHeader("X-Content-Type-Options", "nosniff");

    try {
      const objectFile = await objectStorageService.getObjectEntityFile(req.path);
      await objectStorageService.downloadObjectWithRange(objectFile, req, res);
    } catch (error: any) {
      console.error("Error serving object:", error?.message || error);

      // Always return proper error responses, never HTML
      // This prevents video players from receiving HTML and showing format errors
      if (error instanceof ObjectNotFoundError) {
        res.setHeader("Content-Type", "application/json");
        return res.status(404).json({ error: "Object not found" });
      }

      // Log detailed error for debugging
      console.error("Object storage error details:", {
        path: req.path,
        errorName: error?.name,
        errorMessage: error?.message,
        stack: error?.stack?.split('\n').slice(0, 3).join('\n')
      });

      res.setHeader("Content-Type", "application/json");
      return res.status(500).json({ error: "Failed to serve object" });
    }
  });
}

