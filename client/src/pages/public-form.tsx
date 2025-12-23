import { useRoute, useLocation } from "wouter";
import { mockForms } from "@/lib/mock-data";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { CheckCircle2, ArrowRight } from "lucide-react";
import { useState } from "react";

export default function PublicForm() {
  const [location, setLocation] = useLocation();
  
  // Parse slug manually to handle both /f/:slug and /f/:slug/thanks easily
  const actualSlug = location.split("/f/")[1]?.split("/")[0];
  const isThanksPage = location.endsWith("/thanks");
  
  const form = mockForms.find(f => f.slug === actualSlug);
  const [isSubmitting, setIsSubmitting] = useState(false);

  if (!form) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <p className="text-muted-foreground">Form not found</p>
      </div>
    );
  }

  if (isThanksPage) {
    return (
      <div className="min-h-screen bg-background flex flex-col items-center justify-center p-4">
        <div className="max-w-md w-full text-center space-y-4 animate-in fade-in zoom-in duration-500">
          <div className="w-16 h-16 bg-green-500/10 rounded-full flex items-center justify-center mx-auto mb-6">
            <CheckCircle2 className="w-8 h-8 text-green-500" />
          </div>
          <h1 className="text-3xl font-bold">We Received Your Request!</h1>
          <p className="text-muted-foreground">
            A specialist will review your information and contact you shortly at the number provided.
          </p>
          <div className="pt-8">
            <p className="text-xs text-muted-foreground">Reference ID: #REQ-{Math.floor(Math.random() * 10000)}</p>
          </div>
        </div>
      </div>
    );
  }

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);
    setTimeout(() => {
      setLocation(`/f/${actualSlug}/thanks`);
    }, 1500);
  };

  return (
    <div className="min-h-screen bg-neutral-50 dark:bg-neutral-950 flex flex-col items-center justify-center p-4">
      <Card className="w-full max-w-lg border-t-4 border-t-primary shadow-xl">
        <CardHeader className="text-center pb-2">
          <CardTitle className="text-2xl">{form.name}</CardTitle>
          <CardDescription>Complete the form below to receive your quote.</CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-4 mt-4">
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="firstName">First Name</Label>
                <Input id="firstName" required placeholder="John" />
              </div>
              <div className="space-y-2">
                <Label htmlFor="lastName">Last Name</Label>
                <Input id="lastName" required placeholder="Doe" />
              </div>
            </div>
            
            <div className="space-y-2">
              <Label htmlFor="phone">Phone Number</Label>
              <Input id="phone" type="tel" required placeholder="(555) 123-4567" />
            </div>
            
            <div className="space-y-2">
              <Label htmlFor="email">Email Address</Label>
              <Input id="email" type="email" required placeholder="john@example.com" />
            </div>

            <div className="space-y-2">
              <Label htmlFor="zip">Zip Code</Label>
              <Input id="zip" required placeholder="12345" className="max-w-[120px]" />
            </div>

            <div className="space-y-2">
              <Label htmlFor="details">Project Details (Optional)</Label>
              <Input id="details" placeholder="Tell us about your needs..." />
            </div>

            <Button type="submit" className="w-full mt-4 h-12 text-lg" disabled={isSubmitting}>
              {isSubmitting ? "Submitting..." : (
                <span className="flex items-center gap-2">Get My Quote <ArrowRight className="w-4 h-4"/></span>
              )}
            </Button>
            
            <p className="text-xs text-center text-muted-foreground pt-2">
              By clicking "Get My Quote", you agree to our Terms of Service and Privacy Policy.
            </p>
          </form>
        </CardContent>
      </Card>
      
      <div className="mt-8">
        <div className="flex items-center gap-2 text-muted-foreground opacity-50 text-sm">
          <span className="font-bold">SECURE</span> FORM
        </div>
      </div>
    </div>
  );
}
