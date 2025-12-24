import { useLocation } from "wouter";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Card, CardContent } from "@/components/ui/card";
import { CheckCircle2, ArrowRight, Loader2 } from "lucide-react";
import { useState, useEffect } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { getFormBySlug, getFormElements, submitForm } from "@/lib/api";
import type { Form, FormElement } from "@shared/schema";

function FormField({ element, value, onChange }: { 
  element: FormElement; 
  value: string; 
  onChange: (value: string) => void;
}) {
  const baseInputClass = "h-12 text-base bg-white/10 border-white/20 focus:border-primary focus:ring-primary placeholder:text-white/40";
  
  switch (element.elementType) {
    case "full_name":
      return (
        <div className="space-y-2">
          <Label className="text-white/90 text-sm font-medium">{element.label} {element.isRequired && <span className="text-red-400">*</span>}</Label>
          <Input 
            value={value}
            onChange={(e) => onChange(e.target.value)}
            placeholder={element.placeholder || "Full Name"}
            required={element.isRequired}
            className={baseInputClass}
            data-testid={`input-${element.elementType}`}
          />
          {element.helpText && <p className="text-xs text-white/50">{element.helpText}</p>}
        </div>
      );
    
    case "phone":
      return (
        <div className="space-y-2">
          <Label className="text-white/90 text-sm font-medium">{element.label} {element.isRequired && <span className="text-red-400">*</span>}</Label>
          <Input 
            type="tel"
            value={value}
            onChange={(e) => onChange(e.target.value)}
            placeholder={element.placeholder || "(555) 123-4567"}
            required={element.isRequired}
            className={baseInputClass}
            data-testid={`input-${element.elementType}`}
          />
          {element.helpText && <p className="text-xs text-white/50">{element.helpText}</p>}
        </div>
      );
    
    case "zip":
      return (
        <div className="space-y-2">
          <Label className="text-white/90 text-sm font-medium">{element.label} {element.isRequired && <span className="text-red-400">*</span>}</Label>
          <Input 
            value={value}
            onChange={(e) => onChange(e.target.value)}
            placeholder={element.placeholder || "12345"}
            required={element.isRequired}
            className={`${baseInputClass} max-w-[150px]`}
            data-testid={`input-${element.elementType}`}
          />
          {element.helpText && <p className="text-xs text-white/50">{element.helpText}</p>}
        </div>
      );
    
    case "service_request":
      const options = element.options || [];
      return (
        <div className="space-y-2">
          <Label className="text-white/90 text-sm font-medium">{element.label} {element.isRequired && <span className="text-red-400">*</span>}</Label>
          <Select value={value} onValueChange={onChange}>
            <SelectTrigger className={baseInputClass} data-testid={`select-${element.elementType}`}>
              <SelectValue placeholder={element.placeholder || "Select an option"} />
            </SelectTrigger>
            <SelectContent>
              {options.map((option) => (
                <SelectItem key={option} value={option}>{option}</SelectItem>
              ))}
            </SelectContent>
          </Select>
          {element.helpText && <p className="text-xs text-white/50">{element.helpText}</p>}
        </div>
      );
    
    case "details":
      return (
        <div className="space-y-2">
          <Label className="text-white/90 text-sm font-medium">{element.label} {element.isRequired && <span className="text-red-400">*</span>}</Label>
          <Textarea 
            value={value}
            onChange={(e) => onChange(e.target.value)}
            placeholder={element.placeholder || "Tell us more..."}
            required={element.isRequired}
            className={`${baseInputClass} min-h-[100px] resize-none`}
            data-testid={`textarea-${element.elementType}`}
          />
          {element.helpText && <p className="text-xs text-white/50">{element.helpText}</p>}
        </div>
      );
    
    default:
      return (
        <div className="space-y-2">
          <Label className="text-white/90 text-sm font-medium">{element.label}</Label>
          <Input 
            value={value}
            onChange={(e) => onChange(e.target.value)}
            placeholder={element.placeholder || ""}
            required={element.isRequired}
            className={baseInputClass}
          />
        </div>
      );
  }
}

function ThankYouPage({ form, submissionId }: { form: Form; submissionId?: string }) {
  useEffect(() => {
    const meta = document.createElement('meta');
    meta.name = 'robots';
    meta.content = 'noindex, nofollow';
    document.head.appendChild(meta);
    return () => {
      document.head.removeChild(meta);
    };
  }, []);

  useEffect(() => {
    if (form.trackingCode) {
      const script = document.createElement('script');
      script.innerHTML = form.trackingCode.replace(/<\/?script[^>]*>/gi, '');
      document.body.appendChild(script);
      return () => {
        document.body.removeChild(script);
      };
    }
  }, [form.trackingCode]);

  return (
    <div 
      className="min-h-screen flex flex-col items-center justify-center p-4"
      style={{
        backgroundColor: form.backgroundColor || "#0a0a0a",
        backgroundImage: form.backgroundImage ? `url(${form.backgroundImage})` : undefined,
        backgroundSize: 'cover',
        backgroundPosition: 'center',
      }}
    >
      <div className="max-w-md w-full text-center space-y-4 animate-in fade-in zoom-in duration-500">
        <div 
          className="w-20 h-20 rounded-full flex items-center justify-center mx-auto mb-6"
          style={{ backgroundColor: `${form.primaryColor}20` || "#6366f120" }}
        >
          <CheckCircle2 className="w-10 h-10" style={{ color: form.primaryColor || "#6366f1" }} />
        </div>
        <h1 className="text-3xl font-bold text-white">{form.thankYouHeadline || "Thank You!"}</h1>
        <p className="text-white/70 text-lg">
          {form.thankYouMessage || "We'll be in touch soon."}
        </p>
        {form.thankYouButtonText && form.thankYouButtonUrl && (
          <div className="pt-6">
            <a href={form.thankYouButtonUrl} target="_blank" rel="noopener noreferrer">
              <Button 
                size="lg"
                className="h-14 px-8 text-lg font-semibold"
                style={{ backgroundColor: form.primaryColor || "#6366f1" }}
                data-testid="button-thankyou-cta"
              >
                {form.thankYouButtonText}
              </Button>
            </a>
          </div>
        )}
        {submissionId && (
          <p className="text-xs text-white/40 pt-8">Reference: #{submissionId.slice(0, 8).toUpperCase()}</p>
        )}
      </div>
    </div>
  );
}

