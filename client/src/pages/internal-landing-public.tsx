import { useState, useEffect, useMemo, useRef } from "react";
import { useParams } from "wouter";
import { useQuery, useMutation } from "@tanstack/react-query";
import { getPublicInternalLandingPage, getDefaultPublicInternalLandingPage, submitInternalLandingForm } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Loader2, CheckCircle2, XCircle, Star, Settings, Zap, Smile, Phone, Mail, User, MessageSquare } from "lucide-react";
import confetti from "canvas-confetti";
import ghostLogo from "@assets/logo.png";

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

function Marquee({ text, className = "" }: { text: string; className?: string }) {
  return (
    <div className={`overflow-hidden whitespace-nowrap ${className}`}>
      <div className="inline-flex animate-marquee">
        {[...Array(10)].map((_, i) => (
          <span key={i} className="mx-8">{text}</span>
        ))}
      </div>
    </div>
  );
}

function CountdownTimer() {
  const [timeLeft, setTimeLeft] = useState({ days: 6, hours: 0, minutes: 0 });

  useEffect(() => {
    const STORAGE_KEY = "ghost_leads_countdown_start";
    let startTime = localStorage.getItem(STORAGE_KEY);
    
    if (!startTime) {
      startTime = Date.now().toString();
      localStorage.setItem(STORAGE_KEY, startTime);
    }

    const calculateTimeLeft = () => {
      const start = parseInt(startTime!, 10);
      const endTime = start + (6 * 24 * 60 * 60 * 1000);
      const now = Date.now();
      const diff = endTime - now;

      if (diff <= 0) {
        return { days: 0, hours: 0, minutes: 0 };
      }

      return {
        days: Math.floor(diff / (1000 * 60 * 60 * 24)),
        hours: Math.floor((diff % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60)),
        minutes: Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60)),
      };
    };

    setTimeLeft(calculateTimeLeft());
    const interval = setInterval(() => setTimeLeft(calculateTimeLeft()), 60000);
    return () => clearInterval(interval);
  }, []);

  const targetDate = new Date();
  targetDate.setDate(targetDate.getDate() + timeLeft.days);
  const dayName = targetDate.toLocaleDateString("en-US", { weekday: "short" }).toUpperCase();
  const monthDay = targetDate.toLocaleDateString("en-US", { month: "short", day: "numeric" }).toUpperCase();

  return (
    <div className="text-center">
      <p className="text-2xl md:text-4xl font-black tracking-wide text-amber-500" style={{ fontFamily: "'Bebas Neue', sans-serif" }}>
        {dayName} | {monthDay}
      </p>
    </div>
  );
}

