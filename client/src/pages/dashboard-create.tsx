import { useState } from "react";
import { useLocation } from "wouter";
import { DashboardLayout } from "@/components/layout/DashboardLayout";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { 
  Table, 
  TableBody, 
  TableCell, 
  TableHead, 
  TableHeader, 
  TableRow 
} from "@/components/ui/table";
import { Plus, Copy, Settings, Clock, CheckCircle2, XCircle, User, Globe, Trash2, Files, Eye, Link2, Power, PowerOff } from "lucide-react";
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
import { getAllClientSubmissions, getAllForms, updateClientSubmissionStatus, createForm, approveClientSubmission, deleteForm, duplicateForm, getAllClients, getAllExternalIntegrations, createExternalIntegration, updateExternalIntegration, deleteExternalIntegration } from "@/lib/api";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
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
  const [newIntegration, setNewIntegration] = useState({ name: "", platform: "Facebook", clientId: "", leadPrice: "50" });
  const [integrationToDelete, setIntegrationToDelete] = useState<{ id: string; name: string } | null>(null);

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
    mutationFn: (data: { name: string; platform: string; clientId: string; leadPrice: string; webhookToken: string }) => 
      createExternalIntegration(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["externalIntegrations"] });
      setIsIntegrationDialogOpen(false);
      setNewIntegration({ name: "", platform: "Facebook", clientId: "", leadPrice: "50" });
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
          </TabsList>

          <TabsContent value="clients" className="space-y-4">
            {/* Onboarding Form Link */}
            <Card className="bg-primary/5 border-primary/20">
              <CardContent className="pt-6">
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
              </CardContent>
            </Card>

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
                        placeholder="50.00"
                        value={newIntegration.leadPrice}
                        onChange={(e) => setNewIntegration({ ...newIntegration, leadPrice: e.target.value })}
                        data-testid="input-integration-price"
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
                        <TableCell>{getClientName(integration.clientId)}</TableCell>
                        <TableCell className="font-mono">${integration.leadPrice}</TableCell>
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
    </DashboardLayout>
  );
}
