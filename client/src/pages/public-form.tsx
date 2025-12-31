import { useLocation } from "wouter";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { CheckCircle2, Loader2, Lock, Phone as PhoneIcon } from "lucide-react";
import { useState, useEffect, useRef, forwardRef } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { getFormBySlug, getFormElements, submitForm } from "@/lib/api";
import type { Form, FormElement } from "@shared/schema";

function validateField(element: FormElement, value: string): string | null {
  const trimmed = value?.trim() || "";
  
  switch (element.elementType) {
    case "full_name":
      if (!trimmed) return "Name is required";
      if (trimmed.length < 1) return "Please enter your name";
      return null;
    
    case "phone":
      if (!trimmed) return "Phone number is required";
      const digitsOnly = trimmed.replace(/\D/g, "");
      if (digitsOnly.length < 10) return "Please enter a valid 10-digit phone number";
      return null;
    
    case "zip":
      if (!trimmed) return "ZIP code is required";
      const zipDigits = trimmed.replace(/\D/g, "");
      if (zipDigits.length !== 5 && zipDigits.length !== 9) return "Please enter a valid 5-digit ZIP code";
      return null;
    
    case "service_request":
      if (!trimmed) return "Please select a service";
      return null;
    
    case "details":
      return null;
    
    default:
      if (element.isRequired && !trimmed) return "This field is required";
      return null;
  }
}

function FormSkeleton() {
  return (
    <div className="min-h-screen bg-gray-50 flex flex-col">
      <div className="flex-1 flex flex-col items-center px-6 py-6 sm:py-8">
        <div className="w-full max-w-md">
          <div className="bg-white rounded-2xl shadow-sm border border-gray-100 px-5 py-6 sm:px-7 sm:py-8 mb-6">
            <div className="flex justify-center mb-3">
              <Skeleton className="h-12 w-24" />
            </div>
            <Skeleton className="h-5 w-32 mx-auto mb-2" />
            <Skeleton className="h-7 w-48 mx-auto mb-2" />
            <Skeleton className="h-4 w-40 mx-auto" />
          </div>
          <div className="space-y-5">
            <div>
              <Skeleton className="h-4 w-20 mb-2" />
              <Skeleton className="h-12 w-full rounded-xl" />
            </div>
            <div>
              <Skeleton className="h-4 w-16 mb-2" />
              <Skeleton className="h-12 w-full rounded-xl" />
            </div>
            <div>
              <Skeleton className="h-4 w-20 mb-2" />
              <Skeleton className="h-12 w-32 rounded-xl" />
            </div>
            <Skeleton className="h-14 w-full rounded-xl mt-4" />
          </div>
        </div>
      </div>
    </div>
  );
}

interface FormFieldProps {
  element: FormElement;
  value: string;
  onChange: (value: string) => void;
  error?: string;
}

const FormField = forwardRef<HTMLDivElement, FormFieldProps>(function FormField({ element, value, onChange, error }, ref) {
  const inputClass = `h-12 sm:h-14 px-4 text-base bg-white border rounded-xl focus:border-green-500 focus:ring-2 focus:ring-green-500/20 placeholder:text-gray-400 text-gray-900 ${error ? 'border-red-500 border-2' : 'border-gray-200'}`;
  
  const renderLabel = () => (
    <Label className="text-gray-800 text-base font-medium block mb-2">
      {element.label} {element.isRequired && <span className="text-red-500">*</span>}
    </Label>
  );

  const renderError = () => error && (
    <p className="text-sm text-red-500 mt-2" data-testid={`error-${element.elementType}`}>{error}</p>
  );

  const content = (() => {
    switch (element.elementType) {
      case "full_name":
        return (
          <>
            {renderLabel()}
            <Input 
              value={value}
              onChange={(e) => onChange(e.target.value)}
              placeholder={element.placeholder || "Your Name"}
              autoComplete="name"
              className={inputClass}
              data-testid={`input-${element.elementType}`}
            />
            {renderError()}
            {!error && element.helpText && <p className="text-sm text-gray-500 mt-2">{element.helpText}</p>}
          </>
        );
      
      case "phone":
        return (
          <>
            {renderLabel()}
            <Input 
              type="tel"
              value={value}
              onChange={(e) => onChange(e.target.value)}
              placeholder={element.placeholder || "Phone"}
              autoComplete="tel"
              className={inputClass}
              data-testid={`input-${element.elementType}`}
            />
            {renderError()}
            {!error && (
              <p className="text-sm text-gray-500 flex items-center gap-1.5 mt-2">
                <Lock className="w-3 h-3" /> {element.helpText || "We'll only contact you about your quote. No spam."}
              </p>
            )}
          </>
        );
      
      case "zip":
        return (
          <>
            {renderLabel()}
            <Input 
              value={value}
              onChange={(e) => onChange(e.target.value)}
              placeholder={element.placeholder || "12345"}
              autoComplete="postal-code"
              inputMode="numeric"
              className={`${inputClass} max-w-[180px]`}
              data-testid={`input-${element.elementType}`}
            />
            {renderError()}
            {!error && element.helpText && <p className="text-sm text-gray-500 mt-2">{element.helpText}</p>}
          </>
        );
      
      case "service_request":
        const options = element.options || [];
        return (
          <>
            {renderLabel()}
            <Select value={value} onValueChange={onChange}>
              <SelectTrigger className={inputClass} data-testid={`select-${element.elementType}`}>
                <SelectValue placeholder={element.placeholder || "Select an option"} />
              </SelectTrigger>
              <SelectContent>
                {options.map((option) => (
                  <SelectItem key={option} value={option} className="text-base py-3">{option}</SelectItem>
                ))}
              </SelectContent>
            </Select>
            {renderError()}
            {!error && element.helpText && <p className="text-sm text-gray-500 mt-2">{element.helpText}</p>}
          </>
        );
      
      case "details":
        return (
          <>
            {renderLabel()}
            <Textarea 
              value={value}
              onChange={(e) => onChange(e.target.value)}
              placeholder={element.placeholder || "Tell us more..."}
              className={`${inputClass} min-h-[120px] resize-none py-4`}
              data-testid={`textarea-${element.elementType}`}
            />
            {renderError()}
            {!error && element.helpText && <p className="text-sm text-gray-500 mt-2">{element.helpText}</p>}
          </>
        );
      
      default:
        return (
          <>
            {renderLabel()}
            <Input 
              value={value}
              onChange={(e) => onChange(e.target.value)}
              placeholder={element.placeholder || ""}
              className={inputClass}
            />
            {renderError()}
          </>
        );
    }
  })();

  return <div ref={ref}>{content}</div>;
});

