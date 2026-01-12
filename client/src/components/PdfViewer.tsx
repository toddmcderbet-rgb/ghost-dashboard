import { useState } from "react";
import { Loader2, AlertCircle, ExternalLink } from "lucide-react";
import { Button } from "@/components/ui/button";

interface PdfViewerProps {
  url: string;
  className?: string;
}

export function PdfViewer({ url, className = "" }: PdfViewerProps) {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);

  return (
    <div className={`bg-neutral-100 rounded-lg overflow-hidden ${className}`}>
      {loading && !error && (
        <div className="flex items-center justify-center py-8">
          <div className="text-center">
            <Loader2 className="w-6 h-6 animate-spin text-primary mx-auto mb-2" />
            <p className="text-sm text-muted-foreground">Loading PDF...</p>
          </div>
        </div>
      )}
      
      {error && (
        <div className="flex flex-col items-center justify-center py-8 gap-3">
          <AlertCircle className="w-8 h-8 text-amber-500" />
          <p className="text-sm text-muted-foreground">PDF preview unavailable</p>
          <Button variant="outline" size="sm" asChild>
            <a href={url} target="_blank" rel="noopener noreferrer">
              <ExternalLink className="w-4 h-4 mr-2" />
              Open PDF in new tab
            </a>
          </Button>
        </div>
      )}
      
      <object
        data={url}
        type="application/pdf"
        className={`w-full ${loading && !error ? 'h-0' : ''}`}
        style={{ height: loading && !error ? 0 : '400px' }}
        onLoad={() => setLoading(false)}
        onError={() => {
          setLoading(false);
          setError(true);
        }}
      >
        <div className="flex flex-col items-center justify-center py-8 gap-3">
          <AlertCircle className="w-8 h-8 text-amber-500" />
          <p className="text-sm text-muted-foreground">PDF preview not supported</p>
          <Button variant="outline" size="sm" asChild>
            <a href={url} target="_blank" rel="noopener noreferrer">
              <ExternalLink className="w-4 h-4 mr-2" />
              Open PDF in new tab
            </a>
          </Button>
        </div>
      </object>
    </div>
  );
}
