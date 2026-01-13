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
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { 
  ArrowLeft, Save, Eye, ExternalLink, Trash2, Plus, GripVertical, 
  User, Phone, MapPin, FileText, MessageSquare, Settings2, Palette,
  Link2, Code, Sparkles, Copy, Globe, Lock, Loader2, Building2
} from "lucide-react";
import { LogoUploader } from "@/components/LogoUploader";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { 
  getFormById, 
  getFormElements, 
  updateForm, 
  createFormElement, 
  updateFormElement, 
  deleteFormElement,
  reorderFormElements,
  getAllClients,
  sendTestWebhook
} from "@/lib/api";
import type { Form, FormElement, Client } from "@shared/schema";
import { toast } from "@/hooks/use-toast";
import { useDomain } from "@/hooks/use-domain";
import {
  DndContext,
  closestCenter,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  DragEndEvent,
} from '@dnd-kit/core';
import {
  arrayMove,
  SortableContext,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';

const ELEMENT_TYPES = [
  { type: "full_name", label: "Full Name", icon: User, description: "Name field" },
  { type: "phone", label: "Phone", icon: Phone, description: "Phone number with validation" },
  { type: "zip", label: "Zip Code", icon: MapPin, description: "Postal/zip code" },
  { type: "service_request", label: "Service Type", icon: FileText, description: "Dropdown selection" },
  { type: "details", label: "Details", icon: MessageSquare, description: "Multi-line text area" },
];

function SortableElementEditor({ 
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

  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: element.id });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.5 : 1,
  };

  return (
    <Card 
      ref={setNodeRef} 
      style={style} 
      className={`border-border group ${isDragging ? 'z-50 shadow-lg' : ''}`} 
      data-testid={`element-${element.id}`}
    >
      <CardContent className="p-4">
        <div className="flex items-center gap-3">
          <div 
            {...attributes} 
            {...listeners}
            className="cursor-grab active:cursor-grabbing text-muted-foreground hover:text-foreground touch-none"
          >
            <GripVertical className="w-5 h-5" />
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

function TestWebhookButton({ formId }: { formId: string | undefined }) {
  const [isLoading, setIsLoading] = useState(false);
  
  const handleTest = async () => {
    if (!formId) return;
    setIsLoading(true);
    try {
      const result = await sendTestWebhook(formId);
      if (result.success) {
        toast({ title: "Test Sent!", description: "Check your Zapier trigger to see the sample data." });
      } else {
        toast({ title: "Test Failed", description: result.error || "Could not reach webhook URL.", variant: "destructive" });
      }
    } catch {
      toast({ title: "Network Error", description: "Failed to send test webhook. Check your connection.", variant: "destructive" });
    } finally {
      setIsLoading(false);
    }
  };
  
  return (
    <div className="pt-2 border-t">
      <Label className="text-sm">Test Your Webhook</Label>
      <p className="text-xs text-muted-foreground mt-1 mb-3">
        Send a test payload so Zapier can discover and map all available fields.
      </p>
      <Button
        variant="outline"
        size="sm"
        onClick={handleTest}
        disabled={isLoading || !formId}
        data-testid="button-test-webhook"
      >
        {isLoading ? (
          <Loader2 className="w-4 h-4 mr-2 animate-spin" />
        ) : (
          <Sparkles className="w-4 h-4 mr-2" />
        )}
        {isLoading ? "Sending..." : "Send Test Webhook"}
      </Button>
    </div>
  );
}

function ThankYouPreview({ form }: { form: Partial<Form> }) {
  const primaryColor = form.primaryColor || "#16a34a";
  
  return (
    <div className="bg-gray-100 rounded-lg p-4 h-full overflow-y-auto">
      <div className="text-xs text-muted-foreground uppercase tracking-wide mb-3 flex items-center gap-2">
        <Eye className="w-3 h-3" /> Thank You Preview
      </div>
      <div 
        className="bg-gray-50 rounded-xl shadow-sm mx-auto max-w-[320px] overflow-hidden"
        style={{ fontSize: '12px' }}
      >
        <div className="bg-white rounded-t-xl p-4 text-center border-b border-gray-100">
          {form.logoUrl ? (
            <img src={form.logoUrl} alt="Logo" className="h-10 object-contain mx-auto mb-2" />
          ) : (
            <div className="w-10 h-10 bg-gray-200 rounded-full mx-auto mb-2 flex items-center justify-center">
              <span className="text-gray-400 text-xs">Logo</span>
            </div>
          )}
          {form.brandName && (
            <p className="text-gray-500 text-sm mb-2">{form.brandName}</p>
          )}
          <h3 className="font-bold text-gray-900 text-sm mb-2">
            {form.thankYouHeadline || "One of our representatives will contact you ASAP!"}
          </h3>
          <p className="text-gray-600 text-xs mb-2">
            {form.thankYouMessage || "Keep an eye out for a text!"}
          </p>
          <p className="text-gray-600 text-xs">
            Prefer to call us now? Click below.👇
          </p>
          <hr className="border-gray-200 my-3" />
          <div className="flex items-center justify-center gap-1 text-[10px] text-gray-500">
            <span className="text-blue-500">ℹ</span>
            You successfully submitted your responses.
          </div>
        </div>
        
        {form.thankYouButtonUrl && (
          <div className="p-4">
            <button 
              className="w-full h-10 rounded-lg text-white font-bold text-xs flex items-center justify-center gap-1"
              style={{ backgroundColor: primaryColor }}
            >
              📞 {form.thankYouButtonText || "CALL NOW"}
            </button>
          </div>
        )}
        
        {form.trackingCode && (
          <div className="px-4 pb-4">
            <p className="text-[10px] text-gray-400 text-center">Script Added!</p>
          </div>
        )}
      </div>
    </div>
  );
}

function LivePreview({ form, elements }: { form: Partial<Form>; elements: FormElement[] }) {
  const primaryColor = form.primaryColor || form.buttonColor || "#16a34a";
  
  return (
    <div className="bg-gray-100 rounded-lg p-4 h-full overflow-y-auto">
      <div className="text-xs text-muted-foreground uppercase tracking-wide mb-3 flex items-center gap-2">
        <Eye className="w-3 h-3" /> Live Preview
      </div>
      <div 
        className="bg-gray-50 rounded-xl shadow-sm mx-auto max-w-[320px] overflow-hidden"
        style={{ fontSize: '12px' }}
      >
        <div className="bg-white rounded-t-xl p-4 text-center border-b border-gray-100">
          {form.logoUrl ? (
            <img src={form.logoUrl} alt="Logo" className="h-10 object-contain mx-auto mb-2" />
          ) : (
            <div className="w-10 h-10 bg-gray-200 rounded-full mx-auto mb-2 flex items-center justify-center">
              <span className="text-gray-400 text-xs">Logo</span>
            </div>
          )}
          {form.brandName && (
            <p className="text-gray-500 text-sm mb-1">{form.brandName}</p>
          )}
          <h3 className="font-bold text-gray-900 text-base">
            ✅ {form.headline || "Get A Free Quote!"}
          </h3>
          {form.subheadline && (
            <p className="text-gray-500 text-xs mt-1">📍 {form.subheadline}</p>
          )}
        </div>
        
        <div className="p-4 space-y-3">
          {elements.length === 0 ? (
            <div className="text-center py-4 text-gray-400 text-xs">
              Add fields to see preview
            </div>
          ) : (
            elements.map((element) => (
              <div key={element.id} className="space-y-1">
                <label className="text-gray-700 text-xs font-medium block">
                  {element.label} {element.isRequired && <span className="text-red-500">*</span>}
                </label>
                {element.elementType === "details" ? (
                  <div className="h-16 bg-white border border-gray-200 rounded-lg" />
                ) : element.elementType === "service_request" ? (
                  <div className="h-9 bg-white border border-gray-200 rounded-lg flex items-center px-2 text-gray-400 text-xs">
                    {element.placeholder || "Select..."}
                  </div>
                ) : (
                  <div className="h-9 bg-white border border-gray-200 rounded-lg flex items-center px-2 text-gray-400 text-xs">
                    {element.placeholder || element.label}
                  </div>
                )}
                {element.elementType === "phone" && (
                  <p className="text-gray-400 text-[10px] flex items-center gap-1">
                    <Lock className="w-2 h-2" /> No spam
                  </p>
                )}
              </div>
            ))
          )}
          
          <button 
            className="w-full h-10 rounded-lg text-white font-bold text-sm mt-3"
            style={{ backgroundColor: primaryColor }}
          >
            {form.buttonText || "GET MY QUOTE"} 🏠
          </button>
          
          <p className="text-center text-[10px] text-gray-400 mt-2">
            We'll text you shortly 📱
          </p>
        </div>
      </div>
    </div>
  );
}

export default function FormBuilder() {
  const params = useParams();
  const [, navigate] = useLocation();
  const formId = params.id as string;
  const queryClient = useQueryClient();
  const { getPublicFormUrl, publicFormDomain } = useDomain();

  const [formData, setFormData] = useState<Partial<Form>>({});
  const [localElements, setLocalElements] = useState<FormElement[]>([]);
  const [hasChanges, setHasChanges] = useState(false);
  const [isSaving, setIsSaving] = useState(false);

  const sensors = useSensors(
    useSensor(PointerSensor, {
      activationConstraint: {
        distance: 8,
      },
    }),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    })
  );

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

  const { data: clients = [] } = useQuery({
    queryKey: ["clients"],
    queryFn: () => getAllClients(),
  });

  useEffect(() => {
    if (form && !hasChanges) {
      setFormData(form);
    }
  }, [form, hasChanges]);

  useEffect(() => {
    setLocalElements(elements);
  }, [elements]);

  const updateFormMutation = useMutation({
    mutationFn: (data: Partial<Form>) => updateForm(formId, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["form", formId] });
      queryClient.invalidateQueries({ queryKey: ["forms"] });
      queryClient.invalidateQueries({ queryKey: ["publicForm", form?.slug] });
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

  const reorderMutation = useMutation({
    mutationFn: (orderedIds: string[]) => reorderFormElements(formId, orderedIds),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["formElements", formId] });
    },
  });

  const handleUpdateForm = (updates: Partial<Form>) => {
    setFormData(prev => ({ ...prev, ...updates }));
    setHasChanges(true);
  };

  const handleSave = async () => {
    if (!formData.source) {
      toast({ 
        title: "Source Required", 
        description: "Please select a Lead Source in the Integrations tab before publishing.", 
        variant: "destructive" 
      });
      return;
    }
    const priceNum = parseFloat(formData.leadPrice || "0");
    if (!formData.leadPrice || isNaN(priceNum) || priceNum <= 0) {
      toast({ 
        title: "Lead Price Required", 
        description: "Please set a valid Lead Price (greater than 0) in the Integrations tab before publishing.", 
        variant: "destructive" 
      });
      return;
    }
    setIsSaving(true);
    try {
      const { id, createdAt, updatedAt, visits, submissions, ...updateData } = formData as Form;
      await updateFormMutation.mutateAsync(updateData);
      setHasChanges(false);
      toast({ 
        title: "Changes Published", 
        description: "Your form is now live with the latest changes." 
      });
    } catch (error) {
      console.error("Save error:", error);
      toast({ 
        title: "Error", 
        description: "Failed to save form. Please try again.", 
        variant: "destructive" 
      });
    } finally {
      setIsSaving(false);
    }
  };

  const handleAddElement = (type: string) => {
    const elementType = ELEMENT_TYPES.find(t => t.type === type);
    createElementMutation.mutate({
      elementType: type,
      label: elementType?.label || "New Field",
      placeholder: "",
      isRequired: false,
      position: localElements.length,
    });
  };

  const handleElementUpdate = (id: string, data: Partial<FormElement>) => {
    setLocalElements(prev => prev.map(el => el.id === id ? { ...el, ...data } : el));
    updateElementMutation.mutate({ id, data });
  };

  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;
    
    if (over && active.id !== over.id) {
      setLocalElements((items) => {
        const oldIndex = items.findIndex((item) => item.id === active.id);
        const newIndex = items.findIndex((item) => item.id === over.id);
        const newItems = arrayMove(items, oldIndex, newIndex);
        
        const orderedIds = newItems.map(item => item.id);
        reorderMutation.mutate(orderedIds);
        
        return newItems;
      });
    }
  };

  if (formLoading || !form) {
    return (
      <DashboardLayout>
        <div className="flex items-center justify-center h-64">
          <Loader2 className="w-6 h-6 animate-spin text-primary" />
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
              disabled={isSaving}
              data-testid="button-save"
              className={hasChanges ? "bg-green-600 hover:bg-green-700" : ""}
            >
              {isSaving ? (
                <Loader2 className="w-4 h-4 mr-2 animate-spin" />
              ) : (
                <Save className="w-4 h-4 mr-2" />
              )}
              {hasChanges ? "Save & Publish" : "Save Changes"}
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

            <TabsContent value="fields" className="flex-1 mt-4 overflow-hidden">
              <div className="grid gap-6 lg:grid-cols-3 h-full">
                <div className="lg:col-span-2 space-y-3 overflow-y-auto pr-2">
                  <h3 className="font-semibold text-sm text-muted-foreground uppercase tracking-wide">Form Fields</h3>
                  <DndContext
                    sensors={sensors}
                    collisionDetection={closestCenter}
                    onDragEnd={handleDragEnd}
                  >
                    <SortableContext
                      items={localElements.map(e => e.id)}
                      strategy={verticalListSortingStrategy}
                    >
                      {localElements.map((element) => (
                        <SortableElementEditor
                          key={element.id}
                          element={element}
                          formId={formId}
                          onUpdate={handleElementUpdate}
                          onDelete={(id) => deleteElementMutation.mutate(id)}
                        />
                      ))}
                    </SortableContext>
                  </DndContext>
                  {localElements.length === 0 && (
                    <Card className="border-dashed">
                      <CardContent className="py-12 text-center text-muted-foreground">
                        <FileText className="w-12 h-12 mx-auto mb-4 opacity-20" />
                        <p>No fields yet. Add fields from the panel on the right.</p>
                      </CardContent>
                    </Card>
                  )}
                </div>

                <div className="space-y-4 flex flex-col h-full">
                  <div>
                    <h3 className="font-semibold text-sm text-muted-foreground uppercase tracking-wide mb-3">Add Field</h3>
                    <div className="grid gap-2">
                      {ELEMENT_TYPES.map((type) => {
                        const Icon = type.icon;
                        return (
                          <Button
                            key={type.type}
                            variant="outline"
                            className="justify-start h-auto py-2 px-3"
                            onClick={() => handleAddElement(type.type)}
                            data-testid={`button-add-${type.type}`}
                          >
                            <div className="w-7 h-7 rounded bg-primary/10 flex items-center justify-center mr-2">
                              <Icon className="w-3.5 h-3.5 text-primary" />
                            </div>
                            <div className="text-left">
                              <div className="font-medium text-sm">{type.label}</div>
                            </div>
                            <Plus className="w-4 h-4 ml-auto text-muted-foreground" />
                          </Button>
                        );
                      })}
                    </div>
                  </div>
                  
                  <div className="flex-1 mt-4 min-h-[300px]">
                    <LivePreview form={formData} elements={localElements} />
                  </div>
                </div>
              </div>
            </TabsContent>

            <TabsContent value="branding" className="flex-1 mt-4 overflow-y-auto">
              <div className="grid gap-6 lg:grid-cols-2">
                <div className="space-y-6">
                  <Card>
                    <CardHeader>
                      <CardTitle className="text-base">Brand Settings</CardTitle>
                      <CardDescription>Customize how your form looks to visitors</CardDescription>
                    </CardHeader>
                    <CardContent className="space-y-4">
                      <div>
                        <Label>Brand Name</Label>
                        <Input 
                          value={formData.brandName || ""} 
                          onChange={(e) => handleUpdateForm({ brandName: e.target.value })}
                          placeholder="Local Home Pros"
                          className="mt-1"
                          data-testid="input-brand-name"
                        />
                      </div>
                      <div>
                        <Label>Headline</Label>
                        <Input 
                          value={formData.headline || ""} 
                          onChange={(e) => handleUpdateForm({ headline: e.target.value })}
                          placeholder="Get A Free Quote!"
                          className="mt-1"
                          data-testid="input-headline"
                        />
                      </div>
                      <div>
                        <Label>Subheadline</Label>
                        <Input 
                          value={formData.subheadline || ""} 
                          onChange={(e) => handleUpdateForm({ subheadline: e.target.value })}
                          placeholder="Proudly Serving Southeast Florida"
                          className="mt-1"
                          data-testid="input-subheadline"
                        />
                      </div>
                      <div>
                        <Label>Button Text</Label>
                        <Input 
                          value={formData.buttonText || ""} 
                          onChange={(e) => handleUpdateForm({ buttonText: e.target.value })}
                          placeholder="GET MY QUOTE"
                          className="mt-1"
                          data-testid="input-button-text"
                        />
                      </div>
                      <div>
                        <Label>Logo</Label>
                        <div className="mt-1">
                          <LogoUploader
                            currentLogo={formData.logoUrl?.startsWith("/objects/") ? formData.logoUrl : null}
                            legacyLogoUrl={formData.logoUrl && !formData.logoUrl.startsWith("/objects/") ? formData.logoUrl : null}
                            onLogoChange={(logoPath) => handleUpdateForm({ logoUrl: logoPath || "" })}
                          />
                        </div>
                      </div>
                      <div>
                        <Label>Primary Button Color</Label>
                        <div className="flex gap-2 mt-1">
                          <Input 
                            type="color"
                            value={formData.primaryColor || "#16a34a"} 
                            onChange={(e) => handleUpdateForm({ primaryColor: e.target.value })}
                            className="w-12 h-10 p-1"
                            data-testid="input-primary-color"
                          />
                          <Input 
                            value={formData.primaryColor || "#16a34a"} 
                            onChange={(e) => handleUpdateForm({ primaryColor: e.target.value })}
                            placeholder="#16a34a"
                            className="flex-1"
                          />
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                </div>
                
                <div>
                  <LivePreview form={formData} elements={localElements} />
                </div>
              </div>
            </TabsContent>

            <TabsContent value="thankyou" className="flex-1 mt-4 overflow-y-auto">
              <div className="grid gap-6 lg:grid-cols-2">
                <div className="space-y-6">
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
                          placeholder="One of our representatives will contact you ASAP!"
                          className="mt-1"
                          data-testid="input-thankyou-headline"
                        />
                      </div>
                      <div>
                        <Label>Message</Label>
                        <Textarea 
                          value={formData.thankYouMessage || ""} 
                          onChange={(e) => handleUpdateForm({ thankYouMessage: e.target.value })}
                          placeholder="Keep an eye out for a text!"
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
                          placeholder="CALL NOW"
                          className="mt-1"
                          data-testid="input-thankyou-button-text"
                        />
                      </div>
                      <div>
                        <Label>Button URL (phone number or website)</Label>
                        <Input 
                          value={formData.thankYouButtonUrl || ""} 
                          onChange={(e) => handleUpdateForm({ thankYouButtonUrl: e.target.value })}
                          placeholder="tel:+15551234567"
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
                          placeholder={`<!-- Facebook Pixel -->\nfbq('track', 'Lead');\n\n<!-- TikTok Pixel -->\nttq.track('CompleteRegistration');`}
                          className="mt-1 font-mono text-xs min-h-[150px]"
                          data-testid="input-tracking-code"
                        />
                      </div>
                    </CardContent>
                  </Card>
                </div>
                
                <div>
                  <ThankYouPreview form={formData} />
                </div>
              </div>
            </TabsContent>

            <TabsContent value="integrations" className="flex-1 mt-4 overflow-y-auto">
              <div className="max-w-2xl space-y-6">
                <Card>
                  <CardHeader>
                    <CardTitle className="text-base flex items-center gap-2">
                      <Building2 className="w-4 h-4" /> Client Assignment
                    </CardTitle>
                    <CardDescription>Link this form to a client. All submissions will create leads for this client.</CardDescription>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    <div>
                      <Label>Assigned Client</Label>
                      <Select 
                        value={formData.clientId || "none"} 
                        onValueChange={(value) => handleUpdateForm({ clientId: value === "none" ? null : value })}
                      >
                        <SelectTrigger className="mt-1" data-testid="select-client">
                          <SelectValue placeholder="Select a client" />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="none">No client assigned</SelectItem>
                          {clients.map((client) => (
                            <SelectItem key={client.id} value={client.id}>
                              {client.company} ({client.name})
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                      <p className="text-xs text-muted-foreground mt-2">
                        {formData.clientId 
                          ? "Form submissions will automatically create leads for this client."
                          : "Select a client to automatically create leads from form submissions."}
                      </p>
                    </div>
                  </CardContent>
                </Card>

                <Card>
                  <CardHeader>
                    <CardTitle className="text-base flex items-center gap-2">
                      <Sparkles className="w-4 h-4" /> Lead Source & Pricing
                    </CardTitle>
                    <CardDescription>Required settings for lead tracking and billing</CardDescription>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    <div>
                      <Label>Lead Source <span className="text-red-500">*</span></Label>
                      <Select 
                        value={formData.source || ""} 
                        onValueChange={(value) => handleUpdateForm({ source: value })}
                      >
                        <SelectTrigger className={`mt-1 ${!formData.source ? 'border-amber-500' : ''}`} data-testid="select-source">
                          <SelectValue placeholder="Select traffic source" />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="Google">Google</SelectItem>
                          <SelectItem value="Facebook">Facebook</SelectItem>
                          <SelectItem value="TikTok">TikTok</SelectItem>
                          <SelectItem value="YouTube">YouTube</SelectItem>
                          <SelectItem value="Other">Other</SelectItem>
                        </SelectContent>
                      </Select>
                      <p className="text-xs text-muted-foreground mt-2">
                        Where does traffic for this form come from? Required before publishing.
                      </p>
                    </div>
                    <div>
                      <Label>Lead Price {!formData.isMarketRate && <span className="text-red-500">*</span>}</Label>
                      <div className="relative mt-1">
                        <span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground">$</span>
                        <Input 
                          type="number"
                          min="0"
                          step="0.01"
                          value={formData.isMarketRate ? "" : (formData.leadPrice || "")} 
                          onChange={(e) => handleUpdateForm({ leadPrice: e.target.value })}
                          placeholder={formData.isMarketRate ? "Market rate" : "0.00"}
                          disabled={formData.isMarketRate}
                          className={`pl-7 ${formData.isMarketRate ? 'opacity-50' : (!formData.leadPrice ? 'border-amber-500' : '')}`}
                          data-testid="input-lead-price"
                        />
                      </div>
                      <p className="text-xs text-muted-foreground mt-2">
                        Price charged per lead from this form. Required before publishing.
                      </p>
                    </div>
                    <div className="flex items-center justify-between py-2 border-t border-border mt-2 pt-4">
                      <div className="space-y-0.5">
                        <Label htmlFor="form-market-rate-toggle" className="text-sm font-medium">Market Lead Rate</Label>
                        <p className="text-xs text-muted-foreground">Lead prices are dependent on market rates and are calculated within 24 hours of delivery.</p>
                      </div>
                      <Switch
                        id="form-market-rate-toggle"
                        checked={formData.isMarketRate || false}
                        onCheckedChange={(checked) => handleUpdateForm({ isMarketRate: checked })}
                        data-testid="switch-form-market-rate"
                      />
                    </div>
                  </CardContent>
                </Card>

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
                    {formData.webhookUrl && (
                      <TestWebhookButton formId={formId} />
                    )}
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
                        <span className="text-sm text-muted-foreground">/f/</span>
                        <Input 
                          value={formData.slug || ""} 
                          onChange={(e) => handleUpdateForm({ slug: e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, '-') })}
                          className="flex-1"
                          data-testid="input-form-slug"
                        />
                      </div>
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
