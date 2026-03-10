import { useState, useEffect, useCallback } from "react";
import { useLocation } from "wouter";
import { DashboardLayout } from "@/components/layout/DashboardLayout";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { 
  Table, 
  TableBody, 
  TableCell, 
  TableHead, 
  TableHeader, 
  TableRow 
} from "@/components/ui/table";
import { Plus, Copy, Settings, Clock, CheckCircle2, XCircle, User, Globe, Trash2, Files, Eye, Link2, Power, PowerOff, Loader2, ChevronDown, ChevronRight, Search, Calendar, Phone, Mail, Briefcase, MessageSquare, Pen, Monitor } from "lucide-react";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { getAllClientSubmissions, getAllForms, updateClientSubmissionStatus, createForm, approveClientSubmission, deleteForm, duplicateForm, getAllClients, getAllExternalIntegrations, createExternalIntegration, updateExternalIntegration, deleteExternalIntegration, getExternalIntegrationById, saveFieldMapping, getAppSetting, setAppSetting, getAllDemoRequests, searchDemoRequests, deleteDemoRequest, getAllInternalLandingPages, createInternalLandingPage, updateInternalLandingPage, deleteInternalLandingPage } from "@/lib/api";
import type { ExternalIntegration, ClientSubmission } from "@shared/schema";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { format } from "date-fns";
import { toast } from "@/hooks/use-toast";
import { useDomain } from "@/hooks/use-domain";

