import { useLocation } from "wouter";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { CheckCircle2, Loader2, Lock, Phone as PhoneIcon } from "lucide-react";
import { useState, useEffect } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { getFormBySlug, getFormElements, submitForm } from "@/lib/api";
import type { Form, FormElement } from "@shared/schema";

function FormField({ element, value, onChange, error }: { 
  element: FormElement; 
  value: string; 
  onChange: (value: string) => void;
  error?: string;
}) {
  const inputClass = `h-14 text-base bg-white rounded-xl focus:border-green-500 focus:ring-2 focus:ring-green-500/20 placeholder:text-gray-400 text-gray-900 ${error ? 'border-red-500 border-2' : 'border-gray-200'}`;
  
  const renderLabel = () => (
    <Label className="text-gray-800 text-base font-medium">
      {element.label} {element.isRequired && <span className="text-red-500">*</span>}
    </Label>
  );

  const renderError = () => error && (
    <p className="text-sm text-red-500 mt-1" data-testid={`error-${element.elementType}`}>{error}</p>
  );
  
  switch (element.elementType) {
    case "full_name":
      return (
        <div className="space-y-2">
          {renderLabel()}
          <Input 
            value={value}
            onChange={(e) => onChange(e.target.value)}
            placeholder={element.placeholder || "First Name & Last Name"}
            required={element.isRequired}
            className={inputClass}
            data-testid={`input-${element.elementType}`}
          />
          {renderError()}
          {!error && element.helpText && <p className="text-sm text-gray-500">{element.helpText}</p>}
        </div>
      );
    
    case "phone":
      return (
        <div className="space-y-2">
          {renderLabel()}
          <Input 
            type="tel"
            value={value}
            onChange={(e) => onChange(e.target.value)}
            placeholder={element.placeholder || "Phone"}
            required={element.isRequired}
            className={inputClass}
            data-testid={`input-${element.elementType}`}
          />
          {renderError()}
          {!error && (element.helpText ? (
            <p className="text-sm text-gray-500 flex items-center gap-1">
              <Lock className="w-3 h-3" /> {element.helpText}
            </p>
          ) : (
            <p className="text-sm text-gray-500 flex items-center gap-1">
              <Lock className="w-3 h-3" /> We'll only contact you about your quote. No spam.
            </p>
          ))}
        </div>
      );
    
    case "zip":
      return (
        <div className="space-y-2">
          {renderLabel()}
          <Input 
            value={value}
            onChange={(e) => onChange(e.target.value)}
            placeholder={element.placeholder || "12345"}
            required={element.isRequired}
            className={`${inputClass} max-w-[180px]`}
            data-testid={`input-${element.elementType}`}
          />
          {renderError()}
          {!error && element.helpText && <p className="text-sm text-gray-500">{element.helpText}</p>}
        </div>
      );
    
    case "service_request":
      const options = element.options || [];
      return (
        <div className="space-y-2">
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
          {!error && element.helpText && <p className="text-sm text-gray-500">{element.helpText}</p>}
        </div>
      );
    
    case "details":
      return (
        <div className="space-y-2">
          {renderLabel()}
          <Textarea 
            value={value}
            onChange={(e) => onChange(e.target.value)}
            placeholder={element.placeholder || "Tell us more..."}
            required={element.isRequired}
            className={`${inputClass} min-h-[120px] resize-none py-4`}
            data-testid={`textarea-${element.elementType}`}
          />
          {renderError()}
          {!error && element.helpText && <p className="text-sm text-gray-500">{element.helpText}</p>}
        </div>
      );
    
    default:
      return (
        <div className="space-y-2">
          {renderLabel()}
          <Input 
            value={value}
            onChange={(e) => onChange(e.target.value)}
            placeholder={element.placeholder || ""}
            required={element.isRequired}
            className={inputClass}
          />
          {renderError()}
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
      <div className="flex-1 flex flex-col items-center justify-center px-4 py-8">
        <div className="w-full max-w-md">
          <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-8 text-center">
            {form.logoUrl && (
              <div className="flex justify-center mb-6">
                <img src={form.logoUrl} alt={form.brandName || "Logo"} className="h-16 object-contain" />
              </div>
            )}
            
            {form.brandName && (
              <h2 className="text-xl text-gray-600 mb-4">{form.brandName}</h2>
            )}
            
            <h1 className="text-2xl font-bold text-gray-900 mb-4">
              {form.thankYouHeadline || "One of our representatives will contact you ASAP!"}
            </h1>
            
            <p className="text-gray-600 mb-2">
              {form.thankYouMessage || "Keep an eye out for a text!"}
            </p>
            
            <p className="text-gray-600 mb-6">
              Prefer to call us now? Click below.👇
            </p>
            
            <hr className="border-gray-200 mb-4" />
            
            <div className="flex items-center justify-center gap-2 text-sm text-gray-500">
              <span className="text-blue-500">ℹ</span>
              You successfully submitted your responses.
            </div>
          </div>

          {form.thankYouButtonUrl && (
            <div className="mt-6">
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
        <p className="text-xs text-gray-400 mb-2">Script Added!</p>
        <a href="#" className="text-sm text-green-600 hover:underline">Privacy Policy | Terms of Service</a>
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
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <Loader2 className="w-8 h-8 animate-spin text-green-600" />
      </div>
    );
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
      <div className="flex-1 flex flex-col items-center px-4 py-8">
        <div className="w-full max-w-md">
          <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-6 sm:p-8 mb-6">
            {form.logoUrl && (
              <div className="flex justify-center mb-4">
                <img src={form.logoUrl} alt={form.brandName || "Logo"} className="h-16 object-contain" data-testid="form-logo" />
              </div>
            )}
            
            {form.brandName && (
              <h2 className="text-center text-xl text-gray-500 mb-2">{form.brandName}</h2>
            )}
            
            <h1 className="text-center text-2xl sm:text-3xl font-bold text-gray-900 mb-2" data-testid="form-headline">
              ✅ {form.headline || "Get A Free Quote!"}
            </h1>
            
            {form.subheadline && (
              <p className="text-center text-gray-600 flex items-center justify-center gap-1">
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
              />
            ))}

            <Button 
              type="submit" 
              className="w-full h-16 text-lg font-bold rounded-xl mt-8"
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
            
            <p className="text-sm text-center text-gray-500 mt-4">
              Click "{form.buttonText || "GET MY QUOTE"}" above and our team will text you shortly with pricing. 📱
            </p>
          </form>
        </div>
      </div>

      <div className="text-center pb-8 px-4">
        <p className="text-xs text-gray-400 mb-2">Script Added!</p>
        <a href="#" className="text-sm text-green-600 hover:underline">Privacy Policy | Terms of Service</a>
      </div>
    </div>
  );
}