export default function PublicForm() {
  const [location, setLocation] = useLocation();
  const actualSlug = location.split("/f/")[1]?.split("/")[0];
  const isThanksPage = location.endsWith("/thanks");
  
  const [formValues, setFormValues] = useState<Record<string, string>>({});
  const [submissionId, setSubmissionId] = useState<string>();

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

  const { data: form, isLoading: formLoading, error: formError } = useQuery({
    queryKey: ["publicForm", actualSlug],
    queryFn: () => getFormBySlug(actualSlug),
    enabled: !!actualSlug,
    retry: false,
  });

  const { data: elements = [] } = useQuery({
    queryKey: ["publicFormElements", form?.id],
    queryFn: () => getFormElements(form!.id),
    enabled: !!form?.id,
  });

  const submitMutation = useMutation({
    mutationFn: (data: Record<string, any>) => submitForm(form!.id, data),
    onSuccess: (response) => {
      setSubmissionId(response.submissionId);
      setLocation(`/f/${actualSlug}/thanks`);
    },
  });

  if (formLoading) {
    return (
      <div className="min-h-screen bg-neutral-950 flex items-center justify-center">
        <Loader2 className="w-8 h-8 animate-spin text-primary" />
      </div>
    );
  }

  if (formError || !form) {
    return (
      <div className="min-h-screen bg-neutral-950 flex flex-col items-center justify-center p-4">
        <p className="text-white/60 text-lg">Form not found</p>
        <p className="text-white/40 text-sm mt-2">This form may have been removed or the link is incorrect.</p>
      </div>
    );
  }

  if (isThanksPage) {
    return <ThankYouPage form={form} submissionId={submissionId} />;
  }

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    submitMutation.mutate(formValues);
  };

  const handleValueChange = (elementId: string, value: string) => {
    setFormValues(prev => ({ ...prev, [elementId]: value }));
  };

  return (
    <div 
      className="min-h-screen flex flex-col items-center justify-center p-4"
      style={{
        backgroundColor: form.backgroundColor || "#0a0a0a",
        backgroundImage: form.backgroundImage ? `url(${form.backgroundImage})` : undefined,
        backgroundSize: 'cover',
        backgroundPosition: 'center',
      }}
    >
      <div className="w-full max-w-md">
        {form.logoUrl && (
          <div className="flex justify-center mb-6">
            <img src={form.logoUrl} alt={form.brandName || "Logo"} className="h-12 object-contain" data-testid="form-logo" />
          </div>
        )}
        
        <Card className="bg-white/5 backdrop-blur-sm border-white/10 shadow-2xl">
          <CardContent className="p-6 sm:p-8">
            <div className="text-center mb-6">
              <h1 className="text-2xl sm:text-3xl font-bold text-white mb-2" data-testid="form-headline">
                {form.headline || "Get A Free Quote!"}
              </h1>
              {form.subheadline && (
                <p className="text-white/60 text-sm">{form.subheadline}</p>
              )}
            </div>

            <form onSubmit={handleSubmit} className="space-y-4">
              {elements.map((element) => (
                <FormField
                  key={element.id}
                  element={element}
                  value={formValues[element.id] || ""}
                  onChange={(value) => handleValueChange(element.id, value)}
                />
              ))}

              <Button 
                type="submit" 
                className="w-full h-14 text-lg font-semibold mt-6"
                style={{ backgroundColor: form.buttonColor || form.primaryColor || "#16a34a" }}
                disabled={submitMutation.isPending}
                data-testid="button-submit"
              >
                {submitMutation.isPending ? (
                  <Loader2 className="w-5 h-5 animate-spin" />
                ) : (
                  <span className="flex items-center gap-2">
                    {form.buttonText || "GET MY QUOTE"} 
                    <ArrowRight className="w-5 h-5"/>
                  </span>
                )}
              </Button>
              
              <p className="text-xs text-center text-white/40 pt-2">
                By submitting, you agree to receive communications about your request.
              </p>
            </form>
          </CardContent>
        </Card>
        
        <div className="mt-6 text-center">
          <div className="flex items-center justify-center gap-2 text-white/30 text-xs">
            <span className="font-semibold">SECURE</span> FORM
          </div>
        </div>
      </div>
    </div>
  );
}
