import { useState, useEffect } from "react";
import { useParams, useLocation } from "wouter";
import { DashboardLayout } from "@/components/layout/DashboardLayout";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { 
  ArrowLeft, Save, Eye, ExternalLink, Trash2, Plus, GripVertical, 
  User, Phone, MapPin, FileText, MessageSquare, Settings2, Palette,
  Link2, Code, Sparkles, Copy, Globe
} from "lucide-react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { 
  getFormById, 
  getFormElements, 
  updateForm, 
  createFormElement, 
  updateFormElement, 
  deleteFormElement,
  reorderFormElements 
} from "@/lib/api";
import type { Form, FormElement } from "@shared/schema";
import { toast } from "@/hooks/use-toast";
import { useDomain } from "@/hooks/use-domain";

const ELEMENT_TYPES = [
  { type: "full_name", label: "Full Name", icon: User, description: "First & Last Name" },
  { type: "phone", label: "Phone", icon: Phone, description: "Phone number with validation" },
  { type: "zip", label: "Zip Code", icon: MapPin, description: "Postal/zip code" },
  { type: "service_request", label: "Service Type", icon: FileText, description: "Dropdown selection" },
  { type: "details", label: "Details", icon: MessageSquare, description: "Multi-line text area" },
];

function ElementEditor({ 
  element, 
  formId,
  onUpdate, 
  onDelete 
}: { 
  element: FormElement; 
  formId: string;
  onUpdate: (id: string, data: Partial<FormElement>) => void;
  onDelete: (id: string) => void;
}) {
  const [isExpanded, setIsExpanded] = useState(false);
  const elementType = ELEMENT_TYPES.find(t => t.type === element.elementType);
  const Icon = elementType?.icon || FileText;

  return (
    <Card className="border-border group" data-testid={`element-${element.id}`}>
      <CardContent className="p-4">
        <div className="flex items-center gap-3">
          <div className="cursor-grab text-muted-foreground hover:text-foreground">
            <GripVertical className="w-4 h-4" />
          </div>
          <div className="w-8 h-8 rounded bg-primary/10 flex items-center justify-center flex-shrink-0">
            <Icon className="w-4 h-4 text-primary" />
          </div>
          <div className="flex-1 min-w-0">
            <div className="font-medium text-sm">{element.label}</div>
            <div className="text-xs text-muted-foreground">{elementType?.description || element.elementType}</div>
          </div>
          <div className="flex items-center gap-2">
            {element.isRequired && <Badge variant="secondary" className="text-xs">Required</Badge>}
            <Button 
              variant="ghost" 
              size="sm" 
              onClick={() => setIsExpanded(!isExpanded)}
              data-testid={`button-expand-${element.id}`}
            >
              <Settings2 className="w-4 h-4" />
            </Button>
            <Button 
              variant="ghost" 
              size="sm" 
              className="text-destructive hover:text-destructive"
              onClick={() => onDelete(element.id)}
              data-testid={`button-delete-${element.id}`}
            >
              <Trash2 className="w-4 h-4" />
            </Button>
          </div>
        </div>

        {isExpanded && (
          <div className="mt-4 pt-4 border-t border-border space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div>
                <Label className="text-xs">Label</Label>
                <Input 
                  value={element.label} 
                  onChange={(e) => onUpdate(element.id, { label: e.target.value })}
                  className="mt-1"
                  data-testid={`input-label-${element.id}`}
                />
              </div>
              <div>
                <Label className="text-xs">Placeholder</Label>
                <Input 
                  value={element.placeholder || ""} 
                  onChange={(e) => onUpdate(element.id, { placeholder: e.target.value })}
                  className="mt-1"
                  data-testid={`input-placeholder-${element.id}`}
                />
              </div>
            </div>
            <div>
              <Label className="text-xs">Help Text</Label>
              <Input 
                value={element.helpText || ""} 
                onChange={(e) => onUpdate(element.id, { helpText: e.target.value })}
                className="mt-1"
                data-testid={`input-helptext-${element.id}`}
              />
            </div>
            {element.elementType === "service_request" && (
              <div>
                <Label className="text-xs">Options (comma-separated)</Label>
                <Input 
                  value={(element.options || []).join(", ")} 
                  onChange={(e) => onUpdate(element.id, { options: e.target.value.split(",").map(s => s.trim()).filter(Boolean) })}
                  placeholder="Option 1, Option 2, Option 3"
                  className="mt-1"
                  data-testid={`input-options-${element.id}`}
                />
              </div>
            )}
            <div className="flex items-center justify-between">
              <Label className="text-xs">Required Field</Label>
              <Switch 
                checked={element.isRequired} 
                onCheckedChange={(checked) => onUpdate(element.id, { isRequired: checked })}
                data-testid={`switch-required-${element.id}`}
              />
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

export default function FormBuilder() {
  const params = useParams();
  const [, navigate] = useLocation();
  const formId = params.id as string;
  const queryClient = useQueryClient();
  const { getPublicFormUrl, publicFormDomain } = useDomain();

  const [formData, setFormData] = useState<Partial<Form>>({});
  const [hasChanges, setHasChanges] = useState(false);

  const copyPublicUrl = (slug: string) => {
    const url = getPublicFormUrl(slug);
    navigator.clipboard.writeText(url);
    toast({ title: "Copied", description: "Public form URL copied to clipboard." });
  };

  const { data: form, isLoading: formLoading } = useQuery({
    queryKey: ["form", formId],
    queryFn: () => getFormById(formId),
    enabled: !!formId,
  });

  const { data: elements = [], isLoading: elementsLoading } = useQuery({
    queryKey: ["formElements", formId],
    queryFn: () => getFormElements(formId),
    enabled: !!formId,
  });

  useEffect(() => {
    if (form) {
      setFormData(form);
    }
  }, [form]);

  const updateFormMutation = useMutation({
    mutationFn: (data: Partial<Form>) => updateForm(formId, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["form", formId] });
      queryClient.invalidateQueries({ queryKey: ["forms"] });
      setHasChanges(false);
      toast({ title: "Form saved", description: "Your changes have been saved." });
    },
    onError: () => {
      toast({ title: "Error", description: "Failed to save form.", variant: "destructive" });
    },
  });

  const createElementMutation = useMutation({
    mutationFn: (data: Partial<FormElement>) => createFormElement(formId, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["formElements", formId] });
    },
  });

  const updateElementMutation = useMutation({
    mutationFn: ({ id, data }: { id: string; data: Partial<FormElement> }) => 
      updateFormElement(formId, id, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["formElements", formId] });
    },
  });

  const deleteElementMutation = useMutation({
    mutationFn: (id: string) => deleteFormElement(formId, id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["formElements", formId] });
    },
  });

  const handleUpdateForm = (updates: Partial<Form>) => {
    setFormData(prev => ({ ...prev, ...updates }));
    setHasChanges(true);
  };

  const handleSave = () => {
    updateFormMutation.mutate(formData);
  };

  const handleAddElement = (type: string) => {
    const elementType = ELEMENT_TYPES.find(t => t.type === type);
    createElementMutation.mutate({
      elementType: type,
      label: elementType?.label || "New Field",
      placeholder: "",
      isRequired: false,
      position: elements.length,
    });
  };

  if (formLoading || !form) {
    return (
      <DashboardLayout>
        <div className="flex items-center justify-center h-64">
          <div className="text-muted-foreground">Loading form...</div>
        </div>
      </DashboardLayout>
    );
  }

  return (
    <DashboardLayout>
      <div className="flex flex-col h-full">
        <div className="flex items-center justify-between pb-4 border-b border-border">
          <div className="flex items-center gap-4">
            <Button variant="ghost" size="sm" onClick={() => navigate("/dashboard/create")} data-testid="button-back">
              <ArrowLeft className="w-4 h-4 mr-2" /> Back
            </Button>
            <div>
              <h2 className="text-xl font-bold">{form.name}</h2>
              <div className="flex items-center gap-2 text-xs">
                <Globe className="w-3 h-3 text-green-500" />
                <span className="font-mono text-green-500">{publicFormDomain}/f/{form.slug}</span>
                <button 
                  onClick={() => copyPublicUrl(form.slug)} 
                  className="hover:text-primary text-muted-foreground"
                  title="Copy public URL"
                >
                  <Copy className="w-3 h-3" />
                </button>
                <a href={`/f/${form.slug}`} target="_blank" rel="noopener noreferrer" className="hover:text-primary text-muted-foreground">
                  <ExternalLink className="w-3 h-3" />
                </a>
              </div>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <Button 
              variant="outline" 
              size="sm" 
              onClick={() => copyPublicUrl(form.slug)}
              data-testid="button-copy-url"
            >
              <Copy className="w-4 h-4 mr-2" /> Copy URL
            </Button>
            <a href={`/f/${form.slug}`} target="_blank" rel="noopener noreferrer">
              <Button variant="outline" size="sm" data-testid="button-preview">
                <Eye className="w-4 h-4 mr-2" /> Preview
              </Button>
            </a>
            <Button 
              size="sm" 
              onClick={handleSave} 
              disabled={!hasChanges || updateFormMutation.isPending}
              data-testid="button-save"
            >
              <Save className="w-4 h-4 mr-2" /> Save Changes
            </Button>
          </div>
        </div>

        <div className="flex-1 pt-4 overflow-hidden">
          <Tabs defaultValue="fields" className="h-full flex flex-col">
            <TabsList className="w-fit">
              <TabsTrigger value="fields" data-testid="tab-fields">
                <FileText className="w-4 h-4 mr-2" /> Fields
              </TabsTrigger>
              <TabsTrigger value="branding" data-testid="tab-branding">
                <Palette className="w-4 h-4 mr-2" /> Branding
              </TabsTrigger>
              <TabsTrigger value="thankyou" data-testid="tab-thankyou">
                <Sparkles className="w-4 h-4 mr-2" /> Thank You
              </TabsTrigger>
              <TabsTrigger value="integrations" data-testid="tab-integrations">
                <Link2 className="w-4 h-4 mr-2" /> Integrations
              </TabsTrigger>
            </TabsList>

            <TabsContent value="fields" className="flex-1 mt-4 overflow-y-auto">
              <div className="grid gap-6 lg:grid-cols-3">
                <div className="lg:col-span-2 space-y-3">
                  <h3 className="font-semibold text-sm text-muted-foreground uppercase tracking-wide">Form Fields</h3>
                  {elements.map((element) => (
                    <ElementEditor
                      key={element.id}
                      element={element}
                      formId={formId}
                      onUpdate={(id, data) => updateElementMutation.mutate({ id, data })}
                      onDelete={(id) => deleteElementMutation.mutate(id)}
                    />
                  ))}
                  {elements.length === 0 && (
                    <Card className="border-dashed">
                      <CardContent className="py-12 text-center text-muted-foreground">
                        <FileText className="w-12 h-12 mx-auto mb-4 opacity-20" />
                        <p>No fields yet. Add fields from the panel on the right.</p>
                      </CardContent>
                    </Card>
                  )}
                </div>

                <div className="space-y-4">
                  <h3 className="font-semibold text-sm text-muted-foreground uppercase tracking-wide">Add Field</h3>
                  <div className="grid gap-2">
                    {ELEMENT_TYPES.map((type) => {
                      const Icon = type.icon;
                      return (
                        <Button
                          key={type.type}
                          variant="outline"
                          className="justify-start h-auto py-3 px-4"
                          onClick={() => handleAddElement(type.type)}
                          data-testid={`button-add-${type.type}`}
                        >
                          <div className="w-8 h-8 rounded bg-primary/10 flex items-center justify-center mr-3">
                            <Icon className="w-4 h-4 text-primary" />
                          </div>
                          <div className="text-left">
                            <div className="font-medium text-sm">{type.label}</div>
                            <div className="text-xs text-muted-foreground">{type.description}</div>
                          </div>
                          <Plus className="w-4 h-4 ml-auto text-muted-foreground" />
                        </Button>
                      );
                    })}
                  </div>
                </div>
              </div>
            </TabsContent>

            <TabsContent value="branding" className="flex-1 mt-4 overflow-y-auto">
              <div className="max-w-2xl space-y-6">
                <Card>
                  <CardHeader>
                    <CardTitle className="text-base">Visual Settings</CardTitle>
                    <CardDescription>Customize how your form looks to visitors</CardDescription>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    <div>
                      <Label>Logo URL</Label>
                      <Input 
                        value={formData.logoUrl || ""} 
                        onChange={(e) => handleUpdateForm({ logoUrl: e.target.value })}
                        placeholder="https://example.com/logo.png"
                        className="mt-1"
                        data-testid="input-logo-url"
                      />
                    </div>
                    <div>
                      <Label>Background Color</Label>
                      <div className="flex gap-2 mt-1">
                        <Input 
                          type="color"
                          value={formData.backgroundColor || "#0a0a0a"} 
                          onChange={(e) => handleUpdateForm({ backgroundColor: e.target.value })}
                          className="w-12 h-10 p-1"
                          data-testid="input-bg-color"
                        />
                        <Input 
                          value={formData.backgroundColor || "#0a0a0a"} 
                          onChange={(e) => handleUpdateForm({ backgroundColor: e.target.value })}
                          placeholder="#0a0a0a"
                          className="flex-1"
                        />
                      </div>
                    </div>
                    <div>
                      <Label>Background Image URL</Label>
                      <Input 
                        value={formData.backgroundImage || ""} 
                        onChange={(e) => handleUpdateForm({ backgroundImage: e.target.value })}
                        placeholder="https://example.com/background.jpg"
                        className="mt-1"
                        data-testid="input-bg-image"
                      />
                    </div>
                    <div>
                      <Label>Primary Accent Color</Label>
                      <div className="flex gap-2 mt-1">
                        <Input 
                          type="color"
                          value={formData.primaryColor || "#6366f1"} 
                          onChange={(e) => handleUpdateForm({ primaryColor: e.target.value })}
                          className="w-12 h-10 p-1"
                          data-testid="input-primary-color"
                        />
                        <Input 
                          value={formData.primaryColor || "#6366f1"} 
                          onChange={(e) => handleUpdateForm({ primaryColor: e.target.value })}
                          placeholder="#6366f1"
                          className="flex-1"
                        />
                      </div>
                    </div>
                  </CardContent>
                </Card>
              </div>
            </TabsContent>

            <TabsContent value="thankyou" className="flex-1 mt-4 overflow-y-auto">
              <div className="max-w-2xl space-y-6">
                <Card>
                  <CardHeader>
                    <CardTitle className="text-base">Thank You Page</CardTitle>
                    <CardDescription>Customize what visitors see after submitting</CardDescription>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    <div>
                      <Label>Headline</Label>
                      <Input 
                        value={formData.thankYouHeadline || ""} 
                        onChange={(e) => handleUpdateForm({ thankYouHeadline: e.target.value })}
                        placeholder="Thank you!"
                        className="mt-1"
                        data-testid="input-thankyou-headline"
                      />
                    </div>
                    <div>
                      <Label>Message</Label>
                      <Textarea 
                        value={formData.thankYouMessage || ""} 
                        onChange={(e) => handleUpdateForm({ thankYouMessage: e.target.value })}
                        placeholder="We'll be in touch soon..."
                        className="mt-1"
                        data-testid="input-thankyou-message"
                      />
                    </div>
                    <Separator />
                    <div>
                      <Label>Button Text (optional)</Label>
                      <Input 
                        value={formData.thankYouButtonText || ""} 
                        onChange={(e) => handleUpdateForm({ thankYouButtonText: e.target.value })}
                        placeholder="Visit Our Website"
                        className="mt-1"
                        data-testid="input-thankyou-button-text"
                      />
                    </div>
                    <div>
                      <Label>Button URL</Label>
                      <Input 
                        value={formData.thankYouButtonUrl || ""} 
                        onChange={(e) => handleUpdateForm({ thankYouButtonUrl: e.target.value })}
                        placeholder="https://yourwebsite.com"
                        className="mt-1"
                        data-testid="input-thankyou-button-url"
                      />
                    </div>
                  </CardContent>
                </Card>

                <Card>
                  <CardHeader>
                    <CardTitle className="text-base flex items-center gap-2">
                      <Code className="w-4 h-4" /> Tracking Pixels
                    </CardTitle>
                    <CardDescription>Add tracking code for Facebook, TikTok, Google Ads conversions</CardDescription>
                  </CardHeader>
                  <CardContent>
                    <div>
                      <Label>Tracking Code (fires on thank you page)</Label>
                      <Textarea 
                        value={formData.trackingCode || ""} 
                        onChange={(e) => handleUpdateForm({ trackingCode: e.target.value })}
                        placeholder={`<!-- Facebook Pixel -->\n<script>fbq('track', 'Lead');</script>\n\n<!-- TikTok Pixel -->\n<script>ttq.track('CompleteRegistration');</script>`}
                        className="mt-1 font-mono text-xs min-h-[150px]"
                        data-testid="input-tracking-code"
                      />
                    </div>
                  </CardContent>
                </Card>
              </div>
            </TabsContent>

            <TabsContent value="integrations" className="flex-1 mt-4 overflow-y-auto">
              <div className="max-w-2xl space-y-6">
                <Card>
                  <CardHeader>
                    <CardTitle className="text-base flex items-center gap-2">
                      <Link2 className="w-4 h-4" /> Webhook Integration
                    </CardTitle>
                    <CardDescription>Send form submissions to Zapier, Make, or any webhook endpoint</CardDescription>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    <div>
                      <Label>Webhook URL</Label>
                      <Input 
                        value={formData.webhookUrl || ""} 
                        onChange={(e) => handleUpdateForm({ webhookUrl: e.target.value })}
                        placeholder="https://hooks.zapier.com/hooks/catch/..."
                        className="mt-1"
                        data-testid="input-webhook-url"
                      />
                      <p className="text-xs text-muted-foreground mt-2">
                        Submissions will be POSTed to this URL in JSON format. Works with Zapier, Make, n8n, and more.
                      </p>
                    </div>
                  </CardContent>
                </Card>

                <Card>
                  <CardHeader>
                    <CardTitle className="text-base">Form Settings</CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    <div>
                      <Label>Form Name</Label>
                      <Input 
                        value={formData.name || ""} 
                        onChange={(e) => handleUpdateForm({ name: e.target.value })}
                        className="mt-1"
                        data-testid="input-form-name"
                      />
                    </div>
                    <div>
                      <Label>URL Slug</Label>
                      <div className="flex items-center gap-2 mt-1">
                        <span className="text-muted-foreground text-sm">/f/</span>
                        <Input 
                          value={formData.slug || ""} 
                          onChange={(e) => handleUpdateForm({ slug: e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, '') })}
                          data-testid="input-form-slug"
                        />
                      </div>
                    </div>
                    <div className="flex items-center justify-between">
                      <div>
                        <Label>Published</Label>
                        <p className="text-xs text-muted-foreground">Make this form publicly accessible</p>
                      </div>
                      <Switch 
                        checked={formData.isActive || false} 
                        onCheckedChange={(checked) => handleUpdateForm({ isActive: checked })}
                        data-testid="switch-published"
                      />
                    </div>
                  </CardContent>
                </Card>
              </div>
            </TabsContent>
          </Tabs>
        </div>
      </div>
    </DashboardLayout>
  );
}