export default function DashboardCreate() {
  const [, navigate] = useLocation();
  const queryClient = useQueryClient();
  const { getPublicFormUrl, publicFormDomain } = useDomain();
  const [newFormName, setNewFormName] = useState("");
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [formToDelete, setFormToDelete] = useState<{ id: string; name: string } | null>(null);
  const [isIntegrationDialogOpen, setIsIntegrationDialogOpen] = useState(false);
  const [newIntegration, setNewIntegration] = useState({ name: "", platform: "Facebook", clientId: "", leadPrice: "50", isMarketRate: false });
  const [integrationToDelete, setIntegrationToDelete] = useState<{ id: string; name: string } | null>(null);
  const [configuringIntegration, setConfiguringIntegration] = useState<ExternalIntegration | null>(null);
  const [isListening, setIsListening] = useState(false);
  const [testPayload, setTestPayload] = useState<Record<string, any> | null>(null);
  const [fieldMapping, setFieldMapping] = useState<Record<string, string>>({ name: "", phone: "", zip: "", service: "", firstName: "", lastName: "" });
  const [showRawJson, setShowRawJson] = useState(false);
  const [redirectUrl, setRedirectUrl] = useState("");
  const [redirectUrlError, setRedirectUrlError] = useState("");
  const [redirectUrlSaved, setRedirectUrlSaved] = useState(false);
  const [viewingSubmissionSignature, setViewingSubmissionSignature] = useState<ClientSubmission | null>(null);

  const { data: submissions = [] } = useQuery({
    queryKey: ["clientSubmissions"],
    queryFn: getAllClientSubmissions,
  });

  const { data: forms = [] } = useQuery({
    queryKey: ["forms"],
    queryFn: getAllForms,
  });

  const { data: clients = [] } = useQuery({
    queryKey: ["clients"],
    queryFn: getAllClients,
  });

  const { data: integrations = [] } = useQuery({
    queryKey: ["externalIntegrations"],
    queryFn: getAllExternalIntegrations,
  });

  const { data: internalLandingPages = [] } = useQuery({
    queryKey: ["internalLandingPages"],
    queryFn: getAllInternalLandingPages,
  });

  const { data: savedRedirectUrl } = useQuery({
    queryKey: ["appSetting", "onboarding_redirect_url"],
    queryFn: () => getAppSetting("onboarding_redirect_url"),
  });

  // Sync local state with fetched redirect URL
  useEffect(() => {
    if (savedRedirectUrl !== undefined && savedRedirectUrl !== null) {
      setRedirectUrl(savedRedirectUrl);
    }
  }, [savedRedirectUrl]);

  const saveRedirectUrlMutation = useMutation({
    mutationFn: (url: string) => setAppSetting("onboarding_redirect_url", url),
    onSuccess: () => {
      setRedirectUrlSaved(true);
      setTimeout(() => setRedirectUrlSaved(false), 2000);
      queryClient.invalidateQueries({ queryKey: ["appSetting", "onboarding_redirect_url"] });
      toast({ title: "Saved", description: "Redirect URL updated successfully." });
    },
    onError: (error: any) => {
      toast({ title: "Error", description: error?.message || "Failed to save redirect URL.", variant: "destructive" });
    },
  });

  const handleSaveRedirectUrl = () => {
    setRedirectUrlError("");
    if (redirectUrl.trim() && !redirectUrl.match(/^https?:\/\/.+/)) {
      setRedirectUrlError("URL must start with http:// or https://");
      return;
    }
    saveRedirectUrlMutation.mutate(redirectUrl.trim());
  };

  const updateStatusMutation = useMutation({
    mutationFn: ({ id, status }: { id: string; status: string }) => updateClientSubmissionStatus(id, status),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["clientSubmissions"] });
    },
  });

  const approveMutation = useMutation({
    mutationFn: (id: string) => approveClientSubmission(id),
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ["clientSubmissions"] });
      queryClient.invalidateQueries({ queryKey: ["clients"] });
      toast({ 
        title: "Client Approved", 
        description: `${data.client.company} is now active and can receive leads.` 
      });
    },
    onError: () => {
      toast({ 
        title: "Error", 
        description: "Failed to approve client.", 
        variant: "destructive" 
      });
    },
  });

  const createFormMutation = useMutation({
    mutationFn: (data: { name: string; slug: string }) => createForm(data),
    onSuccess: (form) => {
      queryClient.invalidateQueries({ queryKey: ["forms"] });
      setIsDialogOpen(false);
      setNewFormName("");
      navigate(`/dashboard/create/form/${form.id}`);
    },
    onError: () => {
      toast({ title: "Error", description: "Failed to create form.", variant: "destructive" });
    },
  });

  const deleteFormMutation = useMutation({
    mutationFn: (id: string) => deleteForm(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["forms"] });
      setFormToDelete(null);
      toast({ title: "Form Deleted", description: "The form has been permanently deleted." });
    },
    onError: () => {
      toast({ title: "Error", description: "Failed to delete form.", variant: "destructive" });
    },
  });

  const duplicateFormMutation = useMutation({
    mutationFn: (id: string) => duplicateForm(id),
    onSuccess: (newForm) => {
      queryClient.invalidateQueries({ queryKey: ["forms"] });
      toast({ title: "Form Duplicated", description: `Created "${newForm.name}"` });
      navigate(`/dashboard/create/form/${newForm.id}`);
    },
    onError: () => {
      toast({ title: "Error", description: "Failed to duplicate form.", variant: "destructive" });
    },
  });

  const createIntegrationMutation = useMutation({
    mutationFn: (data: { name: string; platform: string; clientId: string; leadPrice: string; webhookToken: string; isMarketRate: boolean }) => 
      createExternalIntegration(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["externalIntegrations"] });
      setIsIntegrationDialogOpen(false);
      setNewIntegration({ name: "", platform: "Facebook", clientId: "", leadPrice: "50", isMarketRate: false });
      toast({ title: "Integration Created", description: "External lead integration is now active." });
    },
    onError: () => {
      toast({ title: "Error", description: "Failed to create integration.", variant: "destructive" });
    },
  });

  const toggleIntegrationMutation = useMutation({
    mutationFn: ({ id, isActive }: { id: string; isActive: boolean }) => 
      updateExternalIntegration(id, { isActive }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["externalIntegrations"] });
    },
  });

  const updateIntegrationClientMutation = useMutation({
    mutationFn: ({ id, clientId }: { id: string; clientId: string }) => 
      updateExternalIntegration(id, { clientId }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["externalIntegrations"] });
      toast({ title: "Client Updated", description: "Leads from this integration will now go to the new client." });
    },
    onError: () => {
      toast({ title: "Error", description: "Failed to update client.", variant: "destructive" });
    },
  });

  const deleteIntegrationMutation = useMutation({
    mutationFn: (id: string) => deleteExternalIntegration(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["externalIntegrations"] });
      setIntegrationToDelete(null);
      toast({ title: "Integration Deleted", description: "The integration has been removed." });
    },
    onError: () => {
      toast({ title: "Error", description: "Failed to delete integration.", variant: "destructive" });
    },
  });

  const saveFieldMappingMutation = useMutation({
    mutationFn: ({ id, mapping }: { id: string; mapping: Record<string, string> }) => 
      saveFieldMapping(id, mapping),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["externalIntegrations"] });
      setConfiguringIntegration(null);
      toast({ title: "Mapping Saved", description: "Field mapping has been saved and will be applied to incoming webhooks." });
    },
    onError: () => {
      toast({ title: "Error", description: "Failed to save field mapping.", variant: "destructive" });
    },
  });

  // Internal Landing Pages mutations
  const [isLandingPageDialogOpen, setIsLandingPageDialogOpen] = useState(false);
  const [newLandingPageName, setNewLandingPageName] = useState("");
  const [landingPageToDelete, setLandingPageToDelete] = useState<{ id: string; name: string } | null>(null);

  const createLandingPageMutation = useMutation({
    mutationFn: (data: { name: string; slug: string }) => createInternalLandingPage(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["internalLandingPages"] });
      setIsLandingPageDialogOpen(false);
      setNewLandingPageName("");
      toast({ title: "Landing Page Created", description: "You can now edit the page settings." });
    },
    onError: (error: Error) => {
      toast({ title: "Error", description: error.message || "Failed to create landing page.", variant: "destructive" });
    },
  });

  const toggleLandingPageMutation = useMutation({
    mutationFn: ({ id, status }: { id: string; status: string }) => updateInternalLandingPage(id, { status }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["internalLandingPages"] });
    },
  });

  const deleteLandingPageMutation = useMutation({
    mutationFn: (id: string) => deleteInternalLandingPage(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["internalLandingPages"] });
      setLandingPageToDelete(null);
      toast({ title: "Landing Page Deleted", description: "The landing page has been removed." });
    },
    onError: () => {
      toast({ title: "Error", description: "Failed to delete landing page.", variant: "destructive" });
    },
  });

  const handleCreateLandingPage = () => {
    if (!newLandingPageName.trim()) return;
    const slug = newLandingPageName.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');
    createLandingPageMutation.mutate({ name: newLandingPageName, slug });
  };

  const openConfigureModal = useCallback((integration: ExternalIntegration) => {
    setConfiguringIntegration(integration);
    setIsListening(false);
    setShowRawJson(false);
    if (integration.testPayload) {
      try {
        setTestPayload(JSON.parse(integration.testPayload));
      } catch {
        setTestPayload(null);
      }
    } else {
      setTestPayload(null);
    }
    if (integration.fieldMapping) {
      try {
        setFieldMapping(JSON.parse(integration.fieldMapping));
      } catch {
        setFieldMapping({ name: "", phone: "", zip: "", service: "", firstName: "", lastName: "" });
      }
    } else {
      setFieldMapping({ name: "", phone: "", zip: "", service: "", firstName: "", lastName: "" });
    }
  }, []);

  useEffect(() => {
    if (!isListening || !configuringIntegration) return;
    
    const pollInterval = setInterval(async () => {
      try {
        const updated = await getExternalIntegrationById(configuringIntegration.id);
        if (updated.lastTestAt && (!configuringIntegration.lastTestAt || new Date(updated.lastTestAt) > new Date(configuringIntegration.lastTestAt))) {
          setIsListening(false);
          setConfiguringIntegration(updated);
          if (updated.testPayload) {
            try {
              setTestPayload(JSON.parse(updated.testPayload));
            } catch {
              setTestPayload(null);
            }
          }
          toast({ title: "Webhook Captured!", description: "Test webhook received. You can now map the fields." });
        }
      } catch (error) {
        console.error("Polling error:", error);
      }
    }, 2000);

    return () => clearInterval(pollInterval);
  }, [isListening, configuringIntegration]);

  const getAllKeys = useCallback((obj: Record<string, any>, prefix = ""): string[] => {
    const keys: string[] = [];
    for (const key in obj) {
      const fullKey = prefix ? `${prefix}.${key}` : key;
      keys.push(fullKey);
      if (obj[key] && typeof obj[key] === "object" && !Array.isArray(obj[key])) {
        keys.push(...getAllKeys(obj[key], fullKey));
      }
    }
    return keys;
  }, []);

  const getTestWebhookUrl = (token: string) => {
    const host = window.location.origin;
    return `${host}/api/external-leads/${token}?test=true`;
  };

  const copyTestWebhookUrl = (token: string) => {
    navigator.clipboard.writeText(getTestWebhookUrl(token));
    toast({ title: "Copied", description: "Test webhook URL copied to clipboard." });
  };

  const hasRequiredFields = () => {
    return (fieldMapping.name || (fieldMapping.firstName && fieldMapping.lastName)) && fieldMapping.phone;
  };

  const handleCreateIntegration = () => {
    if (!newIntegration.name.trim() || !newIntegration.clientId) return;
    const webhookToken = crypto.randomUUID();
    createIntegrationMutation.mutate({ ...newIntegration, webhookToken });
  };

  const getWebhookUrl = (token: string) => {
    const host = window.location.origin;
    return `${host}/api/external-leads/${token}`;
  };

  const copyWebhookUrl = (token: string) => {
    navigator.clipboard.writeText(getWebhookUrl(token));
    toast({ title: "Copied", description: "Webhook URL copied to clipboard." });
  };

  const getClientName = (clientId: string) => {
    const client = clients.find(c => c.id === clientId);
    return client?.company || "Unknown";
  };

  const handleCreateForm = () => {
    if (!newFormName.trim()) return;
    const slug = newFormName.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');
    createFormMutation.mutate({ name: newFormName, slug });
  };

  const copyFormLink = (slug: string) => {
    const url = getPublicFormUrl(slug);
    navigator.clipboard.writeText(url);
    toast({ title: "Copied", description: "Public form URL copied to clipboard." });
  };

  const getStatusBadge = (status: string) => {
    switch (status) {
      case "pending":
        return <Badge variant="outline" className="bg-yellow-500/10 text-yellow-500 border-yellow-500/20"><Clock className="w-3 h-3 mr-1" /> Pending</Badge>;
      case "approved":
        return <Badge variant="outline" className="bg-green-500/10 text-green-500 border-green-500/20"><CheckCircle2 className="w-3 h-3 mr-1" /> Approved</Badge>;
      case "rejected":
        return <Badge variant="outline" className="bg-red-500/10 text-red-500 border-red-500/20"><XCircle className="w-3 h-3 mr-1" /> Rejected</Badge>;
      default:
        return <Badge variant="outline">{status}</Badge>;
    }
  };

  return (
    <DashboardLayout>
      <div className="flex flex-col gap-6">
        <div>
          <h2 className="text-3xl font-bold tracking-tight">Create & Build</h2>
          <p className="text-muted-foreground mt-1">Manage clients and lead capture forms.</p>
        </div>

        <Tabs defaultValue="clients" className="space-y-4">
          <TabsList>
            <TabsTrigger value="clients" data-testid="tab-clients">
              Client Onboarding
              {submissions.filter(s => s.status === "pending").length > 0 && (
                <span className="ml-2 bg-primary text-primary-foreground text-xs px-2 py-0.5 rounded-full">
                  {submissions.filter(s => s.status === "pending").length}
                </span>
              )}
            </TabsTrigger>
            <TabsTrigger value="forms" data-testid="tab-forms">Form Builder</TabsTrigger>
            <TabsTrigger value="integrations" data-testid="tab-integrations">
              <Link2 className="w-4 h-4 mr-1" />
              External Leads
            </TabsTrigger>
            <TabsTrigger value="landing-pages" data-testid="tab-landing-pages">
              <Globe className="w-4 h-4 mr-1" />
              Internal Landing Pages
            </TabsTrigger>
          </TabsList>

          <TabsContent value="clients" className="space-y-4">
            {/* Onboarding Form Link */}
            <Card className="bg-primary/5 border-primary/20">
              <CardContent className="pt-6 space-y-4">
                <div className="flex items-center justify-between">
                  <div>
                    <h3 className="font-semibold">Client Onboarding Form</h3>
                    <p className="text-sm text-muted-foreground">Share this link with new clients to complete their onboarding</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <code className="text-xs bg-background/50 px-3 py-1 rounded font-mono">/f/client-onboarding</code>
                    <a href="/f/client-onboarding" target="_blank" rel="noopener noreferrer">
                      <Button size="sm" variant="outline" data-testid="button-view-onboarding-form">
                        <Eye className="w-3 h-3 mr-2" /> Preview
                      </Button>
                    </a>
                  </div>
                </div>
                
                {/* Redirect URL Setting */}
                <div className="border-t border-primary/10 pt-4">
                  <Label htmlFor="redirectUrl" className="text-sm font-medium">Post-Onboarding Redirect URL</Label>
                  <p className="text-xs text-muted-foreground mb-2">After completing onboarding, users will be redirected to this URL. Leave empty to disable.</p>
                  <div className="flex gap-2">
                    <Input
                      id="redirectUrl"
                      placeholder="https://example.com/payment"
                      value={redirectUrl}
                      onChange={(e) => {
                        setRedirectUrl(e.target.value);
                        setRedirectUrlError("");
                      }}
                      className={`flex-1 ${redirectUrlError ? "border-red-500" : ""}`}
                      data-testid="input-redirect-url"
                    />
                    <Button 
                      onClick={handleSaveRedirectUrl}
                      disabled={saveRedirectUrlMutation.isPending}
                      size="sm"
                      data-testid="button-save-redirect-url"
                    >
                      {saveRedirectUrlMutation.isPending ? (
                        <Loader2 className="w-4 h-4 animate-spin" />
                      ) : redirectUrlSaved ? (
                        <CheckCircle2 className="w-4 h-4 text-green-500" />
                      ) : (
                        "Save"
                      )}
                    </Button>
                  </div>
                  {redirectUrlError && <p className="text-xs text-red-500 mt-1">{redirectUrlError}</p>}
                </div>
              </CardContent>
            </Card>

            {/* Book a Demo Form Card */}
            <DemoFormCard />

            {/* Submissions List */}
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <User className="w-5 h-5" />
                  Client Applications
                </CardTitle>
                <CardDescription>Review and manage incoming client onboarding submissions.</CardDescription>
              </CardHeader>
              <CardContent>
                {submissions.length === 0 ? (
                  <div className="text-center py-12 text-muted-foreground">
                    <User className="w-12 h-12 mx-auto mb-4 opacity-20" />
                    <p>No client applications yet.</p>
                    <p className="text-sm mt-1">Share the onboarding form link with potential clients.</p>
                  </div>
                ) : (
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Name</TableHead>
                        <TableHead>Contact</TableHead>
                        <TableHead>Location</TableHead>
                        <TableHead>Services</TableHead>
                        <TableHead>Status</TableHead>
                        <TableHead>Date</TableHead>
                        <TableHead className="text-right">Actions</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {submissions.map((submission) => (
                        <TableRow key={submission.id} data-testid={`row-submission-${submission.id}`}>
                          <TableCell>
                            <div className="font-medium" data-testid={`text-submission-name-${submission.id}`}>{submission.name}</div>
                            {submission.companyWebsite && (
                              <div className="text-xs text-muted-foreground">{submission.companyWebsite}</div>
                            )}
                          </TableCell>
                          <TableCell>
                            <div className="text-sm">{submission.phone}</div>
                            <div className="text-xs text-muted-foreground">{submission.email}</div>
                          </TableCell>
                          <TableCell>
                            <div className="text-sm max-w-[150px] truncate" title={submission.centralAddress}>
                              {submission.centralAddress}
                            </div>
                            <div className="text-xs text-muted-foreground">{submission.radius} mi radius</div>
                          </TableCell>
                          <TableCell>
                            <div className="text-sm max-w-[150px] truncate" title={submission.services}>
                              {submission.services}
                            </div>
                          </TableCell>
                          <TableCell>
                            {getStatusBadge(submission.status)}
                          </TableCell>
                          <TableCell className="font-mono text-xs text-muted-foreground">
                            {format(new Date(submission.createdAt), "MMM d, yyyy")}
                          </TableCell>
                          <TableCell className="text-right">
                            <div className="flex items-center justify-end gap-2">
                              <Button
                                size="sm"
                                variant="ghost"
                                onClick={() => setViewingSubmissionSignature(submission)}
                                data-testid={`button-view-signature-${submission.id}`}
                                title="View Signature"
                              >
                                <Pen className="w-3.5 h-3.5" />
                              </Button>
                              {submission.status === "pending" && (
                                <>
                                  <Button 
                                    size="sm" 
                                    variant="outline"
                                    className="text-green-500 border-green-500/20 hover:bg-green-500/10"
                                    onClick={() => approveMutation.mutate(submission.id)}
                                    disabled={approveMutation.isPending}
                                    data-testid={`button-approve-${submission.id}`}
                                  >
                                    <CheckCircle2 className="w-3 h-3 mr-1" /> Approve
                                  </Button>
                                  <Button 
                                    size="sm" 
                                    variant="outline"
                                    className="text-red-500 border-red-500/20 hover:bg-red-500/10"
                                    onClick={() => updateStatusMutation.mutate({ id: submission.id, status: "rejected" })}
                                    data-testid={`button-reject-${submission.id}`}
                                  >
                                    <XCircle className="w-3 h-3 mr-1" /> Reject
                                  </Button>
                                </>
                              )}
                            </div>
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                )}
              </CardContent>
            </Card>

            {/* Onboarding Signature Audit Dialog */}
            <Dialog open={!!viewingSubmissionSignature} onOpenChange={(open) => !open && setViewingSubmissionSignature(null)}>
              <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
                <DialogHeader>
                  <DialogTitle>Signature Audit Details</DialogTitle>
                  <DialogDescription>Complete signature record and audit trail for this onboarding submission.</DialogDescription>
                </DialogHeader>
                {viewingSubmissionSignature && (
                  <div className="space-y-6 py-4">
                    {viewingSubmissionSignature.signatureImage && (
                      <div className="space-y-2">
                        <Label className="flex items-center gap-2 text-sm font-medium">
                          <Pen className="w-4 h-4" />
                          Signature Image
                        </Label>
                        <div className="border rounded-lg p-4 bg-white">
                          <img
                            src={viewingSubmissionSignature.signatureImage}
                            alt="Signature"
                            className="max-h-32 mx-auto"
                            data-testid="img-submission-signature"
                          />
                        </div>
                      </div>
                    )}

                    <div className="grid grid-cols-2 gap-4">
                      <div className="space-y-2">
                        <Label className="flex items-center gap-2 text-sm font-medium">
                          <User className="w-4 h-4" />
                          Signer Name
                        </Label>
                        <div className="bg-muted p-3 rounded-lg font-medium" data-testid="text-signer-name">
                          {viewingSubmissionSignature.signatureText}
                        </div>
                      </div>
                      <div className="space-y-2">
                        <Label className="flex items-center gap-2 text-sm font-medium">
                          <Calendar className="w-4 h-4" />
                          Date Signed
                        </Label>
                        <div className="bg-muted p-3 rounded-lg" data-testid="text-signer-date">
                          {viewingSubmissionSignature.signatureDate || "Not provided"}
                        </div>
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-4">
                      <div className="space-y-2">
                        <Label className="flex items-center gap-2 text-sm font-medium">
                          <Clock className="w-4 h-4" />
                          Signed At (Server Time)
                        </Label>
                        <div className="bg-muted p-3 rounded-lg text-sm" data-testid="text-signed-at">
                          {format(new Date(viewingSubmissionSignature.createdAt), "MMMM d, yyyy 'at' h:mm:ss a")}
                        </div>
                      </div>
                      <div className="space-y-2">
                        <Label className="flex items-center gap-2 text-sm font-medium">
                          <Globe className="w-4 h-4" />
                          IP Address
                        </Label>
                        <div className="bg-muted p-3 rounded-lg font-mono text-sm" data-testid="text-ip-address">
                          {viewingSubmissionSignature.ipAddress || "Not captured"}
                        </div>
                      </div>
                    </div>

                    {viewingSubmissionSignature.userAgent && (
                      <div className="space-y-2">
                        <Label className="flex items-center gap-2 text-sm font-medium">
                          <Monitor className="w-4 h-4" />
                          User Agent
                        </Label>
                        <div className="bg-muted p-3 rounded-lg text-xs font-mono break-all" data-testid="text-user-agent">
                          {viewingSubmissionSignature.userAgent}
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </DialogContent>
            </Dialog>

            {/* Book-a-Demo Requests Table */}
            <DemoRequestsTable />
          </TabsContent>

          <TabsContent value="forms" className="space-y-4">
            <div className="flex justify-between items-center mb-4">
               <h3 className="text-lg font-semibold">Lead Capture Forms</h3>
               <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
                 <DialogTrigger asChild>
                   <Button data-testid="button-new-form">
                     <Plus className="mr-2 h-4 w-4" /> New Form
                   </Button>
                 </DialogTrigger>
                 <DialogContent>
                   <DialogHeader>
                     <DialogTitle>Create New Form</DialogTitle>
                   </DialogHeader>
                   <div className="space-y-4 pt-4">
                     <div>
                       <Label>Form Name</Label>
                       <Input 
                         value={newFormName}
                         onChange={(e) => setNewFormName(e.target.value)}
                         placeholder="e.g., Roofing Leads - Phoenix"
                         className="mt-1"
                         data-testid="input-new-form-name"
                       />
                     </div>
                     <Button 
                       onClick={handleCreateForm}
                       disabled={!newFormName.trim() || createFormMutation.isPending}
                       className="w-full"
                       data-testid="button-create-form-submit"
                     >
                       Create Form
                     </Button>
                   </div>
                 </DialogContent>
               </Dialog>
            </div>
            
            <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
              {forms.map((form) => (
                <Card key={form.id} className="border-border hover:border-primary/50 transition-colors group">
                  <CardHeader className="pb-3">
                    <CardTitle className="text-base flex justify-between items-start">
                      {form.name}
                      <div className="flex items-center gap-2">
                        {form.isActive && <Badge variant="secondary" className="text-xs bg-green-500/10 text-green-500">Live</Badge>}
                        <button
                          onClick={() => duplicateFormMutation.mutate(form.id)}
                          disabled={duplicateFormMutation.isPending}
                          className="text-muted-foreground hover:text-primary transition-colors"
                          data-testid={`button-duplicate-form-${form.id}`}
                          title="Duplicate form"
                        >
                          <Files className="h-4 w-4" />
                        </button>
                      </div>
                    </CardTitle>
                    <CardDescription>
                      <a 
                        href={getPublicFormUrl(form.slug)} 
                        target="_blank" 
                        rel="noopener noreferrer" 
                        className="flex items-center gap-1 font-mono text-xs text-green-500 hover:text-green-400 transition-colors"
                      >
                        <Globe className="w-3 h-3" />
                        {publicFormDomain}/f/{form.slug}
                      </a>
                    </CardDescription>
                  </CardHeader>
                  <CardContent>
                    <div className="flex justify-between text-sm mb-4">
                      <div className="text-muted-foreground">
                        <span className="font-bold text-foreground">{form.visits}</span> visits
                      </div>
                      <div className="text-muted-foreground">
                         <span className="font-bold text-foreground">{form.submissions}</span> leads
                      </div>
                    </div>
                    <div className="flex gap-2">
                      <Button 
                        variant="secondary" 
                        size="sm" 
                        className="flex-1" 
                        onClick={() => navigate(`/dashboard/create/form/${form.id}`)}
                        data-testid={`button-edit-form-${form.id}`}
                      >
                        <Settings className="w-3 h-3 mr-2" /> Edit
                      </Button>
                      <Button 
                        variant="outline" 
                        size="sm" 
                        className="flex-1"
                        onClick={() => copyFormLink(form.slug)}
                        data-testid={`button-copy-link-${form.id}`}
                      >
                        <Copy className="w-3 h-3 mr-2" /> Link
                      </Button>
                      <Button 
                        variant="ghost" 
                        size="sm"
                        className="text-destructive hover:text-destructive hover:bg-destructive/10"
                        onClick={() => setFormToDelete({ id: form.id, name: form.name })}
                        data-testid={`button-delete-form-${form.id}`}
                      >
                        <Trash2 className="w-3 h-3" />
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              ))}
              
              <Card 
                className="border-dashed border-border flex items-center justify-center p-6 hover:bg-accent/50 transition-colors cursor-pointer min-h-[180px]"
                onClick={() => setIsDialogOpen(true)}
              >
                <div className="text-center">
                  <div className="bg-primary/10 rounded-full w-10 h-10 flex items-center justify-center mx-auto mb-3">
                    <Plus className="w-5 h-5 text-primary" />
                  </div>
                  <h4 className="font-medium">Create Blank Form</h4>
                  <p className="text-xs text-muted-foreground mt-1">Start from scratch</p>
                </div>
              </Card>
            </div>
          </TabsContent>

          <TabsContent value="integrations" className="space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-lg font-semibold">External Lead Integrations</h3>
                <p className="text-sm text-muted-foreground">
                  Connect Facebook, TikTok, and other lead sources via Zapier webhooks
                </p>
              </div>
              <Dialog open={isIntegrationDialogOpen} onOpenChange={setIsIntegrationDialogOpen}>
                <DialogTrigger asChild>
                  <Button data-testid="button-new-integration">
                    <Plus className="w-4 h-4 mr-2" /> New Integration
                  </Button>
                </DialogTrigger>
                <DialogContent>
                  <DialogHeader>
                    <DialogTitle>Create External Lead Integration</DialogTitle>
                  </DialogHeader>
                  <div className="space-y-4 pt-4">
                    <div>
                      <Label htmlFor="integration-name">Integration Name</Label>
                      <Input
                        id="integration-name"
                        placeholder="e.g., Facebook Ads - Kitchen Remodeling"
                        value={newIntegration.name}
                        onChange={(e) => setNewIntegration({ ...newIntegration, name: e.target.value })}
                        data-testid="input-integration-name"
                      />
                    </div>
                    <div>
                      <Label htmlFor="integration-platform">Platform</Label>
                      <Select
                        value={newIntegration.platform}
                        onValueChange={(value) => setNewIntegration({ ...newIntegration, platform: value })}
                      >
                        <SelectTrigger data-testid="select-integration-platform">
                          <SelectValue placeholder="Select platform" />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="Facebook">📘 Facebook</SelectItem>
                          <SelectItem value="TikTok">🎵 TikTok</SelectItem>
                          <SelectItem value="Google">🔍 Google</SelectItem>
                          <SelectItem value="YouTube">📺 YouTube</SelectItem>
                          <SelectItem value="Other">📋 Other</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                    <div>
                      <Label htmlFor="integration-client">Client</Label>
                      <Select
                        value={newIntegration.clientId}
                        onValueChange={(value) => setNewIntegration({ ...newIntegration, clientId: value })}
                      >
                        <SelectTrigger data-testid="select-integration-client">
                          <SelectValue placeholder="Select client" />
                        </SelectTrigger>
                        <SelectContent>
                          {clients.filter(c => c.status === "active").map((client) => (
                            <SelectItem key={client.id} value={client.id}>
                              {client.company}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                    <div>
                      <Label htmlFor="integration-price">Lead Price ($)</Label>
                      <Input
                        id="integration-price"
                        type="number"
                        step="0.01"
                        min="0"
                        placeholder={newIntegration.isMarketRate ? "Market rate" : "50.00"}
                        value={newIntegration.isMarketRate ? "" : newIntegration.leadPrice}
                        onChange={(e) => setNewIntegration({ ...newIntegration, leadPrice: e.target.value })}
                        disabled={newIntegration.isMarketRate}
                        className={newIntegration.isMarketRate ? "opacity-50" : ""}
                        data-testid="input-integration-price"
                      />
                    </div>
                    <div className="flex items-center justify-between py-2">
                      <div className="space-y-0.5">
                        <Label htmlFor="market-rate-toggle" className="text-sm font-medium">Market Lead Rate</Label>
                        <p className="text-xs text-muted-foreground">Lead prices are dependent on market rates and are calculated within 24 hours of delivery.</p>
                      </div>
                      <Switch
                        id="market-rate-toggle"
                        checked={newIntegration.isMarketRate}
                        onCheckedChange={(checked) => setNewIntegration({ ...newIntegration, isMarketRate: checked })}
                        data-testid="switch-market-rate"
                      />
                    </div>
                    <Button
                      onClick={handleCreateIntegration}
                      disabled={!newIntegration.name.trim() || !newIntegration.clientId || createIntegrationMutation.isPending}
                      className="w-full"
                      data-testid="button-create-integration-submit"
                    >
                      Create Integration
                    </Button>
                  </div>
                </DialogContent>
              </Dialog>
            </div>

            {integrations.length === 0 ? (
              <Card className="border-dashed">
                <CardContent className="py-12">
                  <div className="text-center text-muted-foreground">
                    <Link2 className="w-12 h-12 mx-auto mb-4 opacity-20" />
                    <p>No external integrations yet.</p>
                    <p className="text-sm mt-1">Create an integration to receive leads from Facebook, TikTok, and other sources via Zapier.</p>
                  </div>
                </CardContent>
              </Card>
            ) : (
              <Card>
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Name</TableHead>
                      <TableHead>Platform</TableHead>
                      <TableHead>Client</TableHead>
                      <TableHead>Price</TableHead>
                      <TableHead>Leads</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead>Webhook URL</TableHead>
                      <TableHead className="text-right">Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {integrations.map((integration) => (
                      <TableRow key={integration.id} data-testid={`row-integration-${integration.id}`}>
                        <TableCell className="font-medium">{integration.name}</TableCell>
                        <TableCell>
                          <Badge variant="outline">
                            {integration.platform === "Facebook" && "📘 "}
                            {integration.platform === "TikTok" && "🎵 "}
                            {integration.platform === "Google" && "🔍 "}
                            {integration.platform === "YouTube" && "📺 "}
                            {integration.platform === "Other" && "📋 "}
                            {integration.platform}
                          </Badge>
                        </TableCell>
                        <TableCell>
                          <Select
                            value={integration.clientId}
                            onValueChange={(value) => updateIntegrationClientMutation.mutate({ id: integration.id, clientId: value })}
                          >
                            <SelectTrigger className="w-[140px] h-8" data-testid={`select-integration-client-${integration.id}`}>
                              <SelectValue placeholder="Select client" />
                            </SelectTrigger>
                            <SelectContent>
                              {clients.filter(c => c.status === "active").map((client) => (
                                <SelectItem key={client.id} value={client.id}>
                                  {client.company}
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                        </TableCell>
                        <TableCell className="font-mono">
                          {integration.isMarketRate ? (
                            <Badge variant="outline" className="bg-blue-500/10 text-blue-400 border-blue-500/20">Market</Badge>
                          ) : (
                            `$${integration.leadPrice}`
                          )}
                        </TableCell>
                        <TableCell className="font-mono">{integration.leadsReceived}</TableCell>
                        <TableCell>
                          {integration.isActive ? (
                            <Badge className="bg-green-500/10 text-green-500 border-green-500/20">
                              <Power className="w-3 h-3 mr-1" /> Active
                            </Badge>
                          ) : (
                            <Badge variant="secondary" className="text-muted-foreground">
                              <PowerOff className="w-3 h-3 mr-1" /> Disabled
                            </Badge>
                          )}
                        </TableCell>
                        <TableCell>
                          <code className="text-xs bg-muted px-2 py-1 rounded font-mono max-w-[200px] truncate block">
                            /api/external-leads/{integration.webhookToken.slice(0, 8)}...
                          </code>
                        </TableCell>
                        <TableCell className="text-right">
                          <div className="flex items-center justify-end gap-2">
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => copyWebhookUrl(integration.webhookToken)}
                              data-testid={`button-copy-webhook-${integration.id}`}
                            >
                              <Copy className="w-3 h-3" />
                            </Button>
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => openConfigureModal(integration)}
                              data-testid={`button-configure-integration-${integration.id}`}
                            >
                              <Settings className="w-3 h-3" />
                            </Button>
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => toggleIntegrationMutation.mutate({ 
                                id: integration.id, 
                                isActive: !integration.isActive 
                              })}
                              data-testid={`button-toggle-integration-${integration.id}`}
                            >
                              {integration.isActive ? <PowerOff className="w-3 h-3" /> : <Power className="w-3 h-3" />}
                            </Button>
                            <Button
                              size="sm"
                              variant="ghost"
                              className="text-destructive hover:text-destructive hover:bg-destructive/10"
                              onClick={() => setIntegrationToDelete({ id: integration.id, name: integration.name })}
                              data-testid={`button-delete-integration-${integration.id}`}
                            >
                              <Trash2 className="w-3 h-3" />
                            </Button>
                          </div>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </Card>
            )}
          </TabsContent>

          {/* Internal Landing Pages Tab */}
          <TabsContent value="landing-pages" className="space-y-4">
            <Card className="bg-gradient-to-r from-purple-500/10 to-blue-500/10 border-purple-500/20">
              <CardContent className="flex items-center justify-between p-4">
                <div>
                  <h3 className="text-lg font-semibold flex items-center gap-2">
                    <MessageSquare className="w-5 h-5 text-purple-400" />
                    Internal Leads Pipeline
                  </h3>
                  <p className="text-sm text-muted-foreground">CRM-style Kanban with automated SMS follow-up sequences</p>
                </div>
                <Button variant="outline" onClick={() => navigate("/dashboard/grow")} data-testid="button-open-pipeline">
                  View in Internal Leads
                </Button>
              </CardContent>
            </Card>
            
            <div className="flex justify-between items-center">
              <div>
                <h3 className="text-lg font-semibold">Internal Lead Gen Landing Pages</h3>
                <p className="text-sm text-muted-foreground">Create and manage landing pages for internal lead generation campaigns</p>
              </div>
              <Dialog open={isLandingPageDialogOpen} onOpenChange={setIsLandingPageDialogOpen}>
                <DialogTrigger asChild>
                  <Button data-testid="button-create-landing-page">
                    <Plus className="w-4 h-4 mr-2" />
                    New Landing Page
                  </Button>
                </DialogTrigger>
                <DialogContent>
                  <DialogHeader>
                    <DialogTitle>Create Landing Page</DialogTitle>
                  </DialogHeader>
                  <div className="space-y-4 pt-4">
                    <div className="space-y-2">
                      <Label htmlFor="landingPageName">Page Name</Label>
                      <Input
                        id="landingPageName"
                        placeholder="e.g., January Promo"
                        value={newLandingPageName}
                        onChange={(e) => setNewLandingPageName(e.target.value)}
                        data-testid="input-landing-page-name"
                      />
                      {newLandingPageName.trim() && (
                        <p className="text-xs text-muted-foreground">
                          URL: /takeoff/{newLandingPageName.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '')}
                        </p>
                      )}
                    </div>
                    <Button
                      className="w-full"
                      onClick={handleCreateLandingPage}
                      disabled={!newLandingPageName.trim() || createLandingPageMutation.isPending}
                      data-testid="button-confirm-create-landing-page"
                    >
                      {createLandingPageMutation.isPending ? <Loader2 className="w-4 h-4 animate-spin" /> : "Create Page"}
                    </Button>
                  </div>
                </DialogContent>
              </Dialog>
            </div>

            {internalLandingPages.length === 0 ? (
              <Card className="text-center py-12">
                <CardContent>
                  <Globe className="w-12 h-12 mx-auto text-muted-foreground mb-4" />
                  <h3 className="text-lg font-medium mb-2">No Landing Pages Yet</h3>
                  <p className="text-muted-foreground mb-4">Create your first internal lead generation landing page</p>
                  <Button onClick={() => setIsLandingPageDialogOpen(true)} data-testid="button-create-first-landing-page">
                    <Plus className="w-4 h-4 mr-2" />
                    Create Landing Page
                  </Button>
                </CardContent>
              </Card>
            ) : (
              <Card>
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Name</TableHead>
                      <TableHead>Slug</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead className="text-right">Visits</TableHead>
                      <TableHead className="text-right">Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {internalLandingPages.map((page: any) => (
                      <TableRow key={page.id}>
                        <TableCell className="font-medium">{page.name}</TableCell>
                        <TableCell>
                          <code className="text-xs bg-muted px-2 py-1 rounded">
                            {page.slug ? `/takeoff/${page.slug}` : "/takeoff"}
                          </code>
                          {!page.slug && (
                            <span className="ml-2 text-xs text-muted-foreground">(default)</span>
                          )}
                        </TableCell>
                        <TableCell>
                          {page.status === "live" ? (
                            <Badge variant="outline" className="bg-green-500/10 text-green-500 border-green-500/20">
                              <CheckCircle2 className="w-3 h-3 mr-1" /> Live
                            </Badge>
                          ) : (
                            <Badge variant="outline" className="bg-yellow-500/10 text-yellow-500 border-yellow-500/20">
                              <Clock className="w-3 h-3 mr-1" /> Draft
                            </Badge>
                          )}
                        </TableCell>
                        <TableCell className="text-right font-mono">{page.visits || 0}</TableCell>
                        <TableCell className="text-right">
                          <div className="flex gap-1 justify-end">
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => {
                                const url = page.slug 
                                  ? `${window.location.origin}/takeoff/${page.slug}`
                                  : `${window.location.origin}/takeoff`;
                                navigator.clipboard.writeText(url);
                                toast({ title: "Copied", description: "Landing page URL copied to clipboard." });
                              }}
                              data-testid={`button-copy-landing-page-${page.id}`}
                            >
                              <Copy className="w-3 h-3" />
                            </Button>
                            <a href={page.slug ? `/takeoff/${page.slug}` : "/takeoff"} target="_blank" rel="noopener noreferrer">
                              <Button size="sm" variant="outline" data-testid={`button-preview-landing-page-${page.id}`}>
                                <Eye className="w-3 h-3" />
                              </Button>
                            </a>
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => navigate(`/dashboard/landing-pages/${page.id}`)}
                              data-testid={`button-edit-landing-page-${page.id}`}
                            >
                              <Settings className="w-3 h-3" />
                            </Button>
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => toggleLandingPageMutation.mutate({
                                id: page.id,
                                status: page.status === "live" ? "draft" : "live"
                              })}
                              data-testid={`button-toggle-landing-page-${page.id}`}
                            >
                              {page.status === "live" ? <PowerOff className="w-3 h-3" /> : <Power className="w-3 h-3" />}
                            </Button>
                            <Button
                              size="sm"
                              variant="ghost"
                              className="text-destructive hover:text-destructive hover:bg-destructive/10"
                              onClick={() => setLandingPageToDelete({ id: page.id, name: page.name })}
                              data-testid={`button-delete-landing-page-${page.id}`}
                            >
                              <Trash2 className="w-3 h-3" />
                            </Button>
                          </div>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </Card>
            )}
          </TabsContent>
        </Tabs>
      </div>

      <AlertDialog open={!!formToDelete} onOpenChange={(open) => !open && !deleteFormMutation.isPending && setFormToDelete(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete Form</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to delete "{formToDelete?.name}"? This action cannot be undone and all form data, submissions, and settings will be permanently removed.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={deleteFormMutation.isPending} data-testid="button-cancel-delete">Cancel</AlertDialogCancel>
            <AlertDialogAction
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              onClick={(e) => {
                e.preventDefault();
                if (formToDelete) {
                  deleteFormMutation.mutate(formToDelete.id);
                }
              }}
              disabled={deleteFormMutation.isPending}
              data-testid="button-confirm-delete"
            >
              {deleteFormMutation.isPending ? "Deleting..." : "Delete Form"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <AlertDialog open={!!integrationToDelete} onOpenChange={(open) => !open && !deleteIntegrationMutation.isPending && setIntegrationToDelete(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete Integration</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to delete "{integrationToDelete?.name}"? This will stop receiving leads from this source. Past leads will not be affected.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={deleteIntegrationMutation.isPending} data-testid="button-cancel-delete-integration">Cancel</AlertDialogCancel>
            <AlertDialogAction
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              onClick={(e) => {
                e.preventDefault();
                if (integrationToDelete) {
                  deleteIntegrationMutation.mutate(integrationToDelete.id);
                }
              }}
              disabled={deleteIntegrationMutation.isPending}
              data-testid="button-confirm-delete-integration"
            >
              {deleteIntegrationMutation.isPending ? "Deleting..." : "Delete Integration"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <AlertDialog open={!!landingPageToDelete} onOpenChange={(open) => !open && !deleteLandingPageMutation.isPending && setLandingPageToDelete(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete Landing Page</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to delete "{landingPageToDelete?.name}"? This action cannot be undone and all submissions will be permanently removed.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={deleteLandingPageMutation.isPending} data-testid="button-cancel-delete-landing-page">Cancel</AlertDialogCancel>
            <AlertDialogAction
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              onClick={(e) => {
                e.preventDefault();
                if (landingPageToDelete) {
                  deleteLandingPageMutation.mutate(landingPageToDelete.id);
                }
              }}
              disabled={deleteLandingPageMutation.isPending}
              data-testid="button-confirm-delete-landing-page"
            >
              {deleteLandingPageMutation.isPending ? "Deleting..." : "Delete Landing Page"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <Dialog open={!!configuringIntegration} onOpenChange={(open) => !open && setConfiguringIntegration(null)}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Configure Webhook Mapping — {configuringIntegration?.name}</DialogTitle>
          </DialogHeader>
          
          {configuringIntegration && (
            <div className="space-y-6">
              <div className="space-y-2">
                <Label>Webhook URL (for Zapier)</Label>
                <div className="flex gap-2">
                  <code className="flex-1 text-xs bg-muted p-3 rounded font-mono break-all">
                    {getTestWebhookUrl(configuringIntegration.webhookToken)}
                  </code>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => copyTestWebhookUrl(configuringIntegration.webhookToken)}
                    data-testid="button-copy-test-webhook"
                  >
                    <Copy className="w-4 h-4" />
                  </Button>
                </div>
                <p className="text-xs text-muted-foreground">Use this URL in Zapier to send test webhooks. Remove <code>?test=true</code> for production.</p>
              </div>

              <div className="border rounded-lg p-4 space-y-4">
                <div className="flex items-center justify-between">
                  <div>
                    <h4 className="font-medium">Step 1 — Send Test Webhook</h4>
                    <p className="text-sm text-muted-foreground">Send a test webhook from Zapier to capture the payload structure.</p>
                  </div>
                  <Button
                    variant={isListening ? "secondary" : "default"}
                    onClick={() => setIsListening(!isListening)}
                    disabled={isListening}
                    data-testid="button-listen-webhook"
                  >
                    {isListening ? (
                      <>
                        <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                        Listening...
                      </>
                    ) : (
                      "Listen for Test Webhook"
                    )}
                  </Button>
                </div>

                {isListening && (
                  <div className="bg-yellow-500/10 border border-yellow-500/20 rounded-lg p-4 text-center">
                    <Loader2 className="w-8 h-8 mx-auto mb-2 animate-spin text-yellow-500" />
                    <p className="text-sm text-yellow-600">Waiting for webhook...</p>
                    <p className="text-xs text-muted-foreground mt-1">Send a webhook from Zapier to capture the payload</p>
                  </div>
                )}

                {testPayload && (
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <CheckCircle2 className="w-4 h-4 text-green-500" />
                        <span className="text-sm font-medium">Payload Captured</span>
                        {configuringIntegration.lastTestAt && (
                          <span className="text-xs text-muted-foreground">
                            {format(new Date(configuringIntegration.lastTestAt), "MMM d, h:mm a")}
                          </span>
                        )}
                      </div>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => setShowRawJson(!showRawJson)}
                        data-testid="button-toggle-raw-json"
                      >
                        {showRawJson ? <ChevronDown className="w-4 h-4 mr-1" /> : <ChevronRight className="w-4 h-4 mr-1" />}
                        {showRawJson ? "Hide" : "Show"} Raw JSON
                      </Button>
                    </div>
                    {showRawJson && (
                      <pre className="text-xs bg-muted p-3 rounded overflow-x-auto max-h-48 overflow-y-auto">
                        {JSON.stringify(testPayload, null, 2)}
                      </pre>
                    )}
                    <div className="text-xs text-muted-foreground">
                      Available fields: {getAllKeys(testPayload).slice(0, 10).join(", ")}
                      {getAllKeys(testPayload).length > 10 && ` +${getAllKeys(testPayload).length - 10} more`}
                    </div>
                  </div>
                )}
              </div>

              <div className="border rounded-lg p-4 space-y-4">
                <div>
                  <h4 className="font-medium">Step 2 — Map Fields</h4>
                  <p className="text-sm text-muted-foreground">Map incoming webhook fields to GhostLeads internal fields.</p>
                </div>

                {!testPayload ? (
                  <p className="text-sm text-muted-foreground text-center py-4">Send a test webhook first to see available fields.</p>
                ) : (
                  <div className="space-y-3">
                    <div className="grid grid-cols-2 gap-4">
                      <div>
                        <Label htmlFor="map-name">Full Name</Label>
                        <Select value={fieldMapping.name || "__none__"} onValueChange={(v) => setFieldMapping({ ...fieldMapping, name: v === "__none__" ? "" : v })}>
                          <SelectTrigger data-testid="select-map-name">
                            <SelectValue placeholder="Select field..." />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="__none__">-- None --</SelectItem>
                            {getAllKeys(testPayload).map(key => (
                              <SelectItem key={key} value={key}>{key}</SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>
                      <div>
                        <Label htmlFor="map-phone">Phone *</Label>
                        <Select value={fieldMapping.phone || "__none__"} onValueChange={(v) => setFieldMapping({ ...fieldMapping, phone: v === "__none__" ? "" : v })}>
                          <SelectTrigger data-testid="select-map-phone">
                            <SelectValue placeholder="Select field..." />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="__none__">-- None --</SelectItem>
                            {getAllKeys(testPayload).map(key => (
                              <SelectItem key={key} value={key}>{key}</SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-4">
                      <div>
                        <Label htmlFor="map-zip">ZIP Code</Label>
                        <Select value={fieldMapping.zip || "__none__"} onValueChange={(v) => setFieldMapping({ ...fieldMapping, zip: v === "__none__" ? "" : v })}>
                          <SelectTrigger data-testid="select-map-zip">
                            <SelectValue placeholder="Select field..." />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="__none__">-- None --</SelectItem>
                            {getAllKeys(testPayload).map(key => (
                              <SelectItem key={key} value={key}>{key}</SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>
                      <div>
                        <Label htmlFor="map-service">Service Type</Label>
                        <Select value={fieldMapping.service || "__none__"} onValueChange={(v) => setFieldMapping({ ...fieldMapping, service: v === "__none__" ? "" : v })}>
                          <SelectTrigger data-testid="select-map-service">
                            <SelectValue placeholder="Select field..." />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="__none__">-- None --</SelectItem>
                            {getAllKeys(testPayload).map(key => (
                              <SelectItem key={key} value={key}>{key}</SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>
                    </div>

                    <div className="border-t pt-3 mt-3">
                      <p className="text-sm text-muted-foreground mb-3">Or combine first + last name:</p>
                      <div className="grid grid-cols-2 gap-4">
                        <div>
                          <Label htmlFor="map-firstname">First Name</Label>
                          <Select value={fieldMapping.firstName || "__none__"} onValueChange={(v) => setFieldMapping({ ...fieldMapping, firstName: v === "__none__" ? "" : v })}>
                            <SelectTrigger data-testid="select-map-firstname">
                              <SelectValue placeholder="Select field..." />
                            </SelectTrigger>
                            <SelectContent>
                              <SelectItem value="__none__">-- None --</SelectItem>
                              {getAllKeys(testPayload).map(key => (
                                <SelectItem key={key} value={key}>{key}</SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                        </div>
                        <div>
                          <Label htmlFor="map-lastname">Last Name</Label>
                          <Select value={fieldMapping.lastName || "__none__"} onValueChange={(v) => setFieldMapping({ ...fieldMapping, lastName: v === "__none__" ? "" : v })}>
                            <SelectTrigger data-testid="select-map-lastname">
                              <SelectValue placeholder="Select field..." />
                            </SelectTrigger>
                            <SelectContent>
                              <SelectItem value="__none__">-- None --</SelectItem>
                              {getAllKeys(testPayload).map(key => (
                                <SelectItem key={key} value={key}>{key}</SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                        </div>
                      </div>
                    </div>
                  </div>
                )}
              </div>

              <div className="flex items-center justify-between pt-4 border-t">
                <p className="text-sm text-muted-foreground">
                  {hasRequiredFields() ? (
                    <span className="text-green-500 flex items-center gap-1">
                      <CheckCircle2 className="w-4 h-4" /> Required fields mapped
                    </span>
                  ) : (
                    "Map at least Name (or First+Last) and Phone"
                  )}
                </p>
                <Button
                  onClick={() => saveFieldMappingMutation.mutate({ id: configuringIntegration.id, mapping: fieldMapping })}
                  disabled={!hasRequiredFields() || saveFieldMappingMutation.isPending}
                  data-testid="button-save-mapping"
                >
                  {saveFieldMappingMutation.isPending ? "Saving..." : "Save Mapping"}
                </Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </DashboardLayout>
  );
}

function DemoFormCard() {
  const queryClient = useQueryClient();
  const [demoRedirectUrl, setDemoRedirectUrl] = useState("");
  const [demoRedirectUrlError, setDemoRedirectUrlError] = useState("");
  const [demoRedirectUrlSaved, setDemoRedirectUrlSaved] = useState(false);

  const { data: savedDemoRedirectUrl } = useQuery({
    queryKey: ["appSetting", "demo_redirect_url"],
    queryFn: () => getAppSetting("demo_redirect_url"),
  });

  const { data: demoRequests = [] } = useQuery({
    queryKey: ["demoRequests"],
    queryFn: getAllDemoRequests,
  });

  useEffect(() => {
    if (savedDemoRedirectUrl !== undefined && savedDemoRedirectUrl !== null) {
      setDemoRedirectUrl(savedDemoRedirectUrl);
    }
  }, [savedDemoRedirectUrl]);

  const saveDemoRedirectUrlMutation = useMutation({
    mutationFn: (url: string) => setAppSetting("demo_redirect_url", url),
    onSuccess: () => {
      setDemoRedirectUrlSaved(true);
      setTimeout(() => setDemoRedirectUrlSaved(false), 2000);
      queryClient.invalidateQueries({ queryKey: ["appSetting", "demo_redirect_url"] });
      toast({ title: "Saved", description: "Demo redirect URL updated successfully." });
    },
    onError: (error: any) => {
      toast({ title: "Error", description: error?.message || "Failed to save redirect URL.", variant: "destructive" });
    },
  });

  const handleSaveDemoRedirectUrl = () => {
    setDemoRedirectUrlError("");
    if (demoRedirectUrl.trim() && !demoRedirectUrl.match(/^https?:\/\/.+/)) {
      setDemoRedirectUrlError("URL must start with http:// or https://");
      return;
    }
    saveDemoRedirectUrlMutation.mutate(demoRedirectUrl.trim());
  };

  const recentRequests = demoRequests.slice(0, 10);

  return (
    <Card className="bg-blue-500/5 border-blue-500/20">
      <CardContent className="pt-6 space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="font-semibold">Book a Demo Form</h3>
            <p className="text-sm text-muted-foreground">Share this link with prospects to request a demo</p>
          </div>
          <div className="flex items-center gap-2">
            <code className="text-xs bg-background/50 px-3 py-1 rounded font-mono">/f/book-demo</code>
            <a href="/f/book-demo" target="_blank" rel="noopener noreferrer">
              <Button size="sm" variant="outline" data-testid="button-view-demo-form">
                <Eye className="w-3 h-3 mr-2" /> Preview
              </Button>
            </a>
          </div>
        </div>
        
        <div className="border-t border-blue-500/10 pt-4">
          <Label htmlFor="demoRedirectUrl" className="text-sm font-medium">Post-Submit Redirect URL</Label>
          <p className="text-xs text-muted-foreground mb-2">After submitting, prospects will be redirected to this URL. Leave empty to show thank-you screen only.</p>
          <div className="flex gap-2">
            <Input
              id="demoRedirectUrl"
              placeholder="https://example.com/schedule"
              value={demoRedirectUrl}
              onChange={(e) => {
                setDemoRedirectUrl(e.target.value);
                setDemoRedirectUrlError("");
              }}
              className={`flex-1 ${demoRedirectUrlError ? "border-red-500" : ""}`}
              data-testid="input-demo-redirect-url"
            />
            <Button 
              onClick={handleSaveDemoRedirectUrl}
              disabled={saveDemoRedirectUrlMutation.isPending}
              size="sm"
              data-testid="button-save-demo-redirect-url"
            >
              {saveDemoRedirectUrlMutation.isPending ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : demoRedirectUrlSaved ? (
                <CheckCircle2 className="w-4 h-4 text-green-500" />
              ) : (
                "Save"
              )}
            </Button>
          </div>
          {demoRedirectUrlError && <p className="text-xs text-red-500 mt-1">{demoRedirectUrlError}</p>}
        </div>

      </CardContent>
    </Card>
  );
}

function DemoRequestsTable() {
  const queryClient = useQueryClient();
  const [searchQuery, setSearchQuery] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [page, setPage] = useState(1);
  const pageSize = 10;
  const [viewingRequest, setViewingRequest] = useState<any | null>(null);
  const [requestToDelete, setRequestToDelete] = useState<any | null>(null);

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(searchQuery);
      setPage(1);
    }, 300);
    return () => clearTimeout(timer);
  }, [searchQuery]);

  const { data, isLoading } = useQuery({
    queryKey: ["demoRequests", debouncedSearch, page, pageSize],
    queryFn: () => searchDemoRequests({ q: debouncedSearch, page, pageSize }),
  });

  const deleteMutation = useMutation({
    mutationFn: deleteDemoRequest,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["demoRequests"] });
      setRequestToDelete(null);
      toast({ title: "Deleted", description: "Demo request deleted" });
    },
    onError: (error: any) => {
      toast({ title: "Error", description: error?.message || "Failed to delete demo request", variant: "destructive" });
    },
  });

  const requests = data?.requests || [];
  const total = data?.total || 0;
  const totalPages = Math.ceil(total / pageSize);

  return (
    <>
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Calendar className="w-5 h-5" />
            Book-a-Demo Requests
          </CardTitle>
          <CardDescription>Review and manage incoming demo requests.</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="flex items-center gap-2 mb-4">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="Search by name, business, email, or phone..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-10"
                data-testid="input-search-demo-requests"
              />
            </div>
          </div>

          {isLoading ? (
            <div className="flex items-center justify-center py-12">
              <Loader2 className="w-6 h-6 animate-spin text-muted-foreground" />
            </div>
          ) : requests.length === 0 ? (
            <div className="text-center py-12 text-muted-foreground">
              <Calendar className="w-12 h-12 mx-auto mb-4 opacity-20" />
              <p>No demo requests yet.</p>
            </div>
          ) : (
            <>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Name</TableHead>
                    <TableHead>Business</TableHead>
                    <TableHead>Phone</TableHead>
                    <TableHead>Email</TableHead>
                    <TableHead>Service Type</TableHead>
                    <TableHead>Website</TableHead>
                    <TableHead>Date</TableHead>
                    <TableHead className="text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {requests.map((req: any) => (
                    <TableRow key={req.id} data-testid={`row-demo-request-${req.id}`}>
                      <TableCell className="font-medium" data-testid={`text-demo-name-${req.id}`}>{req.fullName}</TableCell>
                      <TableCell>{req.businessName}</TableCell>
                      <TableCell className="font-mono text-xs">{req.phone}</TableCell>
                      <TableCell className="text-sm">{req.email}</TableCell>
                      <TableCell>{req.serviceType}</TableCell>
                      <TableCell>
                        {req.website ? (
                          <a href={req.website.startsWith("http") ? req.website : `https://${req.website}`} target="_blank" rel="noopener noreferrer" className="text-primary hover:underline text-sm truncate max-w-[120px] block">
                            {req.website}
                          </a>
                        ) : (
                          <span className="text-muted-foreground">-</span>
                        )}
                      </TableCell>
                      <TableCell className="font-mono text-xs text-muted-foreground">
                        {format(new Date(req.createdAt), "MMM d, yyyy")}
                      </TableCell>
                      <TableCell className="text-right">
                        <div className="flex items-center justify-end gap-2">
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => setViewingRequest(req)}
                            data-testid={`button-view-demo-${req.id}`}
                          >
                            <Eye className="w-3 h-3 mr-1" /> View
                          </Button>
                          <Button
                            size="sm"
                            variant="outline"
                            className="text-red-500 border-red-500/20 hover:bg-red-500/10"
                            onClick={() => setRequestToDelete(req)}
                            data-testid={`button-delete-demo-${req.id}`}
                          >
                            <Trash2 className="w-3 h-3" />
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>

              {totalPages > 1 && (
                <div className="flex items-center justify-between mt-4 pt-4 border-t">
                  <p className="text-sm text-muted-foreground">
                    Showing {(page - 1) * pageSize + 1} - {Math.min(page * pageSize, total)} of {total}
                  </p>
                  <div className="flex items-center gap-2">
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => setPage(p => Math.max(1, p - 1))}
                      disabled={page === 1}
                    >
                      Previous
                    </Button>
                    <span className="text-sm text-muted-foreground">
                      Page {page} of {totalPages}
                    </span>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => setPage(p => Math.min(totalPages, p + 1))}
                      disabled={page === totalPages}
                    >
                      Next
                    </Button>
                  </div>
                </div>
              )}
            </>
          )}
        </CardContent>
      </Card>

      {/* View Demo Request Modal */}
      <Dialog open={!!viewingRequest} onOpenChange={(open) => !open && setViewingRequest(null)}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>Demo Request Details</DialogTitle>
          </DialogHeader>
          {viewingRequest && (
            <div className="space-y-4 pt-2">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <Label className="text-muted-foreground text-xs">Full Name</Label>
                  <p className="font-medium">{viewingRequest.fullName}</p>
                </div>
                <div>
                  <Label className="text-muted-foreground text-xs">Business Name</Label>
                  <p className="font-medium">{viewingRequest.businessName}</p>
                </div>
                <div>
                  <Label className="text-muted-foreground text-xs">Phone</Label>
                  <p className="font-mono">{viewingRequest.phone}</p>
                </div>
                <div>
                  <Label className="text-muted-foreground text-xs">Email</Label>
                  <p>{viewingRequest.email}</p>
                </div>
                <div>
                  <Label className="text-muted-foreground text-xs">Service Type</Label>
                  <p>{viewingRequest.serviceType}</p>
                </div>
                <div>
                  <Label className="text-muted-foreground text-xs">Website</Label>
                  <p>{viewingRequest.website || <span className="text-muted-foreground">Not provided</span>}</p>
                </div>
              </div>
              {viewingRequest.notes && (
                <div>
                  <Label className="text-muted-foreground text-xs">Notes</Label>
                  <p className="bg-muted/50 rounded p-3 mt-1 text-sm">{viewingRequest.notes}</p>
                </div>
              )}
              <div className="pt-2 border-t text-xs text-muted-foreground">
                Submitted: {format(new Date(viewingRequest.createdAt), "MMMM d, yyyy 'at' h:mm a")}
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Delete Confirmation */}
      <AlertDialog open={!!requestToDelete} onOpenChange={(open) => !open && setRequestToDelete(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete Demo Request</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure? This can't be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => requestToDelete && deleteMutation.mutate(requestToDelete.id)}
              className="bg-red-500 hover:bg-red-600"
              data-testid="button-confirm-delete-demo"
            >
              {deleteMutation.isPending ? <Loader2 className="w-4 h-4 animate-spin" /> : "Delete"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
