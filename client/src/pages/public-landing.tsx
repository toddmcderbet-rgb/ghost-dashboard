import { useEffect } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Home, Phone, Shield } from "lucide-react";

export default function PublicLanding() {
  useEffect(() => {
    const meta = document.createElement('meta');
    meta.name = 'robots';
    meta.content = 'noindex, nofollow';
    document.head.appendChild(meta);
    return () => {
      if (document.head.contains(meta)) {
        document.head.removeChild(meta);
      }
    };
  }, []);

  return (
    <>
      <div className="min-h-screen bg-gradient-to-b from-neutral-900 to-neutral-950 flex flex-col items-center justify-center p-4">
        <div className="max-w-2xl w-full text-center space-y-8">
          <div className="space-y-4">
            <div className="flex justify-center">
              <div className="w-16 h-16 bg-primary/10 rounded-full flex items-center justify-center">
                <Home className="w-8 h-8 text-primary" />
              </div>
            </div>
            <h1 className="text-4xl font-bold text-white">Home Pros Local</h1>
            <p className="text-white/60 text-lg max-w-md mx-auto">
              Connecting homeowners with trusted local service professionals.
            </p>
          </div>

          <Card className="bg-white/5 border-white/10">
            <CardContent className="p-8 text-center">
              <Shield className="w-12 h-12 text-green-500 mx-auto mb-4" />
              <h2 className="text-xl font-semibold text-white mb-2">Looking for a Quote?</h2>
              <p className="text-white/60 mb-6">
                If you received a link to request a quote, please use that specific link to get started.
              </p>
              <div className="flex items-center justify-center gap-2 text-white/40 text-sm">
                <Phone className="w-4 h-4" />
                <span>Fast, free quotes from local pros</span>
              </div>
            </CardContent>
          </Card>

          <p className="text-xs text-white/30">
            This site connects you with verified local service providers.
          </p>
        </div>
      </div>
    </>
  );
}