function ThankYouPage({ form, submissionId }: { form: Form; submissionId?: string }) {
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

  useEffect(() => {
    if (form.trackingCode) {
      const script = document.createElement('script');
      script.innerHTML = form.trackingCode.replace(/<\/?script[^>]*>/gi, '');
      document.body.appendChild(script);
      return () => {
        if (document.body.contains(script)) {
          document.body.removeChild(script);
        }
      };
    }
  }, [form.trackingCode]);

  const primaryColor = form.primaryColor || "#16a34a";

  return (
    <div className="min-h-screen bg-gray-50 flex flex-col">
      <div className="flex-1 flex flex-col items-center justify-center px-5 py-6 sm:py-8">
        <div className="w-full max-w-md">
          <div className="bg-white rounded-2xl shadow-sm border border-gray-100 px-6 py-10 sm:px-8 sm:py-12 text-center">
            {form.logoUrl && (
              <div className="flex justify-center mb-6">
                <img src={form.logoUrl} alt={form.brandName || "Logo"} className="h-16 object-contain" />
              </div>
            )}
            
            {form.brandName && (
              <h2 className="text-xl text-gray-500 mb-4">{form.brandName}</h2>
            )}
            
            <h1 className="text-2xl sm:text-3xl font-bold text-gray-900 mb-4">
              {form.thankYouHeadline || "One of our representatives will contact you ASAP!"}
            </h1>
            
            <p className="text-gray-600 mb-2">
              {form.thankYouMessage || "Keep an eye out for a text!"}
            </p>
            
            <p className="text-gray-600 mb-8">
              Prefer to call us now? Click below. 👇
            </p>
            
            <hr className="border-gray-200 mb-5" />
            
            <div className="flex items-center justify-center gap-2 text-sm text-gray-500">
              <span className="text-blue-500">ℹ️</span>
              You successfully submitted your responses.
            </div>
          </div>

          {form.thankYouButtonUrl && (
            <div className="mt-8">
              <a href={form.thankYouButtonUrl} className="block">
                <Button 
                  size="lg"
                  className="w-full h-16 text-lg font-bold rounded-xl"
                  style={{ backgroundColor: primaryColor }}
                  data-testid="button-thankyou-cta"
                >
                  <PhoneIcon className="w-5 h-5 mr-2" />
                  {form.thankYouButtonText || "CALL NOW"}
                </Button>
              </a>
            </div>
          )}
        </div>
      </div>

      <div className="text-center pb-8 px-4">
        <a href="#" className="text-sm text-blue-600 hover:underline">Privacy Policy | Terms of Service</a>
      </div>
    </div>
  );
}

