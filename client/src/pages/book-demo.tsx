import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent } from "@/components/ui/card";
import { CheckCircle2, Ghost, Zap, Shield, TrendingUp } from "lucide-react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { submitDemoRequest, getAppSetting } from "@/lib/api";

export default function BookDemo() {
  const [isSubmitted, setIsSubmitted] = useState(false);
  
  const { data: redirectUrl } = useQuery({
    queryKey: ["appSetting", "demo_redirect_url"],
    queryFn: () => getAppSetting("demo_redirect_url"),
  });
  
  const [formData, setFormData] = useState({
    fullName: "",
    businessName: "",
    phone: "",
    email: "",
    serviceType: "",
    website: "",
    notes: "",
  });

  const [errors, setErrors] = useState<Record<string, string>>({});

  const submitMutation = useMutation({
    mutationFn: submitDemoRequest,
    onSuccess: (result) => {
      if (result.ok) {
        setIsSubmitted(true);
        if (redirectUrl && typeof redirectUrl === "string" && redirectUrl.trim()) {
          setTimeout(() => {
            window.location.href = redirectUrl;
          }, 1200);
        }
      } else {
        setErrors({ submit: result.error || "Failed to submit request" });
      }
    },
    onError: (error: any) => {
      setErrors({ submit: error?.message || "Failed to submit request" });
    },
  });

  const updateField = (field: string, value: string) => {
    setFormData(prev => ({ ...prev, [field]: value }));
    if (errors[field]) {
      setErrors(prev => ({ ...prev, [field]: "" }));
    }
  };

  const validateForm = () => {
    const newErrors: Record<string, string> = {};
    if (!formData.fullName.trim()) newErrors.fullName = "Full name is required";
    if (!formData.businessName.trim()) newErrors.businessName = "Business name is required";
    if (!formData.phone.trim()) newErrors.phone = "Phone is required";
    if (!formData.email.trim()) newErrors.email = "Email is required";
    if (!formData.serviceType.trim()) newErrors.serviceType = "Service type is required";
    
    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!validateForm()) return;
    
    submitMutation.mutate({
      fullName: formData.fullName.trim(),
      businessName: formData.businessName.trim(),
      phone: formData.phone.trim(),
      email: formData.email.trim(),
      serviceType: formData.serviceType.trim(),
      website: formData.website.trim() || undefined,
      notes: formData.notes.trim() || undefined,
    });
  };

  if (isSubmitted) {
    return (
      <div className="min-h-screen bg-gradient-to-b from-neutral-950 via-neutral-900 to-neutral-950 flex items-center justify-center p-4">
        <div className="max-w-md w-full text-center space-y-6">
          <div className="w-20 h-20 mx-auto bg-green-500/20 rounded-full flex items-center justify-center">
            <CheckCircle2 className="w-10 h-10 text-green-500" />
          </div>
          <h1 className="text-2xl font-bold text-white">Request received ✅</h1>
          <p className="text-muted-foreground">
            A member of our team will reach out shortly to schedule your demo.
          </p>
          {redirectUrl && (
            <p className="text-xs text-muted-foreground animate-pulse">
              Redirecting...
            </p>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-b from-neutral-950 via-neutral-900 to-neutral-950">
      <div className="container max-w-lg mx-auto px-6 py-12">
        <div className="text-center mb-8">
          <div className="flex items-center justify-center gap-2 mb-2">
            <Ghost className="w-8 h-8 text-primary" />
            <h1 className="text-2xl font-bold text-white tracking-tight">GHOST LEADS</h1>
          </div>
          <p className="text-lg text-muted-foreground">Book a Demo</p>
        </div>

        <div className="grid grid-cols-1 gap-3 mb-8">
          <div className="flex items-center gap-3 bg-primary/5 border border-primary/20 rounded-lg p-3">
            <Shield className="w-5 h-5 text-primary shrink-0" />
            <span className="text-sm text-foreground">Pay per lead. No retainers.</span>
          </div>
          <div className="flex items-center gap-3 bg-primary/5 border border-primary/20 rounded-lg p-3">
            <Zap className="w-5 h-5 text-primary shrink-0" />
            <span className="text-sm text-foreground">Instant lead alerts + tracking.</span>
          </div>
          <div className="flex items-center gap-3 bg-primary/5 border border-primary/20 rounded-lg p-3">
            <TrendingUp className="w-5 h-5 text-primary shrink-0" />
            <span className="text-sm text-foreground">Guaranteed pricing you can scale.</span>
          </div>
        </div>

        <Card className="bg-card border-border">
          <CardContent className="pt-6">
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="fullName">Full Name *</Label>
                <Input
                  id="fullName"
                  placeholder="John Smith"
                  value={formData.fullName}
                  onChange={(e) => updateField("fullName", e.target.value)}
                  className={errors.fullName ? "border-red-500" : ""}
                  data-testid="input-fullName"
                />
                {errors.fullName && <p className="text-xs text-red-500">{errors.fullName}</p>}
              </div>

              <div className="space-y-2">
                <Label htmlFor="businessName">Business Name *</Label>
                <Input
                  id="businessName"
                  placeholder="Smith Home Services"
                  value={formData.businessName}
                  onChange={(e) => updateField("businessName", e.target.value)}
                  className={errors.businessName ? "border-red-500" : ""}
                  data-testid="input-businessName"
                />
                {errors.businessName && <p className="text-xs text-red-500">{errors.businessName}</p>}
              </div>

              <div className="space-y-2">
                <Label htmlFor="phone">Phone *</Label>
                <Input
                  id="phone"
                  type="tel"
                  placeholder="(555) 123-4567"
                  value={formData.phone}
                  onChange={(e) => updateField("phone", e.target.value)}
                  className={errors.phone ? "border-red-500" : ""}
                  data-testid="input-phone"
                />
                {errors.phone && <p className="text-xs text-red-500">{errors.phone}</p>}
              </div>

              <div className="space-y-2">
                <Label htmlFor="email">Email *</Label>
                <Input
                  id="email"
                  type="email"
                  placeholder="john@smithhomeservices.com"
                  value={formData.email}
                  onChange={(e) => updateField("email", e.target.value)}
                  className={errors.email ? "border-red-500" : ""}
                  data-testid="input-email"
                />
                {errors.email && <p className="text-xs text-red-500">{errors.email}</p>}
              </div>

              <div className="space-y-2">
                <Label htmlFor="serviceType">Service Type *</Label>
                <Input
                  id="serviceType"
                  placeholder="e.g. Roofing, HVAC, Plumbing..."
                  value={formData.serviceType}
                  onChange={(e) => updateField("serviceType", e.target.value)}
                  className={errors.serviceType ? "border-red-500" : ""}
                  data-testid="input-serviceType"
                />
                {errors.serviceType && <p className="text-xs text-red-500">{errors.serviceType}</p>}
              </div>

              <div className="space-y-2">
                <Label htmlFor="website">Website (optional)</Label>
                <Input
                  id="website"
                  placeholder="https://smithhomeservices.com"
                  value={formData.website}
                  onChange={(e) => updateField("website", e.target.value)}
                  data-testid="input-website"
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="notes">Notes (optional)</Label>
                <Textarea
                  id="notes"
                  placeholder="Tell us about your business and lead generation goals..."
                  value={formData.notes}
                  onChange={(e) => updateField("notes", e.target.value)}
                  rows={3}
                  data-testid="input-notes"
                />
              </div>

              {errors.submit && (
                <p className="text-sm text-red-500 text-center">{errors.submit}</p>
              )}

              <Button 
                type="submit" 
                className="w-full h-12 text-lg font-semibold bg-primary hover:bg-primary/90"
                disabled={submitMutation.isPending}
                data-testid="button-submit-demo"
              >
                {submitMutation.isPending ? "Submitting..." : "Request Demo"}
              </Button>
            </form>
          </CardContent>
        </Card>

        <p className="text-xs text-center text-muted-foreground mt-6">
          We'll reach out within 24 hours to schedule your personalized demo.
        </p>
      </div>
    </div>
  );
}
