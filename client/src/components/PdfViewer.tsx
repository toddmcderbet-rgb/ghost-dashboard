import { useEffect, useRef, useState, useCallback } from "react";
import { Loader2, AlertCircle, ExternalLink, ChevronLeft, ChevronRight, ZoomIn, ZoomOut } from "lucide-react";
import { Button } from "@/components/ui/button";
import * as pdfjsLib from "pdfjs-dist";

pdfjsLib.GlobalWorkerOptions.workerSrc = "/pdf.worker.min.mjs";

interface PdfViewerProps {
  url: string;
  className?: string;
}

export function PdfViewer({ url, className = "" }: PdfViewerProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [pdfDoc, setPdfDoc] = useState<pdfjsLib.PDFDocumentProxy | null>(null);
  const [currentPage, setCurrentPage] = useState(1);
  const [totalPages, setTotalPages] = useState(0);
  const [scale, setScale] = useState(1.0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [rendering, setRendering] = useState(false);

  useEffect(() => {
    let cancelled = false;

    async function loadPdf() {
      setLoading(true);
      setError(null);

      try {
        console.log("[PdfViewer] Fetching PDF from:", url);
        
        const response = await fetch(url);
        console.log("[PdfViewer] Response status:", response.status);
        console.log("[PdfViewer] Content-Type:", response.headers.get("content-type"));
        
        if (!response.ok) {
          throw new Error(`HTTP ${response.status}: ${response.statusText}`);
        }

        const contentType = response.headers.get("content-type");
        if (!contentType?.includes("application/pdf")) {
          console.error("[PdfViewer] Unexpected content-type:", contentType);
        }

        const arrayBuffer = await response.arrayBuffer();
        const bytes = new Uint8Array(arrayBuffer);
        
        const first8 = String.fromCharCode.apply(null, Array.from(bytes.slice(0, 8)));
        console.log("[PdfViewer] First 8 bytes:", first8);
        
        if (!first8.startsWith("%PDF-")) {
          throw new Error("Response is not a valid PDF file");
        }

        if (cancelled) return;

        console.log("[PdfViewer] Loading PDF document...");
        const loadingTask = pdfjsLib.getDocument({ data: bytes });
        const pdf = await loadingTask.promise;
        
        if (cancelled) return;

        console.log("[PdfViewer] PDF loaded, pages:", pdf.numPages);
        setPdfDoc(pdf);
        setTotalPages(pdf.numPages);
        setCurrentPage(1);
        setLoading(false);
      } catch (err: any) {
        if (cancelled) return;
        console.error("[PdfViewer] Error loading PDF:", err);
        setError(err?.message || "Failed to load PDF");
        setLoading(false);
      }
    }

    loadPdf();

    return () => {
      cancelled = true;
    };
  }, [url]);

  const renderPage = useCallback(async () => {
    if (!pdfDoc || !canvasRef.current || !containerRef.current || rendering) return;

    setRendering(true);

    try {
      const page = await pdfDoc.getPage(currentPage);
      
      const containerWidth = containerRef.current.clientWidth - 32;
      const viewport = page.getViewport({ scale: 1 });
      const baseScale = containerWidth / viewport.width;
      const scaledViewport = page.getViewport({ scale: baseScale * scale });

      const canvas = canvasRef.current;
      const context = canvas.getContext("2d");
      if (!context) {
        setRendering(false);
        return;
      }

      canvas.height = scaledViewport.height;
      canvas.width = scaledViewport.width;

      await page.render({
        canvasContext: context,
        viewport: scaledViewport,
        // @ts-ignore - pdfjs-dist types expect canvas but it works without
      }).promise;
      setRendering(false);
    } catch (err) {
      console.error("[PdfViewer] Error rendering page:", err);
      setRendering(false);
    }
  }, [pdfDoc, currentPage, scale, rendering]);

  useEffect(() => {
    if (pdfDoc) {
      renderPage();
    }
  }, [pdfDoc, currentPage, scale]);

  const goToPrevPage = () => {
    if (currentPage > 1) setCurrentPage(currentPage - 1);
  };

  const goToNextPage = () => {
    if (currentPage < totalPages) setCurrentPage(currentPage + 1);
  };

  const zoomIn = () => setScale((prev) => Math.min(prev + 0.25, 3));
  const zoomOut = () => setScale((prev) => Math.max(prev - 0.25, 0.5));

  if (loading) {
    return (
      <div className={`flex items-center justify-center bg-neutral-800 rounded-lg ${className}`} style={{ minHeight: "200px" }}>
        <div className="text-center">
          <Loader2 className="w-6 h-6 animate-spin text-primary mx-auto mb-2" />
          <p className="text-sm text-muted-foreground">Loading PDF...</p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className={`flex flex-col items-center justify-center bg-neutral-800 rounded-lg gap-3 ${className}`} style={{ minHeight: "200px" }}>
        <AlertCircle className="w-8 h-8 text-amber-500" />
        <p className="text-sm text-muted-foreground">PDF preview failed. Click Open PDF.</p>
        <Button variant="outline" size="sm" asChild>
          <a href={url} target="_blank" rel="noopener noreferrer">
            <ExternalLink className="w-4 h-4 mr-2" />
            Open PDF
          </a>
        </Button>
      </div>
    );
  }

  return (
    <div className={`bg-neutral-800 rounded-lg overflow-hidden ${className}`}>
      <div className="flex items-center justify-between px-3 py-2 bg-neutral-700 border-b border-neutral-600">
        <div className="flex items-center gap-1">
          <Button
            variant="ghost"
            size="icon"
            className="h-7 w-7"
            onClick={goToPrevPage}
            disabled={currentPage <= 1 || rendering}
          >
            <ChevronLeft className="w-4 h-4" />
          </Button>
          <span className="text-xs text-muted-foreground px-2">
            {currentPage} / {totalPages}
          </span>
          <Button
            variant="ghost"
            size="icon"
            className="h-7 w-7"
            onClick={goToNextPage}
            disabled={currentPage >= totalPages || rendering}
          >
            <ChevronRight className="w-4 h-4" />
          </Button>
        </div>
        <div className="flex items-center gap-1">
          <Button
            variant="ghost"
            size="icon"
            className="h-7 w-7"
            onClick={zoomOut}
            disabled={scale <= 0.5 || rendering}
          >
            <ZoomOut className="w-4 h-4" />
          </Button>
          <span className="text-xs text-muted-foreground w-10 text-center">
            {Math.round(scale * 100)}%
          </span>
          <Button
            variant="ghost"
            size="icon"
            className="h-7 w-7"
            onClick={zoomIn}
            disabled={scale >= 3 || rendering}
          >
            <ZoomIn className="w-4 h-4" />
          </Button>
        </div>
      </div>
      <div
        ref={containerRef}
        className="overflow-auto p-4"
        style={{ maxHeight: "350px" }}
      >
        <div className="flex justify-center">
          <canvas ref={canvasRef} className="shadow-lg" />
        </div>
      </div>
    </div>
  );
}