export default function PublicForm() {
  const [location, setLocation] = useLocation();
  const actualSlug = location.split("/f/")[1]?.split("/")[0];
  const isThanksPage = location.endsWith("/thanks");
  
  const [formValues, setFormValues] = useState<Record<string, string>>({});
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [submissionId, setSubmissionId] = useState<string>();
  const fieldRefs = useRef<Record<string, HTMLDivElement | null>>({});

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
    mutationFn: async (data: Record<string, any>) => {
      const response = await fetch(`/api/forms/${form!.id}/submit`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      });
      const result = await response.json();
      if (!response.ok) {
        if (result.errors) {
          throw { validationErrors: result.errors };
        }
        throw new Error(result.error || "Failed to submit form");
      }
      return result;
    },
    onSuccess: (response) => {
      setFieldErrors({});
      setSubmissionId(response.submissionId);
      setLocation(`/f/${actualSlug}/thanks`);
    },
    onError: (error: any) => {
      if (error.validationErrors) {
        setFieldErrors(error.validationErrors);
      }
    },
  });

  if (formLoading) {
    return <FormSkeleton />;
  }

  if (formError || !form) {
    return (
      <div className="min-h-screen bg-gray-50 flex flex-col items-center justify-center p-4">
        <p className="text-gray-600 text-lg">Form not found</p>
        <p className="text-gray-400 text-sm mt-2">This form may have been removed or the link is incorrect.</p>
      </div>
    );
  }

  if (isThanksPage) {
    return <ThankYouPage form={form} submissionId={submissionId} />;
  }

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    
    const errors: Record<string, string> = {};
    let firstErrorId: string | null = null;
    
    for (const element of elements) {
      const value = formValues[element.id] || "";
      const error = validateField(element, value);
      if (error) {
        errors[element.id] = error;
        if (!firstErrorId) firstErrorId = element.id;
      }
    }
    
    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors);
      if (firstErrorId && fieldRefs.current[firstErrorId]) {
        fieldRefs.current[firstErrorId]?.scrollIntoView({ behavior: "smooth", block: "center" });
        const input = fieldRefs.current[firstErrorId]?.querySelector("input, select, textarea") as HTMLElement;
        if (input) setTimeout(() => input.focus(), 300);
      }
      return;
    }
    
    submitMutation.mutate(formValues);
  };

  const handleValueChange = (elementId: string, value: string) => {
    setFormValues(prev => ({ ...prev, [elementId]: value }));
    if (fieldErrors[elementId]) {
      setFieldErrors(prev => {
        const updated = { ...prev };
        delete updated[elementId];
        return updated;
      });
    }
  };

  const primaryColor = form.primaryColor || form.buttonColor || "#16a34a";

  return (
    <div className="min-h-screen bg-gray-50 flex flex-col">
      <div className="flex-1 flex flex-col items-center px-6 py-5 sm:py-8">
        <div className="w-full max-w-md">
          <div className="bg-white rounded-2xl shadow-sm border border-gray-100 px-5 py-5 sm:px-7 sm:py-7 mb-6">
            {form.logoUrl && (
              <div className="flex justify-center mb-3">
                <img src={form.logoUrl} alt={form.brandName || "Logo"} className="h-12 sm:h-14 object-contain" data-testid="form-logo" />
              </div>
            )}
            
            {form.brandName && (
              <h2 className="text-center text-lg text-gray-500 mb-1.5">{form.brandName}</h2>
            )}
            
            <h1 className="text-center text-xl sm:text-2xl font-bold text-gray-900 mb-1.5" data-testid="form-headline">
              ✅ {form.headline || "Get A Free Quote!"}
            </h1>
            
            {form.subheadline && (
              <p className="text-center text-sm text-gray-600 flex items-center justify-center gap-1">
                📍 {form.subheadline}
              </p>
            )}
          </div>

          <form onSubmit={handleSubmit} className="space-y-5">
            {elements.map((element) => (
              <FormField
                key={element.id}
                element={element}
                value={formValues[element.id] || ""}
                onChange={(value) => handleValueChange(element.id, value)}
                error={fieldErrors[element.id]}
                ref={(el) => { fieldRefs.current[element.id] = el; }}
              />
            ))}

            <div className="pt-3">
              <Button 
                type="submit" 
                className="w-full h-14 text-base sm:text-lg font-bold rounded-xl"
                style={{ backgroundColor: primaryColor }}
                disabled={submitMutation.isPending}
                data-testid="button-submit"
              >
                {submitMutation.isPending ? (
                  <Loader2 className="w-5 h-5 animate-spin" />
                ) : (
                  <span className="flex items-center gap-2">
                    {form.buttonText || "GET MY QUOTE"} 🏠
                  </span>
                )}
              </Button>
            </div>
            
            <p className="text-xs sm:text-sm text-center text-gray-500 pt-1">
              We'll text you shortly. 📱
            </p>
          </form>
        </div>
      </div>

      <div className="text-center pb-8 px-4">
        <a href="#" className="text-sm text-blue-600 hover:underline">Privacy Policy | Terms of Service</a>
      </div>
    </div>
  );
}
