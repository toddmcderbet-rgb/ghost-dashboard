import { useState, useRef, useEffect } from "react";
import { useLocation } from "wouter";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { CheckCircle2, ArrowRight, ArrowLeft, Rocket, X } from "lucide-react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { createClientSubmission, getAppSetting } from "@/lib/api";
import SignatureCanvas from "react-signature-canvas";

type FormStep = 1 | 2 | 3;

export default function ClientOnboarding() {
  const [, setLocation] = useLocation();
  const [step, setStep] = useState<FormStep>(1);
  const [isSubmitted, setIsSubmitted] = useState(false);
  const signaturePadRef = useRef<SignatureCanvas>(null);
  const [signatureErrors, setSignatureErrors] = useState<{ name?: string; date?: string; signature?: string }>({});
  
  const { data: redirectUrl } = useQuery({
    queryKey: ["appSetting", "onboarding_redirect_url"],
    queryFn: () => getAppSetting("onboarding_redirect_url"),
  });
  
  // Form state
  const [formData, setFormData] = useState({
    name: "",
    companyWebsite: "",
    phone: "",
    email: "",
    centralAddress: "",
    radius: "",
    services: "",
    additionalNotes: "",
    signatureText: "",
    signatureDate: new Date().toISOString().split("T")[0],
    signatureImage: "",
    smsConsent: false,
  });

  const submitMutation = useMutation({
    mutationFn: createClientSubmission,
    onSuccess: () => {
      console.log("[Onboarding] Submission successful");
      setIsSubmitted(true);
    },
    onError: (error: any) => {
      console.error("[Onboarding] Submission failed:", error);
      alert("Submission failed: " + (error?.message || "Unknown error"));
    },
  });

  const updateField = (field: string, value: string | boolean) => {
    setFormData(prev => ({ ...prev, [field]: value }));
  };

  const handleNext = () => {
    if (step < 3) setStep((step + 1) as FormStep);
  };

  const handleBack = () => {
    if (step > 1) setStep((step - 1) as FormStep);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    console.log("[Onboarding] Step 3 click handler fired");
    console.log("[Onboarding] Sending submission request with data:", { 
      name: formData.name, 
      phone: formData.phone, 
      email: formData.email 
    });
    submitMutation.mutate({
      name: formData.name,
      companyWebsite: formData.companyWebsite || undefined,
      phone: formData.phone,
      email: formData.email,
      centralAddress: formData.centralAddress,
      radius: parseInt(formData.radius) || 30,
      services: formData.services,
      additionalNotes: formData.additionalNotes || undefined,
      signatureText: formData.signatureText,
      signatureDate: formData.signatureDate,
      signatureImage: formData.signatureImage,
      smsConsent: formData.smsConsent,
    });
  };

  const validateStep2 = () => {
    const errors: { name?: string; date?: string; signature?: string } = {};
    if (!formData.signatureText.trim()) {
      errors.name = "Please enter your full name";
    }
    if (!formData.signatureDate) {
      errors.date = "Please select a date";
    }
    if (!formData.signatureImage || signaturePadRef.current?.isEmpty()) {
      errors.signature = "Please draw your signature";
    }
    setSignatureErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handleStep2Next = () => {
    if (signaturePadRef.current && !signaturePadRef.current.isEmpty()) {
      const signatureData = signaturePadRef.current.toDataURL("image/png");
      setFormData(prev => ({ ...prev, signatureImage: signatureData }));
    }
    setTimeout(() => {
      if (validateStep2()) {
        handleNext();
      }
    }, 50);
  };

  const clearSignature = () => {
    signaturePadRef.current?.clear();
    setFormData(prev => ({ ...prev, signatureImage: "" }));
    setSignatureErrors(prev => ({ ...prev, signature: undefined }));
  };

  useEffect(() => {
    if (isSubmitted && redirectUrl && typeof redirectUrl === "string" && redirectUrl.trim()) {
      const timer = setTimeout(() => {
        window.location.href = redirectUrl;
      }, 1000);
      return () => clearTimeout(timer);
    }
  }, [isSubmitted, redirectUrl]);

  const isStep1Valid = formData.name && formData.phone && formData.email && formData.centralAddress && formData.radius;
  const isStep2Valid = formData.signatureText.trim().length > 0 && formData.signatureDate && formData.signatureImage;

  if (isSubmitted) {
    const hasRedirect = redirectUrl && typeof redirectUrl === "string" && redirectUrl.trim();
    return (
      <div className="min-h-screen bg-background flex flex-col items-center justify-center p-4">
        <div className="max-w-md w-full text-center space-y-4 animate-in fade-in zoom-in duration-500">
          <div className="w-16 h-16 bg-green-500/10 rounded-full flex items-center justify-center mx-auto mb-6">
            <CheckCircle2 className="w-8 h-8 text-green-500" />
          </div>
          <h1 className="text-3xl font-bold">Contract Successfully Submitted</h1>
          {hasRedirect ? (
            <p className="text-muted-foreground">
              Redirecting you to complete payment...
            </p>
          ) : (
            <p className="text-muted-foreground">
              Thank you for signing up with Ghost Leads. We'll review your application and get in touch within 24-48 hours.
            </p>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-neutral-950 text-white py-8 px-4">
      <div className="max-w-2xl mx-auto">
        {/* Header */}
        <div className="text-center mb-8">
          <div className="flex items-center justify-center gap-2 mb-4">
            <span className="text-2xl font-bold tracking-tight">GHOST LEADS</span>
          </div>
          <p className="text-muted-foreground">Client Onboarding Form</p>
        </div>

        {/* Progress Indicator */}
        <div className="flex items-center justify-center gap-2 mb-8">
          {[1, 2, 3].map((s) => (
            <div 
              key={s} 
              className={`w-10 h-10 rounded-full flex items-center justify-center text-sm font-bold border-2 transition-colors ${
                s === step 
                  ? "bg-primary border-primary text-primary-foreground" 
                  : s < step 
                    ? "bg-green-600 border-green-600 text-white" 
                    : "border-muted-foreground/30 text-muted-foreground"
              }`}
            >
              {s < step ? "✓" : s}
            </div>
          ))}
        </div>

        <Card className="bg-neutral-900 border-neutral-800">
          <CardHeader>
            <CardTitle className="text-xl">
              {step === 1 && "Step 1: Business Details"}
              {step === 2 && "Step 2: Sign & Activate"}
              {step === 3 && "Step 3: Pay"}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSubmit}>
              {/* Step 1: Business Details */}
              {step === 1 && (
                <div className="space-y-6">
                  <div className="space-y-2">
                    <Label htmlFor="name">First & Last Name *</Label>
                    <Input 
                      id="name" 
                      placeholder="First Name & Last Name" 
                      value={formData.name}
                      onChange={(e) => updateField("name", e.target.value)}
                      required 
                      className="bg-neutral-800 border-neutral-700"
                      data-testid="input-name"
                    />
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="website">Company Website</Label>
                    <Input 
                      id="website" 
                      placeholder="Your Company Web URL goes here" 
                      value={formData.companyWebsite}
                      onChange={(e) => updateField("companyWebsite", e.target.value)}
                      className="bg-neutral-800 border-neutral-700"
                      data-testid="input-website"
                    />
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="phone">Phone *</Label>
                    <Input 
                      id="phone" 
                      type="tel" 
                      placeholder="(555) 123-4567" 
                      value={formData.phone}
                      onChange={(e) => updateField("phone", e.target.value)}
                      required 
                      className="bg-neutral-800 border-neutral-700"
                      data-testid="input-phone"
                    />
                    <p className="text-xs text-muted-foreground">We'll send you instant alerts when a lead reaches out</p>
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="email">Email *</Label>
                    <Input 
                      id="email" 
                      type="email" 
                      placeholder="Email" 
                      value={formData.email}
                      onChange={(e) => updateField("email", e.target.value)}
                      required 
                      className="bg-neutral-800 border-neutral-700"
                      data-testid="input-email"
                    />
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label htmlFor="address">Central Address (For Location Targeting) *</Label>
                      <Input 
                        id="address" 
                        placeholder="Ex. 110 N. State St, Florida" 
                        value={formData.centralAddress}
                        onChange={(e) => updateField("centralAddress", e.target.value)}
                        required 
                        className="bg-neutral-800 border-neutral-700"
                        data-testid="input-address"
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="radius">Radius Of Targeting (In Miles | 40 Minimum) *</Label>
                      <Input 
                        id="radius" 
                        type="number" 
                        min="40"
                        placeholder="Ex. 50" 
                        value={formData.radius}
                        onChange={(e) => updateField("radius", e.target.value)}
                        required 
                        className="bg-neutral-800 border-neutral-700"
                        data-testid="input-radius"
                      />
                    </div>
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="services">Please list ALL of your service offerings separated by a comma.</Label>
                    <Textarea 
                      id="services" 
                      placeholder="Roofing, Siding, Gutters, etc." 
                      value={formData.services}
                      onChange={(e) => updateField("services", e.target.value)}
                      className="bg-neutral-800 border-neutral-700 min-h-[100px]"
                      data-testid="input-services"
                    />
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="notes">Anything else we should know?</Label>
                    <Textarea 
                      id="notes" 
                      placeholder="Additional information..." 
                      value={formData.additionalNotes}
                      onChange={(e) => updateField("additionalNotes", e.target.value)}
                      className="bg-neutral-800 border-neutral-700 min-h-[100px]"
                      data-testid="input-notes"
                    />
                  </div>

                  <Button 
                    type="button" 
                    onClick={handleNext} 
                    disabled={!isStep1Valid}
                    className="w-full h-12"
                    data-testid="button-next-step1"
                  >
                    Continue <ArrowRight className="ml-2 w-4 h-4" />
                  </Button>
                </div>
              )}

              {/* Step 2: Sign & Activate */}
              {step === 2 && (
                <div className="space-y-6">
                  {/* Agreement Terms Card */}
                  <div className="bg-neutral-950 rounded-lg p-6 border border-neutral-800">
                    <div className="flex justify-between items-center mb-6">
                      <div className="flex items-center gap-2">
                        <span className="text-lg font-bold">GHOST LEADS</span>
                      </div>
                      <span className="text-muted-foreground">2026</span>
                    </div>
                    
                    <h2 className="text-2xl font-bold mb-6">AGREEMENT TERMS<br/>FOR PAY-PER-LEAD</h2>
                    
                    <div className="grid md:grid-cols-2 gap-6 text-sm">
                      <div>
                        <h3 className="font-bold text-primary mb-2">OVERVIEW</h3>
                        <p className="text-muted-foreground text-xs">
                          The following terms and conditions outline the agreement between the Client and Ghost Leads regarding performance-based lead generation services. By signing below, both parties acknowledge their understanding and acceptance of these terms. This agreement establishes transparency, clear expectations, and protects the interests of both parties.
                        </p>
                      </div>
                      <div>
                        <h3 className="font-bold text-primary mb-2">+ PAYMENT POLICY</h3>
                        <p className="text-muted-foreground text-xs">
                          Ghost Leads operates on a pay-per-lead pricing model. Lead pricing varies by market, channel, competition, and performance, and typically ranges between <strong>$75–$150 per qualified lead</strong>. Lead pricing may vary at Ghost Leads' discretion based on market conditions, performance, and campaign requirements. To commence services, the Client submits an initial <strong>$150 onboarding payment</strong>. This payment is not a setup fee and is applied in full as lead credit toward the Client's first delivered leads. <strong>If no leads are delivered, this onboarding payment is fully refundable.</strong>
                        </p>
                      </div>
                      <div>
                        <h3 className="font-bold text-primary mb-2">+ LEAD BILLING STRUCTURE</h3>
                        <p className="text-muted-foreground text-xs">
                          Clients are billed per qualified lead delivered. A qualified lead includes, at minimum: a name, phone number, and a prospect actively requesting services relevant to the Client. Leads are <strong>delivered instantly, exclusively assigned to the Client, and are never shared or resold</strong>. Charges are processed automatically through Stripe. Ghost Leads does not guarantee conversion, appointment booking, or project completion. A lead is considered valid upon delivery if it meets the qualification criteria, regardless of the Client's ability to contact, close, or convert the prospect. <strong>All charges for delivered leads that meet the qualification criteria are final.</strong> Refund requests for delivered leads that meet qualification criteria will not be honored. There are <strong>no monthly retainers, long-term contracts, or minimum commitments</strong>.
                        </p>
                      </div>
                      <div>
                        <h3 className="font-bold text-primary mb-2">+ RIGHTS & OWNERSHIP</h3>
                        <p className="text-muted-foreground text-xs">
                          Ghost Leads retains ownership of all creative assets, advertising systems, tracking infrastructure, and internal tooling used to generate leads. Clients are granted usage rights solely for the purpose of receiving leads during active campaigns. Assets and systems may not be resold, duplicated, or redistributed without written consent.
                        </p>
                      </div>
                      <div>
                        <h3 className="font-bold text-primary mb-2">+ AD SPEND & PERFORMANCE</h3>
                        <p className="text-muted-foreground text-xs">
                          <strong>Ghost Leads covers advertising spend as part of its performance-based model.</strong> External factors such as platform policy changes, competition, seasonality, and performance fluctuations may affect lead volume, cost, and delivery consistency. Ghost Leads reserves the right to adjust pacing, pause campaigns, or revise lead pricing within the stated range as needed. Performance, volume, and delivery consistency are not guaranteed.
                        </p>
                      </div>
                      <div>
                        <h3 className="font-bold text-primary mb-2">+ RUN TIME</h3>
                        <p className="text-muted-foreground text-xs">
                          <strong>The Client may pause or request changes to campaigns at any time with reasonable notice.</strong> Ghost Leads reserves the right to pause or stop campaigns due to performance, compliance issues, or platform restrictions. Once leads are delivered, charges are final. To maintain consistent lead delivery, the Client agrees to maintain a minimum lead budget of $150 within the Ghost Leads platform. The Client authorizes Ghost Leads to automatically charge the payment method on file to replenish the lead budget as needed to ensure uninterrupted service and consistent lead flow.
                        </p>
                      </div>
                    </div>
                  </div>

                  <div className="space-y-4">
                    <p className="text-sm text-muted-foreground">
                      By signing below, I acknowledge I have reviewed and accepted the service terms above: *
                    </p>
                    
                    <div className="grid md:grid-cols-2 gap-4">
                      <div className="space-y-2">
                        <Label htmlFor="signatureName">Full Name *</Label>
                        <Input 
                          id="signatureName" 
                          placeholder="Type your full name" 
                          value={formData.signatureText}
                          onChange={(e) => {
                            updateField("signatureText", e.target.value);
                            setSignatureErrors(prev => ({ ...prev, name: undefined }));
                          }}
                          className={`bg-neutral-800 border-neutral-700 ${signatureErrors.name ? 'border-red-500' : ''}`}
                          data-testid="input-signature-name"
                        />
                        {signatureErrors.name && <p className="text-xs text-red-500">{signatureErrors.name}</p>}
                      </div>
                      <div className="space-y-2">
                        <Label htmlFor="signatureDate">Date *</Label>
                        <Input 
                          id="signatureDate" 
                          type="date"
                          value={formData.signatureDate}
                          onChange={(e) => {
                            updateField("signatureDate", e.target.value);
                            setSignatureErrors(prev => ({ ...prev, date: undefined }));
                          }}
                          className={`bg-neutral-800 border-neutral-700 ${signatureErrors.date ? 'border-red-500' : ''}`}
                          data-testid="input-signature-date"
                        />
                        {signatureErrors.date && <p className="text-xs text-red-500">{signatureErrors.date}</p>}
                      </div>
                    </div>

                    <div className="space-y-2">
                      <div className="flex items-center justify-between">
                        <Label>Signature *</Label>
                        <Button 
                          type="button" 
                          variant="ghost" 
                          size="sm" 
                          onClick={clearSignature}
                          className="text-xs h-7"
                          data-testid="button-clear-signature"
                        >
                          <X className="w-3 h-3 mr-1" /> Clear
                        </Button>
                      </div>
                      <div className={`bg-white rounded-lg border-2 ${signatureErrors.signature ? 'border-red-500' : 'border-neutral-700'}`}>
                        <SignatureCanvas
                          ref={signaturePadRef}
                          canvasProps={{
                            className: "w-full h-32 rounded-lg",
                            style: { width: "100%", height: "128px" }
                          }}
                          backgroundColor="white"
                          penColor="black"
                          onEnd={() => {
                            if (signaturePadRef.current && !signaturePadRef.current.isEmpty()) {
                              const data = signaturePadRef.current.toDataURL("image/png");
                              setFormData(prev => ({ ...prev, signatureImage: data }));
                              setSignatureErrors(prev => ({ ...prev, signature: undefined }));
                            }
                          }}
                        />
                      </div>
                      {signatureErrors.signature && <p className="text-xs text-red-500">{signatureErrors.signature}</p>}
                      <p className="text-xs text-muted-foreground">Draw your signature using your mouse or finger</p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 p-3 bg-green-500/10 border border-green-500/20 rounded-lg">
                    <CheckCircle2 className="w-4 h-4 text-green-500" />
                    <p className="text-xs text-muted-foreground">Reminder: You'll be redirected to complete payment for your order.</p>
                  </div>

                  <div className="flex gap-4">
                    <Button type="button" variant="outline" onClick={handleBack} className="flex-1 h-12" data-testid="button-back-step2">
                      <ArrowLeft className="mr-2 w-4 h-4" /> Back
                    </Button>
                    <Button 
                      type="button" 
                      onClick={handleStep2Next} 
                      className="flex-1 h-12"
                      data-testid="button-next-step2"
                    >
                      Continue <ArrowRight className="ml-2 w-4 h-4" />
                    </Button>
                  </div>
                </div>
              )}

              {/* Step 3: Pay */}
              {step === 3 && (
                <div className="space-y-6">
                  <div className="text-center">
                    <p className="text-lg mb-2">
                      You're almost there — just one final step. Click <strong>"Place Order"</strong> to complete payment for the first lead. <Rocket className="inline w-5 h-5" />
                    </p>
                  </div>

                  <div className="flex items-start gap-3 p-4 border border-neutral-700 rounded-lg">
                    <Checkbox 
                      id="smsConsent" 
                      checked={formData.smsConsent}
                      onCheckedChange={(checked) => updateField("smsConsent", checked as boolean)}
                      data-testid="checkbox-sms"
                    />
                    <Label htmlFor="smsConsent" className="text-sm cursor-pointer">
                      By checking this box, I agree to receive important updates about my campaign via text. This may include lead alerts, onboarding steps, and reminders.
                    </Label>
                  </div>

                  <Button 
                    type="submit" 
                    className="w-full h-14 text-lg bg-green-600 hover:bg-green-700 text-white"
                    disabled={submitMutation.isPending}
                    data-testid="button-place-order"
                  >
                    {submitMutation.isPending ? "Processing..." : "Place Order"}
                  </Button>

                  <div className="text-center">
                    <a href="#" className="text-sm text-primary hover:underline">Privacy Policy | Terms of Service</a>
                  </div>

                  <Button type="button" variant="ghost" onClick={handleBack} className="w-full" data-testid="button-back-step3">
                    <ArrowLeft className="mr-2 w-4 h-4" /> Back
                  </Button>
                </div>
              )}
            </form>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
