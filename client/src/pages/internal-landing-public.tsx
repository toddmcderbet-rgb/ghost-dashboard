import { useState, useEffect, useMemo } from "react";
import { useParams } from "wouter";
import { useQuery, useMutation } from "@tanstack/react-query";
import { getPublicInternalLandingPage, getDefaultPublicInternalLandingPage, submitInternalLandingForm } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent } from "@/components/ui/card";
import { Loader2, CheckCircle2, XCircle, ChevronRight, Play } from "lucide-react";
import confetti from "canvas-confetti";

interface LandingPageData {
  id: string;
  name: string;
  slug: string;
  heroVideoType: string;
  heroVideoUrl: string | null;
  heroVideoFilePath: string | null;
  heroPosterUrl: string | null;
  copyJson: string;
  configJson: string;
  metaPixelId: string | null;
}

interface CopyConfig {
  page1Headline: string;
  page2Headline: string;
  disqualifyMessage: string;
  successMessage: string;
  mainHeadline: string;
  mainSubheadline: string;
  ctaText: string;
}

interface RevenueOption {
  value: string;
  label: string;
  qualifies: boolean;
}

interface PageConfig {
  revenueOptions: RevenueOption[];
  nicheChips: string[];
}

export default function InternalLandingPublic() {
  const params = useParams<{ slug?: string }>();
  const [step, setStep] = useState<"landing" | "page1" | "page2" | "disqualified" | "success">("landing");
  const [revenueRange, setRevenueRange] = useState("");
  const [nicheText, setNicheText] = useState("");
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [qualified, setQualified] = useState(false);

  const { data: pageData, isLoading, error } = useQuery({
    queryKey: ["internalLandingPublic", params.slug],
    queryFn: () => params.slug ? getPublicInternalLandingPage(params.slug) : getDefaultPublicInternalLandingPage(),
  });

  const copy = useMemo<CopyConfig>(() => {
    if (!pageData?.copyJson) return {
      page1Headline: "See If You Qualify",
      page2Headline: "You Qualify! We'd love to help you get leads!",
      disqualifyMessage: "Not a fit just yet — but keep us in mind as you grow!",
      successMessage: "Submitted! Our team will be in touch with you via text shortly!",
      mainHeadline: "LOCK IN $95 Leads BEFORE",
      mainSubheadline: "Wed | Jan 21",
      ctaText: "EXPIRES SOON | SEE IF YOU QUALIFY"
    };
    try {
      return JSON.parse(pageData.copyJson);
    } catch {
      return {};
    }
  }, [pageData?.copyJson]);

  const config = useMemo<PageConfig>(() => {
    if (!pageData?.configJson) return {
      revenueOptions: [
        { value: "1-15k", label: "$1K - $15K/mo", qualifies: false },
        { value: "15-50k", label: "$15K - $50K/mo", qualifies: true },
        { value: "50-100k", label: "$50K - $100K/mo", qualifies: true },
        { value: "100k+", label: "$100K+/mo", qualifies: true }
      ],
      nicheChips: ["Hardscaping", "Turf", "Pavers/Patios", "Landscape Lighting", "Sod", "Irrigation"]
    };
    try {
      return JSON.parse(pageData.configJson);
    } catch {
      return { revenueOptions: [], nicheChips: [] };
    }
  }, [pageData?.configJson]);

  useEffect(() => {
    if (pageData?.metaPixelId) {
      const script = document.createElement("script");
      script.innerHTML = `
        !function(f,b,e,v,n,t,s)
        {if(f.fbq)return;n=f.fbq=function(){n.callMethod?
        n.callMethod.apply(n,arguments):n.queue.push(arguments)};
        if(!f._fbq)f._fbq=n;n.push=n;n.loaded=!0;n.version='2.0';
        n.queue=[];t=b.createElement(e);t.async=!0;
        t.src=v;s=b.getElementsByTagName(e)[0];
        s.parentNode.insertBefore(t,s)}(window, document,'script',
        'https://connect.facebook.net/en_US/fbevents.js');
        fbq('init', '${pageData.metaPixelId}');
        fbq('track', 'PageView');
      `;
      document.head.appendChild(script);
      const noscript = document.createElement("noscript");
      noscript.innerHTML = `<img height="1" width="1" style="display:none" src="https://www.facebook.com/tr?id=${pageData.metaPixelId}&ev=PageView&noscript=1"/>`;
      document.body.appendChild(noscript);
      return () => {
        script.remove();
        noscript.remove();
      };
    }
  }, [pageData?.metaPixelId]);

  const submitMutation = useMutation({
    mutationFn: () => submitInternalLandingForm(pageData?.slug || params.slug || "", {
      revenueRange,
      nicheText,
      qualified,
      name: qualified ? name : undefined,
      phone: qualified ? phone : undefined,
    }),
    onSuccess: () => {
      setStep("success");
      confetti({
        particleCount: 100,
        spread: 70,
        origin: { y: 0.6 }
      });
    },
  });

  const handlePage1Continue = () => {
    if (!revenueRange || !nicheText.trim()) return;
    const selectedOption = config.revenueOptions.find(o => o.value === revenueRange);
    const isQualified = selectedOption?.qualifies ?? false;
    setQualified(isQualified);
    if (isQualified) {
      setStep("page2");
    } else {
      submitMutation.mutate();
      setStep("disqualified");
    }
  };

  const handlePage2Submit = () => {
    if (!name.trim() || !phone.trim()) return;
    submitMutation.mutate();
  };

  const toggleNiche = (niche: string) => {
    const niches = nicheText.split(",").map(n => n.trim()).filter(Boolean);
    if (niches.includes(niche)) {
      setNicheText(niches.filter(n => n !== niche).join(", "));
    } else {
      setNicheText([...niches, niche].join(", "));
    }
  };

  const selectedNiches = nicheText.split(",").map(n => n.trim()).filter(Boolean);

  if (isLoading) {
    return (
      <div className="min-h-screen bg-black flex items-center justify-center">
        <Loader2 className="w-8 h-8 animate-spin text-white" />
      </div>
    );
  }

  if (error || !pageData) {
    return (
      <div className="min-h-screen bg-black flex items-center justify-center p-4">
        <Card className="w-full max-w-md bg-neutral-900 border-neutral-800">
          <CardContent className="pt-6 text-center">
            <XCircle className="w-12 h-12 text-red-500 mx-auto mb-4" />
            <h2 className="text-xl font-bold text-white mb-2">Page Not Found</h2>
            <p className="text-neutral-400">This landing page is not available.</p>
          </CardContent>
        </Card>
      </div>
    );
  }

  if (step === "landing") {
    return (
      <div className="min-h-screen bg-black text-white">
        <div className="max-w-lg mx-auto px-4 py-8 flex flex-col items-center gap-6">
          {(pageData.heroVideoUrl || pageData.heroVideoFilePath) && (
            <div className="w-full aspect-video bg-neutral-900 rounded-xl overflow-hidden relative">
              <video
                className="w-full h-full object-cover"
                poster={pageData.heroPosterUrl || undefined}
                controls
                playsInline
              >
                <source src={pageData.heroVideoUrl || pageData.heroVideoFilePath || ""} type="video/mp4" />
              </video>
            </div>
          )}

          <div className="text-center space-y-2">
            <h1 className="text-3xl font-bold tracking-tight">{copy.mainHeadline}</h1>
            <p className="text-2xl font-semibold text-primary">{copy.mainSubheadline}</p>
          </div>

          <Button
            size="lg"
            className="w-full py-6 text-lg font-bold bg-primary hover:bg-primary/90"
            onClick={() => setStep("page1")}
            data-testid="button-cta-start"
          >
            {copy.ctaText}
            <ChevronRight className="w-5 h-5 ml-2" />
          </Button>

          <div className="flex items-center gap-2 mt-4">
            <img src="/ghost-logo.png" alt="Ghost Leads" className="h-8 opacity-50" onError={(e) => (e.currentTarget.style.display = "none")} />
            <span className="text-neutral-500 text-sm">Powered by Ghost Leads</span>
          </div>
        </div>
      </div>
    );
  }

  if (step === "page1") {
    return (
      <div className="min-h-screen bg-black text-white">
        <div className="max-w-lg mx-auto px-4 py-8 space-y-6">
          <div className="text-center">
            <h1 className="text-2xl font-bold mb-2">{copy.page1Headline}</h1>
          </div>

          <div className="space-y-4">
            <div>
              <Label className="text-white mb-2 block">What's your average monthly revenue?</Label>
              <div className="grid grid-cols-2 gap-2">
                {config.revenueOptions.map((option) => (
                  <Button
                    key={option.value}
                    variant={revenueRange === option.value ? "default" : "outline"}
                    className={`h-14 ${revenueRange === option.value ? "bg-primary" : "bg-neutral-800 border-neutral-700 text-white hover:bg-neutral-700"}`}
                    onClick={() => setRevenueRange(option.value)}
                    data-testid={`button-revenue-${option.value}`}
                  >
                    {option.label}
                  </Button>
                ))}
              </div>
            </div>

            <div>
              <Label className="text-white mb-2 block">What services do you offer? (Select all)</Label>
              <div className="flex flex-wrap gap-2">
                {config.nicheChips.map((niche) => (
                  <Button
                    key={niche}
                    variant={selectedNiches.includes(niche) ? "default" : "outline"}
                    size="sm"
                    className={selectedNiches.includes(niche) ? "bg-primary" : "bg-neutral-800 border-neutral-700 text-white hover:bg-neutral-700"}
                    onClick={() => toggleNiche(niche)}
                    data-testid={`button-niche-${niche.toLowerCase().replace(/\s+/g, "-")}`}
                  >
                    {niche}
                  </Button>
                ))}
              </div>
              <Input
                className="mt-2 bg-neutral-800 border-neutral-700 text-white"
                placeholder="Or type your niche..."
                value={nicheText}
                onChange={(e) => setNicheText(e.target.value)}
                data-testid="input-niche-text"
              />
            </div>
          </div>

          <Button
            size="lg"
            className="w-full py-6 text-lg font-bold bg-primary hover:bg-primary/90"
            onClick={handlePage1Continue}
            disabled={!revenueRange || !nicheText.trim()}
            data-testid="button-page1-continue"
          >
            Continue
            <ChevronRight className="w-5 h-5 ml-2" />
          </Button>
        </div>
      </div>
    );
  }

  if (step === "page2") {
    return (
      <div className="min-h-screen bg-black text-white">
        <div className="max-w-lg mx-auto px-4 py-8 space-y-6">
          <div className="text-center">
            <CheckCircle2 className="w-12 h-12 text-green-500 mx-auto mb-4" />
            <h1 className="text-2xl font-bold mb-2">{copy.page2Headline}</h1>
          </div>

          <div className="space-y-4">
            <div>
              <Label htmlFor="name" className="text-white mb-2 block">Your Name</Label>
              <Input
                id="name"
                className="h-14 bg-neutral-800 border-neutral-700 text-white"
                placeholder="Full name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                data-testid="input-name"
              />
            </div>

            <div>
              <Label htmlFor="phone" className="text-white mb-2 block">Phone Number</Label>
              <Input
                id="phone"
                type="tel"
                className="h-14 bg-neutral-800 border-neutral-700 text-white"
                placeholder="(555) 123-4567"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                data-testid="input-phone"
              />
            </div>
          </div>

          <Button
            size="lg"
            className="w-full py-6 text-lg font-bold bg-green-600 hover:bg-green-700"
            onClick={handlePage2Submit}
            disabled={!name.trim() || !phone.trim() || submitMutation.isPending}
            data-testid="button-submit"
          >
            {submitMutation.isPending ? <Loader2 className="w-5 h-5 animate-spin" /> : "Submit & Get Started"}
          </Button>
        </div>
      </div>
    );
  }

  if (step === "disqualified") {
    return (
      <div className="min-h-screen bg-black text-white flex items-center justify-center p-4">
        <Card className="w-full max-w-md bg-neutral-900 border-neutral-800">
          <CardContent className="pt-8 pb-8 text-center">
            <div className="text-4xl mb-4">😢</div>
            <h2 className="text-xl font-bold mb-4">{copy.disqualifyMessage}</h2>
            <p className="text-neutral-400 text-sm">As you scale, we'd love to help you generate quality leads.</p>
          </CardContent>
        </Card>
      </div>
    );
  }

  if (step === "success") {
    return (
      <div className="min-h-screen bg-black text-white flex items-center justify-center p-4">
        <Card className="w-full max-w-md bg-neutral-900 border-neutral-800">
          <CardContent className="pt-8 pb-8 text-center">
            <CheckCircle2 className="w-16 h-16 text-green-500 mx-auto mb-4" />
            <h2 className="text-2xl font-bold mb-4">{copy.successMessage}</h2>
            <p className="text-neutral-400">We're excited to work with you!</p>
          </CardContent>
        </Card>
      </div>
    );
  }

  return null;
}