export default function InternalLandingPublic() {
  const params = useParams<{ slug?: string }>();
  const formRef = useRef<HTMLDivElement>(null);
  const [formData, setFormData] = useState({
    name: "",
    email: "",
    phone: "",
    message: "",
    consent: false,
  });
  const [submitted, setSubmitted] = useState(false);

  const { data: pageData, isLoading, error } = useQuery({
    queryKey: ["internalLandingPublic", params.slug],
    queryFn: () => params.slug ? getPublicInternalLandingPage(params.slug) : getDefaultPublicInternalLandingPage(),
  });

  const copy = useMemo<CopyConfig>(() => {
    const defaults = {
      page1Headline: "See If You Qualify",
      page2Headline: "You Qualify! We'd love to help you get leads!",
      disqualifyMessage: "Not a fit just yet — but keep us in mind as you grow!",
      successMessage: "Submitted! Our team will be in touch with you via text shortly!",
      mainHeadline: "LOCK IN $95 Leads BEFORE",
      mainSubheadline: "",
      ctaText: "EXPIRES SOON | SEE IF YOU QUALIFY",
      leadPrice: "$75",
      originalPrice: "$100",
    };
    if (!pageData?.copyJson) return defaults;
    try {
      return { ...defaults, ...JSON.parse(pageData.copyJson) };
    } catch {
      return defaults;
    }
  }, [pageData?.copyJson]);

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
      revenueRange: "qualified",
      nicheText: formData.message,
      qualified: true,
      name: formData.name,
      phone: formData.phone,
    }),
    onSuccess: () => {
      setSubmitted(true);
      confetti({ particleCount: 100, spread: 70, origin: { y: 0.6 } });
      if (pageData?.metaPixelId && typeof window !== "undefined" && (window as any).fbq) {
        (window as any).fbq("track", "Lead");
      }
    },
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.name || !formData.phone || !formData.consent) return;
    submitMutation.mutate();
  };

  const scrollToForm = () => {
    formRef.current?.scrollIntoView({ behavior: "smooth" });
  };

  if (isLoading) {
    return (
      <div className="min-h-screen bg-amber-100 flex items-center justify-center">
        <Loader2 className="w-8 h-8 animate-spin text-black" />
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

  if (submitted) {
    return (
      <div className="min-h-screen bg-black text-white flex items-center justify-center p-4">
        <Card className="w-full max-w-md bg-neutral-900 border-neutral-800">
          <CardContent className="pt-8 pb-8 text-center">
            <CheckCircle2 className="w-16 h-16 text-green-500 mx-auto mb-4" />
            <h2 className="text-2xl font-bold mb-4">Thanks for contacting us!</h2>
            <p className="text-neutral-400">We'll get back to you as soon as possible.</p>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-amber-100">
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Bebas+Neue&display=swap');
        @keyframes marquee {
          0% { transform: translateX(0); }
          100% { transform: translateX(-50%); }
        }
        .animate-marquee {
          animation: marquee 20s linear infinite;
        }
      `}</style>

      <header className="bg-white py-3 px-4 flex items-center justify-between border-b border-neutral-200">
        <button className="p-2">
          <div className="w-6 h-0.5 bg-black mb-1.5"></div>
          <div className="w-6 h-0.5 bg-black mb-1.5"></div>
          <div className="w-6 h-0.5 bg-black"></div>
        </button>
        <img src={ghostLogo} alt="Ghost Media" className="h-10 object-contain" />
        <button className="p-2">
          <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 3h2l.4 2M7 13h10l4-8H5.4M7 13L5.4 5M7 13l-2.293 2.293c-.63.63-.184 1.707.707 1.707H17m0 0a2 2 0 100 4 2 2 0 000-4zm-8 2a2 2 0 100 4 2 2 0 000-4z" />
          </svg>
        </button>
      </header>

      <section className="bg-amber-100 py-8 px-4 text-center">
        <div className="flex justify-center mb-2">
          {[...Array(5)].map((_, i) => (
            <Star key={i} className="w-5 h-5 fill-black text-black" />
          ))}
        </div>
        <h1 className="text-2xl md:text-4xl font-black tracking-wide text-red-500 mb-2" style={{ fontFamily: "'Bebas Neue', sans-serif" }}>
          {copy.mainHeadline}
        </h1>
        <CountdownTimer />
      </section>

      <section className="bg-amber-100 px-4 pb-6">
        <div className="max-w-md mx-auto">
          <div className="bg-neutral-900 rounded-xl overflow-hidden shadow-2xl">
            {(pageData.heroVideoUrl || pageData.heroVideoFilePath) ? (
              <video
                className="w-full aspect-video object-cover"
                poster={pageData.heroPosterUrl || undefined}
                controls
                playsInline
                autoPlay
                muted
                loop
              >
                <source src={pageData.heroVideoUrl || pageData.heroVideoFilePath || ""} type="video/mp4" />
              </video>
            ) : (
              <div className="w-full aspect-video bg-gradient-to-br from-neutral-800 to-neutral-900 flex items-center justify-center">
                <img src={ghostLogo} alt="Ghost Media" className="h-16 opacity-50" />
              </div>
            )}
          </div>
        </div>
      </section>

      <section className="bg-black py-3 overflow-hidden">
        <p className="text-white text-center text-sm font-medium tracking-wide">
          *LIMITED TIME: ORDER 1 LEAD TO START
        </p>
      </section>

      <section className="bg-amber-400 py-2 overflow-hidden">
        <Marquee 
          text="👇 EXPIRES SOON | SEE IF YOU QUALIFY 👇" 
          className="text-black font-bold text-sm"
        />
      </section>

      <section ref={formRef} className="bg-neutral-100 py-8 px-4">
        <form onSubmit={handleSubmit} className="max-w-md mx-auto space-y-4">
          <div>
            <Label className="text-neutral-600 text-sm mb-1 block">Name</Label>
            <div className="relative">
              <Input 
                className="h-12 bg-white border-neutral-300 pl-4"
                placeholder="Name"
                value={formData.name}
                onChange={(e) => setFormData(prev => ({ ...prev, name: e.target.value }))}
                required
                data-testid="input-name"
              />
            </div>
          </div>

          <div>
            <Label className="text-neutral-600 text-sm mb-1 block">Email (Optional)</Label>
            <div className="relative">
              <Input 
                type="email"
                className="h-12 bg-white border-neutral-300 pl-4"
                placeholder="Email"
                value={formData.email}
                onChange={(e) => setFormData(prev => ({ ...prev, email: e.target.value }))}
                data-testid="input-email"
              />
            </div>
          </div>

          <div>
            <Label className="text-neutral-600 text-sm mb-1 block">Phone (Required)</Label>
            <div className="relative">
              <Input 
                type="tel"
                className="h-12 bg-white border-neutral-300 pl-4"
                placeholder="Phone"
                value={formData.phone}
                onChange={(e) => setFormData(prev => ({ ...prev, phone: e.target.value }))}
                required
                data-testid="input-phone"
              />
            </div>
          </div>

          <div>
            <Label className="text-neutral-600 text-sm mb-1 block">Message</Label>
            <Textarea 
              className="min-h-[100px] bg-white border-neutral-300"
              placeholder="Message"
              value={formData.message}
              onChange={(e) => setFormData(prev => ({ ...prev, message: e.target.value }))}
              data-testid="input-message"
            />
          </div>

          <div className="flex items-start gap-2">
            <Checkbox 
              id="consent"
              checked={formData.consent}
              onCheckedChange={(checked) => setFormData(prev => ({ ...prev, consent: checked === true }))}
              className="mt-1"
              data-testid="checkbox-consent"
            />
            <Label htmlFor="consent" className="text-xs text-neutral-500 leading-relaxed">
              By checking this box, I agree and consent to receive text messages from Ghost Media LLC related to my service request and lead notifications. Message frequency varies. Message and data rates may apply. Reply STOP to opt out, HELP for help.
            </Label>
          </div>

          <Button 
            type="submit"
            className="w-full h-12 bg-black hover:bg-neutral-800 text-white font-semibold"
            disabled={!formData.name || !formData.phone || !formData.consent || submitMutation.isPending}
            data-testid="button-submit"
          >
            {submitMutation.isPending ? <Loader2 className="w-5 h-5 animate-spin" /> : "Submit"}
          </Button>

          <p className="text-center text-xs text-neutral-500">
            Link <a href="#" className="underline">Terms & Conditions</a> | <a href="#" className="underline">Privacy Policy</a>
          </p>
        </form>
      </section>

      <section className="bg-sky-400 py-2 overflow-hidden">
        <Marquee 
          text="📥 GET LEADS TO YOUR PHONE 📥" 
          className="text-white font-bold text-sm"
        />
      </section>

      <section className="bg-white py-8 px-4">
        <div className="max-w-md mx-auto">
          <div className="bg-neutral-100 rounded-2xl p-4 shadow-lg">
            <div className="text-center text-neutral-400 text-sm mb-2">Tue 12:46 PM</div>
            <div className="text-center text-neutral-600 mb-4">
              Tuti Maldonado De Torpy replied to an ad. <span className="text-blue-500">View ad</span>
            </div>
            
            <div className="space-y-3">
              <div className="flex justify-end">
                <div className="bg-blue-500 text-white rounded-2xl rounded-br-sm px-4 py-3 max-w-[80%]">
                  <p className="text-sm">Hi Tuti! 👋 Please let us know a bit about your project & one of our representatives will message you back ASAP. If you prefer to talk over the phone call us 📞</p>
                </div>
              </div>
              
              <div className="flex justify-start">
                <div className="bg-neutral-200 rounded-2xl rounded-bl-sm px-4 py-3 max-w-[80%]">
                  <p className="text-sm text-black">Hey. I'm looking for a quote for landscaping. I already have the design. Front landscape only</p>
                </div>
              </div>
              
              <div className="flex justify-start items-end gap-2">
                <div className="w-8 h-8 rounded-full bg-neutral-300 flex items-center justify-center overflow-hidden">
                  <User className="w-5 h-5 text-neutral-500" />
                </div>
                <div className="bg-neutral-200 rounded-2xl rounded-bl-sm px-4 py-3 max-w-[70%]">
                  <p className="text-sm text-black">So, install and plants.</p>
                </div>
              </div>
            </div>
            
            <div className="flex justify-center gap-1 mt-4">
              {[...Array(5)].map((_, i) => (
                <div key={i} className={`w-2 h-2 rounded-full ${i === 0 ? 'bg-black' : 'bg-neutral-300'}`} />
              ))}
            </div>
          </div>
          
          <p className="text-center mt-6 text-sm">
            BUY <span className="font-black">AS MANY</span> LEADS PER DAY AS YOU'D LIKE
          </p>
        </div>
      </section>

      <section className="bg-black py-12 px-4">
        <div className="max-w-md mx-auto text-center">
          <h2 className="text-4xl md:text-5xl font-black text-white mb-2" style={{ fontFamily: "'Bebas Neue', sans-serif" }}>
            LIMITED TIME
          </h2>
          <h3 className="text-4xl md:text-5xl font-black text-amber-400 mb-8" style={{ fontFamily: "'Bebas Neue', sans-serif" }}>
            OFFER
          </h3>
          
          <div className="relative bg-gradient-to-b from-neutral-800 to-neutral-900 rounded-2xl p-8 border border-neutral-700">
            <div className="absolute inset-0 opacity-10">
              <img src={ghostLogo} alt="" className="w-full h-full object-contain" />
            </div>
            
            <div className="relative z-10">
              <div className="relative inline-block mb-4">
                <span className="text-6xl font-bold text-neutral-500">{copy.originalPrice}</span>
                <div className="absolute top-1/2 left-0 right-0 h-1 bg-red-500 -rotate-12 transform -translate-y-1/2" />
              </div>
              
              <p className="text-neutral-400 text-lg mb-4">PER LEAD</p>
              <p className="text-neutral-300 mb-6">Charged for Inbound qualified lead</p>
              
              <div className="relative">
                <div className="absolute right-0 -top-4 flex items-end">
                  <span className="text-5xl font-black text-green-400 bg-green-900/30 px-3 py-1 rounded transform rotate-3">
                    {copy.leadPrice}
                  </span>
                  <svg className="w-8 h-8 text-green-400 ml-1" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M19 14l-7 7m0 0l-7-7m7 7V3" />
                  </svg>
                </div>
              </div>
              
              <div className="text-left mt-16 space-y-3">
                <div className="flex items-center gap-3">
                  <span className="text-red-400 text-xl">✕</span>
                  <span className="text-white font-semibold">No Retainers</span>
                </div>
                <div className="flex items-center gap-3">
                  <span className="text-red-400 text-xl">✕</span>
                  <span className="text-white font-semibold">No Ad Spend</span>
                  <span className="text-neutral-500 text-xs">GHOST MEDIA Covers Ad Spend Budget</span>
                </div>
                <div className="flex items-center gap-3">
                  <span className="text-blue-400 text-xl">🌐</span>
                  <span className="text-white font-semibold">We Create</span>
                  <span className="text-neutral-500 text-xs">AI Generated Content</span>
                </div>
                <div className="flex items-center gap-3">
                  <span className="text-blue-400 text-xl">🌐</span>
                  <span className="text-white font-semibold">Launch Creatives</span>
                </div>
                <div className="flex items-center gap-3">
                  <span className="text-blue-400 text-xl">🌐</span>
                  <span className="text-white font-semibold">Optimize Campaigns</span>
                </div>
              </div>
              
              <div className="mt-8 pt-6 border-t border-neutral-700">
                <p className="text-white">You only pay for leads in your inbox.</p>
                <p className="text-neutral-500 text-sm mt-1">Other lead types available at market price</p>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="bg-white py-12 px-4">
        <div className="max-w-md mx-auto space-y-10">
          <div className="text-center">
            <div className="w-16 h-16 mx-auto mb-4 bg-neutral-100 rounded-full flex items-center justify-center">
              <Settings className="w-8 h-8 text-neutral-600" />
            </div>
            <h3 className="font-bold mb-2">STEP 1: Order Your First Lead 📦</h3>
            <p className="text-neutral-600 text-sm">This order covers everything we need to launch your campaigns — no hidden costs, no fluff.</p>
          </div>
          
          <div className="text-center">
            <div className="w-16 h-16 mx-auto mb-4 bg-neutral-100 rounded-full flex items-center justify-center">
              <Zap className="w-8 h-8 text-neutral-600" />
            </div>
            <h3 className="font-bold mb-2">STEP 2: We Build & Launch Everything 🎯</h3>
            <p className="text-neutral-600 text-sm">We launch controlled tests to analyze performance data, identifying what works best. Using a positive feedback loop, we refine and relaunch ads, guaranteeing a consistent stream of winning creatives that deliver results.</p>
          </div>
          
          <div className="text-center">
            <div className="w-16 h-16 mx-auto mb-4 bg-neutral-100 rounded-full flex items-center justify-center">
              <Smile className="w-8 h-8 text-neutral-600" />
            </div>
            <h3 className="font-bold mb-2">STEP 3: Get Leads 📥</h3>
            <p className="text-neutral-600 text-sm">Whenever someone opts in for a quote for your services through Facebook or Instagram, that's when you pay. If no leads reaches out, you don't pay. Simple as that.</p>
          </div>
        </div>
      </section>

      <section className="bg-white py-12 px-4 border-t border-neutral-200">
        <div className="max-w-md mx-auto">
          <h2 className="text-3xl font-bold text-center mb-8">Real Reviews from Real People</h2>
          
          <div className="flex justify-center gap-8 mb-8">
            <div className="text-center">
              <p className="text-4xl font-bold">5,000+</p>
              <p className="text-sm text-neutral-500 uppercase tracking-wide">Content Pieces Created</p>
            </div>
            <div className="border-l border-neutral-200" />
            <div className="text-center">
              <p className="text-4xl font-bold">100+</p>
              <p className="text-sm text-neutral-500 uppercase tracking-wide">Customers Served</p>
            </div>
          </div>
          
          <div className="space-y-6">
            <Card className="border-neutral-200">
              <CardContent className="pt-6">
                <div className="flex mb-2">
                  {[...Array(5)].map((_, i) => (
                    <Star key={i} className="w-4 h-4 fill-amber-400 text-amber-400" />
                  ))}
                </div>
                <p className="text-sm text-neutral-600 mb-4">
                  "The leads were amazing quality. I only had 2 of the 7 that I didn't meet with. I have 1 that should close tomorrow, and the other 4 are all in the pipeline and very hot. One of the leads is a potential 6-figure project."
                </p>
                <p className="font-semibold">Jarred S.</p>
              </CardContent>
            </Card>
            
            <Card className="border-neutral-200">
              <CardContent className="pt-6">
                <div className="flex mb-2">
                  {[...Array(5)].map((_, i) => (
                    <Star key={i} className="w-4 h-4 fill-amber-400 text-amber-400" />
                  ))}
                </div>
                <p className="text-sm text-neutral-600 mb-4">
                  "Ghost Media has completely transformed the way we approach marketing. Their team is incredibly knowledgeable about social marketing and paid media."
                </p>
                <p className="font-semibold">Jessica R.</p>
              </CardContent>
            </Card>
            
            <Card className="border-neutral-200">
              <CardContent className="pt-6">
                <div className="flex mb-2">
                  {[...Array(5)].map((_, i) => (
                    <Star key={i} className="w-4 h-4 fill-amber-400 text-amber-400" />
                  ))}
                </div>
                <p className="text-sm text-neutral-600 mb-4">
                  "Partnering with Ghost Media was the best decision we made this year. Their expertise in UGC is unmatched. They know exactly how to leverage metrics to drive results."
                </p>
                <p className="font-semibold">Brian M.</p>
              </CardContent>
            </Card>
          </div>
        </div>
      </section>

      <footer className="bg-black py-8 px-4 text-center">
        <p className="text-neutral-500 text-sm">Copyright © 2025 Ghost Media. All Rights Reserved.</p>
      </footer>

      <div className="fixed bottom-0 left-0 right-0 p-4 bg-gradient-to-t from-black to-transparent md:hidden">
        <Button 
          className="w-full h-14 bg-amber-400 hover:bg-amber-500 text-black font-bold text-lg"
          onClick={scrollToForm}
          data-testid="button-cta-mobile"
        >
          GET STARTED NOW
        </Button>
      </div>
    </div>
  );
}