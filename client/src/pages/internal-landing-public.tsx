import { useState, useEffect, useMemo, useRef } from "react";
import { useParams } from "wouter";
import { useQuery, useMutation } from "@tanstack/react-query";
import { getPublicInternalLandingPage, getDefaultPublicInternalLandingPage, submitInternalLandingForm, getSignedObjectUrl } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent } from "@/components/ui/card";
import { Loader2, CheckCircle2, XCircle, Star, ChevronRight, Phone, Zap, DollarSign, Users, MessageSquare, TrendingUp, Volume2, VolumeX, Play } from "lucide-react";
import confetti from "canvas-confetti";
import ghostLeadsLogo from "@assets/ghost-leads-logo-dark.png";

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
  trackingBeaconUrl: string | null;
}

interface CopyConfig {
  page1Headline: string;
  page2Headline: string;
  disqualifyMessage: string;
  successMessage: string;
  mainHeadline: string;
  mainSubheadline: string;
  ctaText: string;
  leadPrice: string;
  originalPrice: string;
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

function Marquee({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  return (
    <div className={`overflow-hidden whitespace-nowrap ${className}`}>
      <div className="inline-flex animate-marquee">
        {[...Array(3)].map((_, i) => (
          <span key={i} className="flex items-center">{children}</span>
        ))}
      </div>
    </div>
  );
}

function CountdownTimer({ inline = false }: { inline?: boolean }) {
  const [timeLeft, setTimeLeft] = useState({ days: 6, hours: 8, minutes: 13, seconds: 27 });

  useEffect(() => {
    const STORAGE_KEY = "ghost_leads_countdown_end";
    const OLD_STORAGE_KEY = "ghost_leads_countdown_start";
    // Default duration: 6d 8h 13m 27s in milliseconds
    const DEFAULT_DURATION_MS = 
      (6 * 24 * 60 * 60 * 1000) +  // 6 days
      (8 * 60 * 60 * 1000) +       // 8 hours
      (13 * 60 * 1000) +           // 13 minutes
      (27 * 1000);                 // 27 seconds

    let endTimestamp = localStorage.getItem(STORAGE_KEY);

    if (!endTimestamp) {
      // Migrate from old storage key if it exists (preserve existing users' countdowns)
      const oldStartTime = localStorage.getItem(OLD_STORAGE_KEY);
      if (oldStartTime) {
        // Calculate end time based on old start + old 6 day duration, then adjust
        const oldStart = parseInt(oldStartTime, 10);
        const oldEndTime = oldStart + (6 * 24 * 60 * 60 * 1000);
        const remaining = oldEndTime - Date.now();
        if (remaining > 0) {
          // Preserve remaining time from old countdown
          endTimestamp = oldEndTime.toString();
        } else {
          // Old countdown expired, start fresh
          endTimestamp = (Date.now() + DEFAULT_DURATION_MS).toString();
        }
        localStorage.removeItem(OLD_STORAGE_KEY);
      } else {
        // New user - start fresh with default duration
        endTimestamp = (Date.now() + DEFAULT_DURATION_MS).toString();
      }
      localStorage.setItem(STORAGE_KEY, endTimestamp);
    }

    const calculateTimeLeft = () => {
      const end = parseInt(endTimestamp!, 10);
      const remaining = end - Date.now();

      if (remaining <= 0) {
        return { days: 0, hours: 0, minutes: 0, seconds: 0 };
      }

      return {
        days: Math.floor(remaining / (1000 * 60 * 60 * 24)),
        hours: Math.floor((remaining % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60)),
        minutes: Math.floor((remaining % (1000 * 60 * 60)) / (1000 * 60)),
        seconds: Math.floor((remaining % (1000 * 60)) / 1000),
      };
    };

    setTimeLeft(calculateTimeLeft());
    const interval = setInterval(() => setTimeLeft(calculateTimeLeft()), 1000);
    return () => clearInterval(interval);
  }, []);

  if (inline) {
    return (
      <p className="text-[#1ED760] text-sm font-medium">
        {timeLeft.days}d {timeLeft.hours}h {timeLeft.minutes}m {timeLeft.seconds}s remaining
      </p>
    );
  }

  return (
    <div className="bg-[#0B0B0B] border-t border-[#1a1a1a] py-3 px-4">
      <p className="text-center text-sm">
        <span className="text-[#9CA3AF]">LIMITED TIME:</span>{" "}
        <span className="text-white">Order your first lead with no commitment</span>{" "}
        <span className="text-[#1ED760] font-medium">{timeLeft.days} days remaining</span>
      </p>
    </div>
  );
}

export default function InternalLandingPublic() {
  const params = useParams<{ slug?: string }>();
  const formRef = useRef<HTMLDivElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const testimonialVideoRef = useRef<HTMLVideoElement>(null);
  const [isMuted, setIsMuted] = useState(true);
  const [showSoundOverlay, setShowSoundOverlay] = useState(true);
  const [videoError, setVideoError] = useState<string | null>(null);
  const [testimonialPlaying, setTestimonialPlaying] = useState(false);
  const [step, setStep] = useState<"landing" | "qualify" | "contact" | "success" | "disqualified">("landing");
  const [revenueRange, setRevenueRange] = useState("");
  const [nicheText, setNicheText] = useState("");
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");

  const { data: pageData, isLoading, error } = useQuery({
    queryKey: ["internalLandingPublic", params.slug],
    queryFn: () => params.slug ? getPublicInternalLandingPage(params.slug) : getDefaultPublicInternalLandingPage(),
  });

  const copy = useMemo<CopyConfig>(() => {
    const defaults = {
      page1Headline: "See If You Qualify",
      page2Headline: "You Qualify!",
      disqualifyMessage: "Not a fit just yet — but you're on the right path.",
      successMessage: "You're all set. Our team will text you shortly.",
      mainHeadline: "Predictable Leads. Paid Per Qualified Result.",
      mainSubheadline: "We source and deliver verified, high-intent leads. You only pay when they hit your inbox.",
      ctaText: "See If You Qualify",
      leadPrice: "$75",
      originalPrice: "$150",
    };
    if (!pageData?.copyJson) return defaults;
    try {
      return { ...defaults, ...JSON.parse(pageData.copyJson) };
    } catch {
      return defaults;
    }
  }, [pageData?.copyJson]);

  const config = useMemo<PageConfig>(() => {
    const defaults = {
      revenueOptions: [
        { value: "1-15k", label: "$1K - $15K/mo", qualifies: false },
        { value: "15-50k", label: "$15K - $50K/mo", qualifies: true },
        { value: "50-100k", label: "$50K - $100K/mo", qualifies: true },
        { value: "100k+", label: "$100K+/mo", qualifies: true }
      ],
      nicheChips: ["Hardscaping", "Turf", "Pavers/Patios", "Landscape Lighting", "Sod", "Irrigation", "Full-Service"]
    };
    if (!pageData?.configJson) return defaults;
    try {
      return { ...defaults, ...JSON.parse(pageData.configJson) };
    } catch {
      return defaults;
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
      return () => { script.remove(); };
    }
  }, [pageData?.metaPixelId]);

  const submitMutation = useMutation({
    mutationFn: () => submitInternalLandingForm(pageData?.slug || params.slug || "", {
      revenueRange,
      nicheText,
      qualified: true,
      name,
      phone,
      timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
    }),
    onSuccess: () => {
      setStep("success");
      confetti({ particleCount: 80, spread: 60, origin: { y: 0.6 }, colors: ["#1ED760", "#ffffff"] });
      if (pageData?.metaPixelId && typeof window !== "undefined" && (window as any).fbq) {
        (window as any).fbq("track", "Lead");
      }
    },
  });

  const handleQualifySubmit = () => {
    if (!revenueRange || !nicheText.trim()) return;
    const selectedOption = config.revenueOptions.find(o => o.value === revenueRange);
    if (selectedOption?.qualifies) {
      setStep("contact");
    } else {
      setStep("disqualified");
    }
  };

  const handleContactSubmit = () => {
    if (!name.trim() || !phone.trim()) return;
    submitMutation.mutate();
  };

  const scrollToForm = () => {
    formRef.current?.scrollIntoView({ behavior: "smooth" });
  };

  const toggleMute = () => {
    if (videoRef.current) {
      const video = videoRef.current;
      video.muted = !video.muted;
      setIsMuted(video.muted);
      if (!video.muted) {
        setShowSoundOverlay(false);
        // Ensure video plays on user gesture if autoplay failed
        if (video.paused) {
          video.play().catch(() => {});
        }
      }
    }
  };

  // Default fallback VSL video if no per-page video is set
  const DEFAULT_VSL_VIDEO = "/attached_assets/global_vsl_h264.mp4";

  // State for signed video URL (used for object storage videos)
  const [signedVideoUrl, setSignedVideoUrl] = useState<string | null>(null);
  const [isLoadingSignedUrl, setIsLoadingSignedUrl] = useState(false);

  // Determine base video source - prioritize per-page settings, fallback to global
  const baseVideoSrc = useMemo(() => {
    if (!pageData) return null;

    // Priority: 1. Uploaded video (heroVideoFilePath from object storage)
    //           2. External URL (heroVideoUrl)
    //           3. Default global video
    if (pageData.heroVideoFilePath) {
      return pageData.heroVideoFilePath;
    }
    if (pageData.heroVideoUrl) {
      return pageData.heroVideoUrl;
    }
    return DEFAULT_VSL_VIDEO;
  }, [pageData]);

  // Fetch signed URL for object storage videos
  useEffect(() => {
    if (!baseVideoSrc) {
      setSignedVideoUrl(null);
      return;
    }

    // Strip query params for checking path type (but pass full path to API)
    const pathWithoutQuery = baseVideoSrc.split("?")[0];

    // Only fetch signed URL for object storage paths
    if (pathWithoutQuery.startsWith("/objects/")) {
      setIsLoadingSignedUrl(true);
      getSignedObjectUrl(baseVideoSrc)
        .then((url) => {
          setSignedVideoUrl(url);
          setIsLoadingSignedUrl(false);
        })
        .catch((err) => {
          console.error("Failed to get signed video URL:", err);
          setIsLoadingSignedUrl(false);
          // Fall back to direct path (may not work in production)
          setSignedVideoUrl(baseVideoSrc);
        });
    } else {
      // For non-object-storage URLs, use directly
      setSignedVideoUrl(baseVideoSrc);
    }
  }, [baseVideoSrc]);

  // Use signed URL if available, otherwise base source
  const videoSrc = signedVideoUrl;

  // Reset video error when source changes
  useEffect(() => {
    setVideoError(null);
  }, [videoSrc]);

  // Try to autoplay with sound, fallback to muted
  useEffect(() => {
    if (!videoRef.current || !videoSrc) return;

    const video = videoRef.current;

    const tryPlayWithSound = async () => {
      try {
        video.muted = false;
        await video.play();
        setIsMuted(false);
        setShowSoundOverlay(false);
      } catch (e) {
        // Autoplay with sound blocked, fallback to muted
        video.muted = true;
        setIsMuted(true);
        setShowSoundOverlay(true);
        try {
          await video.play();
        } catch (e2) {
          // Even muted autoplay failed
          console.log("Autoplay failed");
        }
      }
    };

    tryPlayWithSound();
  }, [videoSrc]);

  const playTestimonialVideo = () => {
    if (testimonialVideoRef.current) {
      testimonialVideoRef.current.play();
      setTestimonialPlaying(true);
    }
  };

  const selectedNiches = nicheText.split(",").map(n => n.trim()).filter(Boolean);

  const toggleNiche = (niche: string) => {
    if (selectedNiches.includes(niche)) {
      setNicheText(selectedNiches.filter(n => n !== niche).join(", "));
    } else {
      setNicheText([...selectedNiches, niche].join(", "));
    }
  };

  if (isLoading) {
    return (
      <div className="min-h-screen bg-[#0B0B0B] flex items-center justify-center">
        <Loader2 className="w-8 h-8 animate-spin text-[#1ED760]" />
      </div>
    );
  }

  if (error || !pageData) {
    return (
      <div className="min-h-screen bg-[#0B0B0B] flex items-center justify-center p-4">
        <Card className="w-full max-w-md bg-[#141414] border-[#222]">
          <CardContent className="pt-6 text-center">
            <XCircle className="w-12 h-12 text-red-500 mx-auto mb-4" />
            <h2 className="text-xl font-bold text-white mb-2">Page Not Found</h2>
            <p className="text-[#9CA3AF]">This landing page is not available.</p>
          </CardContent>
        </Card>
      </div>
    );
  }

  if (step === "qualify") {
    return (
      <div className="min-h-screen bg-[#0B0B0B] text-white">
        <style>{`
          @keyframes marquee { 0% { transform: translateX(0); } 100% { transform: translateX(-33.33%); } }
          .animate-marquee { animation: marquee 25s linear infinite; }
        `}</style>
        <div className="max-w-lg mx-auto px-4 py-8">
          <div className="mb-8">
            <div className="h-1 bg-[#141414] rounded-full overflow-hidden">
              <div className="h-full w-1/2 bg-[#1ED760] rounded-full" />
            </div>
            <p className="text-xs text-[#9CA3AF] mt-2">Step 1 of 2</p>
          </div>

          <h1 className="text-2xl font-bold mb-6">{copy.page1Headline}</h1>

          <div className="space-y-6">
            <div>
              <Label className="text-white mb-3 block">What's your average monthly revenue?</Label>
              <div className="grid grid-cols-2 gap-3">
                {config.revenueOptions.map((option) => (
                  <Button
                    key={option.value}
                    variant="outline"
                    className={`h-14 border-2 transition-all ${
                      revenueRange === option.value 
                        ? "bg-[#1ED760]/10 border-[#1ED760] text-[#1ED760]" 
                        : "bg-[#141414] border-[#333] text-white hover:border-[#1ED760]/50"
                    }`}
                    onClick={() => setRevenueRange(option.value)}
                    data-testid={`button-revenue-${option.value}`}
                  >
                    {option.label}
                  </Button>
                ))}
              </div>
            </div>

            <div>
              <Label className="text-white mb-3 block">What services do you offer?</Label>
              <div className="flex flex-wrap gap-2 mb-3">
                {config.nicheChips.map((niche) => (
                  <Button
                    key={niche}
                    variant="outline"
                    size="sm"
                    className={`transition-all ${
                      selectedNiches.includes(niche)
                        ? "bg-[#1ED760]/10 border-[#1ED760] text-[#1ED760]"
                        : "bg-[#141414] border-[#333] text-white hover:border-[#1ED760]/50"
                    }`}
                    onClick={() => toggleNiche(niche)}
                    data-testid={`button-niche-${niche.toLowerCase().replace(/\s+/g, "-")}`}
                  >
                    {niche}
                  </Button>
                ))}
              </div>
              <Input
                className="bg-[#141414] border-[#333] text-white placeholder:text-[#666]"
                placeholder="Or type your niche..."
                value={nicheText}
                onChange={(e) => setNicheText(e.target.value)}
                data-testid="input-niche-text"
              />
            </div>
          </div>

          <Button
            className="w-full h-14 mt-8 bg-[#1ED760] hover:bg-[#1DB954] text-black font-semibold text-lg"
            onClick={handleQualifySubmit}
            disabled={!revenueRange || !nicheText.trim()}
            data-testid="button-qualify-continue"
          >
            Continue
            <ChevronRight className="w-5 h-5 ml-2" />
          </Button>
        </div>
      </div>
    );
  }

  if (step === "contact") {
    // Phone validation: 10-15 digits, allow +, spaces, dashes
    const validatePhone = (phoneValue: string): boolean => {
      const digits = phoneValue.replace(/\D/g, "");
      return digits.length >= 10 && digits.length <= 15;
    };
    const isPhoneValid = validatePhone(phone);
    const showPhoneError = phone.length > 0 && !isPhoneValid;

    return (
      <div className="min-h-screen bg-[#0B0B0B] text-white">
        <div className="max-w-lg mx-auto px-4 py-8">
          <div className="mb-8">
            <div className="h-1 bg-[#141414] rounded-full overflow-hidden">
              <div className="h-full w-full bg-[#1ED760] rounded-full" />
            </div>
            <p className="text-xs text-[#9CA3AF] mt-2">Step 2 of 2</p>
          </div>

          <div className="mb-6">
            <div className="flex items-center gap-2">
              <CheckCircle2 className="w-6 h-6 text-[#1ED760]" />
              <h1 className="text-2xl font-bold">{copy.page2Headline}</h1>
            </div>
            <p className="text-sm text-[#9CA3AF] mt-2 ml-8">One of our representatives will be in contact ASAP.</p>
          </div>

          <div className="space-y-4">
            <div>
              <Label htmlFor="name" className="text-white mb-2 block">Your Name</Label>
              <Input
                id="name"
                className="h-14 bg-[#141414] border-[#333] text-white placeholder:text-[#666]"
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
                className={`h-14 bg-[#141414] text-white placeholder:text-[#666] ${showPhoneError ? 'border-red-500' : 'border-[#333]'}`}
                placeholder="(555) 123-4567"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                data-testid="input-phone"
              />
              {showPhoneError && (
                <p className="text-red-400 text-xs mt-1">Please enter a valid phone number (10-15 digits)</p>
              )}
              <div className="flex items-center gap-1.5 mt-2">
                <svg className="w-3 h-3 text-[#666]" fill="currentColor" viewBox="0 0 20 20">
                  <path fillRule="evenodd" d="M5 9V7a5 5 0 0110 0v2a2 2 0 012 2v5a2 2 0 01-2 2H5a2 2 0 01-2-2v-5a2 2 0 012-2zm8-2v2H7V7a3 3 0 016 0z" clipRule="evenodd" />
                </svg>
                <span className="text-xs text-[#666]">No spam. Service-related messages only.</span>
              </div>
            </div>
          </div>

          <Button
            className="w-full h-14 mt-8 bg-[#1ED760] hover:bg-[#1DB954] text-black font-semibold text-lg"
            onClick={handleContactSubmit}
            disabled={!name.trim() || !isPhoneValid || submitMutation.isPending}
            data-testid="button-submit"
          >
            {submitMutation.isPending ? <Loader2 className="w-5 h-5 animate-spin" /> : "SEE IF YOU QUALIFY"}
            {!submitMutation.isPending && <ChevronRight className="w-5 h-5 ml-2" />}
          </Button>
        </div>
      </div>
    );
  }

  if (step === "disqualified") {
    return (
      <div className="min-h-screen bg-[#0B0B0B] text-white flex items-center justify-center p-4">
        <Card className="w-full max-w-md bg-[#141414] border-[#222]">
          <CardContent className="pt-8 pb-8 text-center">
            <div className="text-4xl mb-4">🌱</div>
            <h2 className="text-xl font-bold mb-4">{copy.disqualifyMessage}</h2>
            <p className="text-[#9CA3AF] text-sm">Keep us in mind as you grow.</p>
          </CardContent>
        </Card>
      </div>
    );
  }

  if (step === "success") {
    return (
      <div className="min-h-screen bg-[#0B0B0B] text-white flex items-center justify-center p-4">
        <Card className="w-full max-w-md bg-[#141414] border-[#222]">
          <CardContent className="pt-8 pb-8 text-center">
            <CheckCircle2 className="w-16 h-16 text-[#1ED760] mx-auto mb-4" />
            <h2 className="text-2xl font-bold mb-4">{copy.successMessage}</h2>
            <p className="text-[#9CA3AF]">We're excited to work with you!</p>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#0B0B0B]">
      <style>{`
        @keyframes marquee { 0% { transform: translateX(0); } 100% { transform: translateX(-33.33%); } }
        .animate-marquee { animation: marquee 25s linear infinite; }
      `}</style>
      <header className="bg-[#0B0B0B] py-4 px-4 flex items-center justify-center">
        <img src={ghostLeadsLogo} alt="Ghost Leads" className="h-12 md:h-14 object-contain" />
      </header>
      <section className="bg-[#0B0B0B] pt-4 pb-6 px-4 text-center">
        <div className="max-w-lg mx-auto">
          <h1 className="text-2xl md:text-3xl font-bold text-white mb-3 leading-tight">
            FOR A LIMITED TIME <span className="text-[#1ED760]">ORDER 1 LEAD</span> TO GET STARTED!
          </h1>

          <CountdownTimer inline />

          {videoSrc && (
            <div className="mt-4 mb-4">
              <div className="bg-[#141414] rounded-xl overflow-hidden border border-[#222] relative">
                <video
                  ref={videoRef}
                  className="w-full aspect-video object-cover"
                  poster={pageData.heroPosterUrl || undefined}
                  playsInline
                  loop
                  preload="auto"
                  onError={(e) => {
                    const video = e.target as HTMLVideoElement;
                    const error = video.error;
                    const errorCodes: Record<number, string> = {
                      1: "MEDIA_ERR_ABORTED",
                      2: "MEDIA_ERR_NETWORK", 
                      3: "MEDIA_ERR_DECODE",
                      4: "MEDIA_ERR_SRC_NOT_SUPPORTED"
                    };
                    const errorCode = error?.code || 0;
                    const errorName = errorCodes[errorCode] || "UNKNOWN";
                    const errorMsg = error?.message || "No details";
                    console.error(`Video error [${errorCode}/${errorName}]: ${errorMsg}`, { src: videoSrc, networkState: video.networkState, readyState: video.readyState });
                    setVideoError(`Error ${errorCode} (${errorName}): ${errorMsg}`);
                  }}
                >
                  <source src={videoSrc} type="video/mp4" />
                </video>

                {/* Video error message */}
                {videoError && (
                  <div className="absolute bottom-0 left-0 right-0 bg-red-900/80 text-white text-xs p-2">
                    {videoError}
                  </div>
                )}

                {/* Tap for sound overlay */}
                {isMuted && showSoundOverlay && (
                  <button
                    onClick={toggleMute}
                    className="absolute inset-0 flex items-center justify-center bg-black/30 transition-opacity hover:bg-black/40"
                    data-testid="button-tap-for-sound"
                  >
                    <div className="flex items-center gap-2 bg-black/70 backdrop-blur-sm px-5 py-3 rounded-full border border-white/20">
                      <Volume2 className="w-5 h-5 text-white" />
                      <span className="text-white text-sm font-medium">Tap for sound</span>
                    </div>
                  </button>
                )}

                {/* Mute/unmute button */}
                <button
                  onClick={toggleMute}
                  className="absolute bottom-3 right-3 w-12 h-12 rounded-full bg-black/60 backdrop-blur-sm border border-white/20 flex items-center justify-center transition-all hover:bg-black/80 hover:scale-105"
                  aria-label={isMuted ? "Unmute" : "Mute"}
                  data-testid="button-video-mute"
                >
                  {isMuted ? (
                    <VolumeX className="w-6 h-6 text-white" />
                  ) : (
                    <Volume2 className="w-6 h-6 text-white" />
                  )}
                </button>
              </div>
              <p className="text-white text-xs mt-2">*Limited-time intro offer. Minimum order resets to 10 leads soon.</p>
            </div>
          )}
        </div>
      </section>
      <section className="bg-[#141414] py-3">
        <Marquee className="text-[#9CA3AF] text-sm font-medium">
          <span className="mx-6">ONLY PAY PER QUALIFIED LEAD</span>
          <span className="mx-6 text-[#333]">•</span>
          <span className="mx-6">NO RETAINERS</span>
          <span className="mx-6 text-[#333]">•</span>
          <span className="mx-6">NO AD SPEND</span>
          <span className="mx-6 text-[#333]">•</span>
          <span className="mx-6">REAL BUYERS ONLY</span>
          <span className="mx-6 text-[#333]">•</span>
        </Marquee>
      </section>
      <section ref={formRef} className="bg-[#0B0B0B] py-6 px-4">
        <style>{`
          .revenue-btn {
            position: relative;
            background: #F7F7F7;
            color: #0B0B0B;
            border: 1px solid rgba(76, 224, 140, 0.85);
            box-shadow: 0 0 0 2px rgba(76, 224, 140, 0.12), 0 10px 30px rgba(0,0,0,0.35);
            transition: transform 120ms ease, background 160ms ease, box-shadow 160ms ease, border-color 160ms ease;
          }
          .revenue-btn::before {
            content: '';
            position: absolute;
            top: 0;
            left: 0;
            right: 0;
            height: 50%;
            background: linear-gradient(180deg, rgba(255,255,255,0.4) 0%, rgba(255,255,255,0) 100%);
            border-radius: inherit;
            pointer-events: none;
          }
          .revenue-btn:active {
            transform: scale(0.99);
          }
          .revenue-btn.selected {
            background: #4CE08C;
            color: #07110A;
            border: 1px solid rgba(76, 224, 140, 1);
            box-shadow: 0 0 0 3px rgba(76, 224, 140, 0.25), 0 16px 40px rgba(0,0,0,0.45);
          }
          .services-input {
            background: #F7F7F7;
            color: #0B0B0B;
            border: 1px solid rgba(76, 224, 140, 0.65);
            box-shadow: 0 0 0 2px rgba(76, 224, 140, 0.10);
            min-height: 52px;
            font-size: 16px;
          }
          .services-input::placeholder {
            color: rgba(0,0,0,0.5);
          }
          .services-input:focus {
            box-shadow: 0 0 0 3px rgba(76, 224, 140, 0.22);
            outline: none;
          }
          .continue-btn {
            height: 56px;
            background: #4CE08C;
            color: #07110A;
            font-weight: 600;
          }
          .continue-btn:disabled {
            background: rgba(76,224,140,0.25);
            color: rgba(255,255,255,0.6);
            box-shadow: none;
          }
        `}</style>
        <div className="max-w-md mx-auto">
          <h2 className="text-white text-center mb-4 font-black text-[24px]">SEE IF YOU QUALIFY 👇</h2>

          <div className="space-y-5">
            <div>
              <Label className="text-white mb-3 block text-[16px] text-center">What's your average monthly revenue?</Label>
              <div className="grid grid-cols-2 gap-3">
                {config.revenueOptions.map((option) => (
                  <button
                    key={option.value}
                    className={`revenue-btn h-14 px-4 rounded-lg text-sm font-medium ${
                      revenueRange === option.value ? "selected" : ""
                    }`}
                    onClick={() => setRevenueRange(option.value)}
                    data-testid={`button-revenue-${option.value}`}
                  >
                    {option.label}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <Label className="text-white mb-2 block text-center text-[16px] font-normal">What services do you offer?</Label>
              <input
                className="services-input w-full px-4 rounded-lg"
                placeholder="e.g., Hardscaping, Turf, Landscaping..."
                value={nicheText}
                onChange={(e) => setNicheText(e.target.value)}
                data-testid="input-niche-text"
              />
              <p className="text-[#666] text-xs mt-2">
                Examples: Hardscaping, Turf / Artificial Turf, Maintenance / Mowing, Landscaping Design/Build, Irrigation
              </p>
            </div>

            <button
              className="continue-btn w-full rounded-lg flex items-center justify-center text-lg"
              onClick={handleQualifySubmit}
              disabled={!revenueRange || !nicheText.trim()}
              data-testid="button-qualify-inline"
            >
              Continue
              <ChevronRight className="w-5 h-5 ml-2" />
            </button>
          </div>
        </div>
      </section>
      <section className="bg-[#0B0B0B] py-16 px-4">
        <div className="max-w-4xl mx-auto">
          <div className="text-center mb-12">
            <p className="text-[#1ED760] text-sm font-medium tracking-wider uppercase mb-2">MEET GHOST LEADS</p>
            <h2 className="text-2xl md:text-3xl font-bold text-white">Your hidden partner for predictable growth</h2>
          </div>

          <div className="grid md:grid-cols-3 gap-6">
            <Card className="bg-[#141414] border-[#222]">
              <CardContent className="pt-6">
                <div className="w-12 h-12 bg-[#1ED760]/10 rounded-lg flex items-center justify-center mb-4">
                  <DollarSign className="w-6 h-6 text-[#1ED760]" />
                </div>
                <h3 className="text-white font-semibold text-lg mb-2">Guaranteed Lead Costs</h3>
                <p className="text-[#9CA3AF] text-sm mb-4">Predictable CAC. No surprises.</p>
                <ul className="space-y-2 text-sm text-[#9CA3AF]">
                  <li className="flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 text-[#1ED760]" />
                    Fast forms
                  </li>
                  <li className="flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 text-[#1ED760]" />
                    Verified phone numbers
                  </li>
                  <li className="flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 text-[#1ED760]" />
                    Market-rate pricing only
                  </li>
                </ul>
              </CardContent>
            </Card>

            <Card className="bg-[#141414] border-[#222]">
              <CardContent className="pt-6">
                <div className="w-12 h-12 bg-[#1ED760]/10 rounded-lg flex items-center justify-center mb-4">
                  <Zap className="w-6 h-6 text-[#1ED760]" />
                </div>
                <h3 className="text-white font-semibold text-lg mb-2">We Source & Deliver Daily</h3>
                <p className="text-[#9CA3AF] text-sm mb-4">Speed-to-lead advantage.</p>
                <ul className="space-y-2 text-sm text-[#9CA3AF]">
                  <li className="flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 text-[#1ED760]" />
                    Facebook, TikTok, Google
                  </li>
                  <li className="flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 text-[#1ED760]" />
                    Instant alerts
                  </li>
                  <li className="flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 text-[#1ED760]" />
                    Real-time delivery
                  </li>
                </ul>
              </CardContent>
            </Card>

            <Card className="bg-[#141414] border-[#222]">
              <CardContent className="pt-6">
                <div className="w-12 h-12 bg-[#1ED760]/10 rounded-lg flex items-center justify-center mb-4">
                  <TrendingUp className="w-6 h-6 text-[#1ED760]" />
                </div>
                <h3 className="text-white font-semibold text-lg mb-2">You Close. Pay Per Lead.</h3>
                <p className="text-[#9CA3AF] text-sm mb-4">Simple, transparent pricing.</p>
                <ul className="space-y-2 text-sm text-[#9CA3AF]">
                  <li className="flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 text-[#1ED760]" />
                    <span className="text-[#1ED760] font-medium">{copy.leadPrice}–{copy.originalPrice}</span> market rate
                  </li>
                  <li className="flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 text-[#1ED760]" />
                    No retainers
                  </li>
                  <li className="flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 text-[#1ED760]" />
                    No contracts
                  </li>
                </ul>
              </CardContent>
            </Card>
          </div>
        </div>
      </section>
      <section ref={formRef} className="bg-[#141414] py-12 px-4 overflow-hidden">
        <div className="max-w-md mx-auto text-center mb-8">
          <h2 className="text-2xl font-bold text-white mb-2">Real Leads Sent Instantly To Your Phone</h2>
          <p className="text-[#9CA3AF]">Every lead arrives with name, verified phone number, and service request.</p>
        </div>

        <style>{`
          @keyframes scrollLeads { 0% { transform: translateX(0); } 100% { transform: translateX(-50%); } }
          .leads-scroll { animation: scrollLeads 30s linear infinite; }
          .leads-scroll:hover { animation-play-state: paused; }
        `}</style>

        <div className="relative">
          <div className="flex leads-scroll" style={{ width: 'max-content' }}>
            {[...Array(2)].map((_, setIndex) => (
              <div key={setIndex} className="flex gap-4">
                <div className="bg-[#0B0B0B] rounded-xl p-5 border border-[#222] w-[320px] flex-shrink-0">
                  <div className="flex items-center gap-3 mb-3">
                    <div className="w-8 h-8 rounded-full bg-[#1ED760]/20 flex items-center justify-center">
                      <MessageSquare className="w-4 h-4 text-[#1ED760]" />
                    </div>
                    <div className="text-left">
                      <p className="text-white font-medium text-sm">🟢 New Lead — Landscaping</p>
                      <p className="text-[#9CA3AF] text-xs">Just now</p>
                    </div>
                  </div>
                  <div className="bg-[#141414] rounded-lg p-3 text-left space-y-1.5">
                    <p className="text-white text-sm"><span className="text-[#9CA3AF]">Name:</span> Sarah Johnson</p>
                    <p className="text-white text-sm"><span className="text-[#9CA3AF]">Phone:</span> (555) 234-5678</p>
                    <p className="text-white text-sm"><span className="text-[#9CA3AF]">Service:</span> Front yard landscaping</p>
                    <p className="text-white text-xs"><span className="text-[#9CA3AF]">Message:</span> Looking for a complete redesign with pavers and native plants.</p>
                  </div>
                </div>

                <div className="bg-[#0B0B0B] rounded-xl p-5 border border-[#222] w-[320px] flex-shrink-0">
                  <div className="flex items-center gap-3 mb-3">
                    <div className="w-8 h-8 rounded-full bg-[#1ED760]/20 flex items-center justify-center">
                      <MessageSquare className="w-4 h-4 text-[#1ED760]" />
                    </div>
                    <div className="text-left">
                      <p className="text-white font-medium text-sm">🟢 New Lead — Turf</p>
                      <p className="text-[#9CA3AF] text-xs">Just now</p>
                    </div>
                  </div>
                  <div className="bg-[#141414] rounded-lg p-3 text-left space-y-1.5">
                    <p className="text-white text-sm"><span className="text-[#9CA3AF]">Name:</span> Michael Ramirez</p>
                    <p className="text-white text-sm"><span className="text-[#9CA3AF]">Phone:</span> (555) 418-9023</p>
                    <p className="text-white text-sm"><span className="text-[#9CA3AF]">Service:</span> Artificial turf installation</p>
                    <p className="text-white text-xs"><span className="text-[#9CA3AF]">Message:</span> Looking to replace natural grass with turf in my backyard. Have kids and dogs.</p>
                  </div>
                </div>

                <div className="bg-[#0B0B0B] rounded-xl p-5 border border-[#222] w-[320px] flex-shrink-0">
                  <div className="flex items-center gap-3 mb-3">
                    <div className="w-8 h-8 rounded-full bg-[#1ED760]/20 flex items-center justify-center">
                      <MessageSquare className="w-4 h-4 text-[#1ED760]" />
                    </div>
                    <div className="text-left">
                      <p className="text-white font-medium text-sm">🟢 New Lead — Patio</p>
                      <p className="text-[#9CA3AF] text-xs">Just now</p>
                    </div>
                  </div>
                  <div className="bg-[#141414] rounded-lg p-3 text-left space-y-1.5">
                    <p className="text-white text-sm"><span className="text-[#9CA3AF]">Name:</span> Jessica Lee</p>
                    <p className="text-white text-sm"><span className="text-[#9CA3AF]">Phone:</span> (555) 771-3409</p>
                    <p className="text-white text-sm"><span className="text-[#9CA3AF]">Service:</span> Patio installation</p>
                    <p className="text-white text-xs"><span className="text-[#9CA3AF]">Message:</span> Interested in a paver patio for entertaining. About 400 sq ft, possibly with a fire pit.</p>
                  </div>
                </div>

                <div className="bg-[#0B0B0B] rounded-xl p-5 border border-[#222] w-[320px] flex-shrink-0 mr-4">
                  <div className="flex items-center gap-3 mb-3">
                    <div className="w-8 h-8 rounded-full bg-[#1ED760]/20 flex items-center justify-center">
                      <MessageSquare className="w-4 h-4 text-[#1ED760]" />
                    </div>
                    <div className="text-left">
                      <p className="text-white font-medium text-sm">🟢 New Lead — Driveway</p>
                      <p className="text-[#9CA3AF] text-xs">Just now</p>
                    </div>
                  </div>
                  <div className="bg-[#141414] rounded-lg p-3 text-left space-y-1.5">
                    <p className="text-white text-sm"><span className="text-[#9CA3AF]">Name:</span> Daniel Thompson</p>
                    <p className="text-white text-sm"><span className="text-[#9CA3AF]">Phone:</span> (555) 609-1128</p>
                    <p className="text-white text-sm"><span className="text-[#9CA3AF]">Service:</span> Driveway installation</p>
                    <p className="text-white text-xs"><span className="text-[#9CA3AF]">Message:</span> Need to replace existing concrete driveway. Interested in stamped concrete or pavers.</p>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="max-w-md mx-auto mt-8">
          <Button
            className="w-full h-14 bg-[#1ED760] hover:bg-[#1DB954] text-black font-semibold text-lg"
            onClick={() => setStep("qualify")}
            data-testid="button-cta-secondary"
          >
            SEE IF YOU QUALIFY
            <ChevronRight className="w-5 h-5 ml-2" />
          </Button>
        </div>
      </section>
      <section className="bg-[#0B0B0B] py-16 px-4">
        <div className="max-w-2xl mx-auto">
          <h2 className="text-2xl font-bold text-white text-center mb-8">What Our Partners Say</h2>

          <div className="max-w-sm mx-auto mb-8">
            <div className="relative rounded-xl overflow-hidden bg-[#141414]" style={{ aspectRatio: '9/16' }}>
              <video
                ref={testimonialVideoRef}
                className={`w-full h-full object-cover ${testimonialPlaying ? 'block' : 'hidden'}`}
                playsInline
                preload="auto"
                controls={testimonialPlaying}
                onEnded={() => setTestimonialPlaying(false)}
              >
                <source src="/attached_assets/Ver_2_-_Idea_2_-_Hook_1_-_AI-esv2-70p-bg-100p_(2)_1768484624547.mp4" type="video/mp4" />
              </video>
              {!testimonialPlaying && (
                <button
                  onClick={playTestimonialVideo}
                  className="absolute inset-0 flex items-center justify-center"
                  aria-label="Play video"
                  data-testid="button-testimonial-play"
                >
                  <img 
                    src="/attached_assets/image_1768485555331.png" 
                    alt="Testimonial cover" 
                    className="absolute inset-0 w-full h-full object-cover"
                  />
                  <div className="absolute inset-0 bg-black/20" />
                  <div className="relative w-20 h-20 rounded-full bg-black/60 backdrop-blur-sm border-2 border-white/30 flex items-center justify-center transition-transform hover:scale-110">
                    <Play className="w-10 h-10 text-white ml-1" fill="white" />
                  </div>
                </button>
              )}
            </div>
          </div>

          <style>{`
            @keyframes scrollReviews { 
              0% { transform: translateY(0); } 
              100% { transform: translateY(-50%); } 
            }
            .reviews-scroll { animation: scrollReviews 40s linear infinite; }
            .reviews-scroll:hover { animation-play-state: paused; }
          `}</style>

          <div className="h-[500px] overflow-hidden relative">
            <div className="reviews-scroll">
              {[...Array(2)].map((_, setIndex) => (
                <div key={setIndex} className="space-y-4">
                  <Card className="bg-[#141414] border-[#222]">
                    <CardContent className="pt-5 pb-5">
                      <div className="flex gap-1 mb-2">
                        {[...Array(5)].map((_, i) => (
                          <Star key={i} className="w-4 h-4 fill-[#1ED760] text-[#1ED760]" />
                        ))}
                      </div>
                      <p className="text-[#9CA3AF] text-sm mb-2">
                        "The leads were amazing quality. I only had 2 of the 7 that I didn't meet with. One of the leads is a potential 6-figure project."
                      </p>
                      <p className="text-white font-medium text-sm">— Jarred S.</p>
                    </CardContent>
                  </Card>

                  <Card className="bg-[#141414] border-[#222]">
                    <CardContent className="pt-5 pb-5">
                      <div className="flex gap-1 mb-2">
                        {[...Array(5)].map((_, i) => (
                          <Star key={i} className="w-4 h-4 fill-[#1ED760] text-[#1ED760]" />
                        ))}
                      </div>
                      <p className="text-[#9CA3AF] text-sm mb-2">
                        "Partnering with Ghost was the best decision we made this year. They know exactly how to leverage metrics to drive results."
                      </p>
                      <p className="text-white font-medium text-sm">— Brian M.</p>
                    </CardContent>
                  </Card>

                  <Card className="bg-[#141414] border-[#222]">
                    <CardContent className="pt-5 pb-5">
                      <div className="flex gap-1 mb-2">
                        {[...Array(5)].map((_, i) => (
                          <Star key={i} className="w-4 h-4 fill-[#1ED760] text-[#1ED760]" />
                        ))}
                      </div>
                      <p className="text-[#9CA3AF] text-sm mb-2">
                        "We were skeptical at first because we've tried lead services before. These were different. People answered the phone, knew what they wanted, and were ready for quotes. Closed 3 out of the first 8."
                      </p>
                      <p className="text-white font-medium text-sm">— Alex R.</p>
                    </CardContent>
                  </Card>

                  <Card className="bg-[#141414] border-[#222]">
                    <CardContent className="pt-5 pb-5">
                      <div className="flex gap-1 mb-2">
                        {[...Array(5)].map((_, i) => (
                          <Star key={i} className="w-4 h-4 fill-[#1ED760] text-[#1ED760]" />
                        ))}
                      </div>
                      <p className="text-[#9CA3AF] text-sm mb-2">
                        "The quality surprised me. These weren't 'tire kickers.' Most had real projects and realistic budgets. One lead alone paid for the rest of the batch."
                      </p>
                      <p className="text-white font-medium text-sm">— Kevin D.</p>
                    </CardContent>
                  </Card>

                  <Card className="bg-[#141414] border-[#222]">
                    <CardContent className="pt-5 pb-5">
                      <div className="flex gap-1 mb-2">
                        {[...Array(5)].map((_, i) => (
                          <Star key={i} className="w-4 h-4 fill-[#1ED760] text-[#1ED760]" />
                        ))}
                      </div>
                      <p className="text-[#9CA3AF] text-sm mb-2">
                        "What stood out was speed. Leads hit my phone instantly and I could call within minutes. That alone increased our close rate compared to anything else we've tried."
                      </p>
                      <p className="text-white font-medium text-sm">— Marco L.</p>
                    </CardContent>
                  </Card>

                  <Card className="bg-[#141414] border-[#222]">
                    <CardContent className="pt-5 pb-5">
                      <div className="flex gap-1 mb-2">
                        {[...Array(5)].map((_, i) => (
                          <Star key={i} className="w-4 h-4 fill-[#1ED760] text-[#1ED760]" />
                        ))}
                      </div>
                      <p className="text-[#9CA3AF] text-sm mb-2">
                        "We've worked with agencies, freelancers, and marketplaces. This is the first setup where we felt like the leads were actually filtered for intent, not just clicks."
                      </p>
                      <p className="text-white font-medium text-sm">— Steven P.</p>
                    </CardContent>
                  </Card>

                  <Card className="bg-[#141414] border-[#222]">
                    <CardContent className="pt-5 pb-5">
                      <div className="flex gap-1 mb-2">
                        {[...Array(5)].map((_, i) => (
                          <Star key={i} className="w-4 h-4 fill-[#1ED760] text-[#1ED760]" />
                        ))}
                      </div>
                      <p className="text-[#9CA3AF] text-sm mb-2">
                        "These leads are clean. Verified numbers, clear service requests, and people who expected a call. That makes a huge difference when you're running a busy operation."
                      </p>
                      <p className="text-white font-medium text-sm">— Daniel M.</p>
                    </CardContent>
                  </Card>

                  <Card className="bg-[#141414] border-[#222]">
                    <CardContent className="pt-5 pb-5">
                      <div className="flex gap-1 mb-2">
                        {[...Array(5)].map((_, i) => (
                          <Star key={i} className="w-4 h-4 fill-[#1ED760] text-[#1ED760]" />
                        ))}
                      </div>
                      <p className="text-[#9CA3AF] text-sm mb-2">
                        "We booked jobs within the first week. Not all were massive, but the intent was there. This feels built for real operators, not volume for volume's sake."
                      </p>
                      <p className="text-white font-medium text-sm">— Ryan T.</p>
                    </CardContent>
                  </Card>

                  <Card className="bg-[#141414] border-[#222] mb-4">
                    <CardContent className="pt-5 pb-5">
                      <div className="flex gap-1 mb-2">
                        {[...Array(5)].map((_, i) => (
                          <Star key={i} className="w-4 h-4 fill-[#1ED760] text-[#1ED760]" />
                        ))}
                      </div>
                      <p className="text-[#9CA3AF] text-sm mb-2">
                        "Not every lead was perfect, but the overall quality was better than anything we were running on our own. We're continuing with it."
                      </p>
                      <p className="text-white font-medium text-sm">— Mike S.</p>
                    </CardContent>
                  </Card>
                </div>
              ))}
            </div>
            <div className="absolute top-0 left-0 right-0 h-16 bg-gradient-to-b from-[#0B0B0B] to-transparent pointer-events-none" />
            <div className="absolute bottom-0 left-0 right-0 h-16 bg-gradient-to-t from-[#0B0B0B] to-transparent pointer-events-none" />
          </div>

          <div className="flex justify-center gap-12 mt-12">
            <div className="text-center">
              <p className="text-3xl font-bold text-white">100+</p>
              <p className="text-[#9CA3AF] text-sm">Customers Served</p>
            </div>
            <div className="text-center">
              <p className="text-3xl font-bold text-white">5,000+</p>
              <p className="text-[#9CA3AF] text-sm">Leads Delivered</p>
            </div>
          </div>
        </div>
      </section>
      <section className="bg-[#141414] py-12 px-4 text-center">
        <div className="max-w-md mx-auto">
          <h2 className="text-2xl font-bold text-white mb-4">Ready to grow?</h2>
          <p className="text-[#9CA3AF] mb-6">Start with just one lead. No commitment.</p>
          <Button
            className="w-full h-14 bg-[#1ED760] hover:bg-[#1DB954] text-black font-semibold text-lg"
            onClick={() => setStep("qualify")}
            data-testid="button-cta-final"
          >
            SEE IF YOU QUALIFY
            <ChevronRight className="w-5 h-5 ml-2" />
          </Button>
        </div>
      </section>
      <footer className="bg-[#0B0B0B] py-8 px-4 text-center border-t border-[#1a1a1a]">
        <p className="text-[#666] text-sm">Copyright 2025 Ghost Leads. All Rights Reserved.</p>
      </footer>
      <div className="fixed bottom-0 left-0 right-0 p-4 bg-gradient-to-t from-[#0B0B0B] to-transparent md:hidden">
        <Button 
          className="w-full h-14 bg-[#1ED760] hover:bg-[#1DB954] text-black font-bold text-lg"
          onClick={() => setStep("qualify")}
          data-testid="button-cta-mobile"
        >
          SEE IF YOU QUALIFY
        </Button>
      </div>
    </div>
  );
}