import { useState, useCallback } from "react";
import { DashboardLayout } from "@/components/layout/DashboardLayout";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogDescription } from "@/components/ui/dialog";
import { 
  Table, 
  TableBody, 
  TableCell, 
  TableHead, 
  TableHeader, 
  TableRow 
} from "@/components/ui/table";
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
import { Plus, FileText, Trash2, Eye, Copy, Upload, Loader2, CheckCircle2, ExternalLink, Users, Clock, Link2 } from "lucide-react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { format } from "date-fns";
import { toast } from "@/hooks/use-toast";
import { useDomain } from "@/hooks/use-domain";

interface Proposal {
  id: string;
  name: string;
  slug: string;
  pdfStorageKey: string;
  pdfFilename: string;
  pdfSha256: string;
  redirectUrl: string;
  internalNotes: string | null;
  createdAt: string;
  deletedAt: string | null;
}

interface ProposalSubmission {
  id: string;
  proposalId: string;
  signerName: string;
  signerDate: string;
  signedAt: string;
  ipAddress: string | null;
  userAgent: string | null;
}

async function getAllProposals(): Promise<Proposal[]> {
  const res = await fetch("/api/proposals");
  if (!res.ok) throw new Error("Failed to fetch proposals");
  return res.json();
}

async function createProposal(data: {
  name: string;
  pdfStorageKey: string;
  pdfFilename: string;
  pdfSha256: string;
  redirectUrl: string;
  internalNotes?: string;
}): Promise<Proposal> {
  const res = await fetch("/api/proposals", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(data),
  });
  if (!res.ok) {
    const err = await res.json();
    throw new Error(err.error || "Failed to create proposal");
  }
  return res.json();
}

async function deleteProposal(id: string): Promise<void> {
  const res = await fetch(`/api/proposals/${id}`, { method: "DELETE" });
  if (!res.ok) throw new Error("Failed to delete proposal");
}

async function getProposalSubmissions(proposalId: string): Promise<ProposalSubmission[]> {
  const res = await fetch(`/api/proposals/${proposalId}/submissions`);
  if (!res.ok) throw new Error("Failed to fetch submissions");
  return res.json();
}

async function computeSha256(file: File): Promise<string> {
  const buffer = await file.arrayBuffer();
  const hashBuffer = await crypto.subtle.digest("SHA-256", buffer);
  const hashArray = Array.from(new Uint8Array(hashBuffer));
  return hashArray.map(b => b.toString(16).padStart(2, "0")).join("");
}

export default function ProposalsAdmin() {
  const queryClient = useQueryClient();
  const { publicFormDomain } = useDomain();
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [proposalToDelete, setProposalToDelete] = useState<{ id: string; name: string } | null>(null);
  const [viewingSubmissions, setViewingSubmissions] = useState<string | null>(null);
  
  const [newProposal, setNewProposal] = useState({
    name: "",
    redirectUrl: "",
    internalNotes: "",
  });
  const [pdfFile, setPdfFile] = useState<File | null>(null);
  const [isUploading, setIsUploading] = useState(false);
  const [uploadedPdf, setUploadedPdf] = useState<{ storageKey: string; filename: string; sha256: string } | null>(null);

  const { data: proposals = [], isLoading } = useQuery({
    queryKey: ["proposals"],
    queryFn: getAllProposals,
  });

  const { data: submissions = [] } = useQuery({
    queryKey: ["proposalSubmissions", viewingSubmissions],
    queryFn: () => viewingSubmissions ? getProposalSubmissions(viewingSubmissions) : Promise.resolve([]),
    enabled: !!viewingSubmissions,
  });

  const createMutation = useMutation({
    mutationFn: createProposal,
    onSuccess: (proposal) => {
      queryClient.invalidateQueries({ queryKey: ["proposals"] });
      setIsCreateOpen(false);
      resetForm();
      toast({ title: "Proposal Created", description: `"${proposal.name}" is ready to share.` });
    },
    onError: (error: any) => {
      toast({ title: "Error", description: error.message, variant: "destructive" });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: deleteProposal,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["proposals"] });
      setProposalToDelete(null);
      toast({ title: "Proposal Deleted", description: "The proposal has been removed." });
    },
    onError: () => {
      toast({ title: "Error", description: "Failed to delete proposal.", variant: "destructive" });
    },
  });

  const resetForm = () => {
    setNewProposal({ name: "", redirectUrl: "", internalNotes: "" });
    setPdfFile(null);
    setUploadedPdf(null);
    setIsUploading(false);
  };

  const handleFileChange = useCallback(async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (file.type !== "application/pdf") {
      toast({ title: "Invalid File", description: "Please select a PDF file.", variant: "destructive" });
      return;
    }

    if (file.size > 10 * 1024 * 1024) {
      toast({ title: "File Too Large", description: "Maximum file size is 10MB.", variant: "destructive" });
      return;
    }

    setPdfFile(file);
    setIsUploading(true);

    try {
      const sha256 = await computeSha256(file);
      
      const urlRes = await fetch("/api/uploads/request-url", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: file.name, size: file.size, contentType: "application/pdf" }),
      });

      if (!urlRes.ok) throw new Error("Failed to get upload URL");
      const { uploadURL, objectPath } = await urlRes.json();

      const uploadRes = await fetch(uploadURL, {
        method: "PUT",
        headers: { "Content-Type": "application/pdf" },
        body: file,
      });

      if (!uploadRes.ok) throw new Error("Failed to upload file");

      setUploadedPdf({ storageKey: objectPath, filename: file.name, sha256 });
      toast({ title: "PDF Uploaded", description: "File ready for proposal." });
    } catch (error) {
      toast({ title: "Upload Failed", description: "Could not upload PDF.", variant: "destructive" });
      setPdfFile(null);
    } finally {
      setIsUploading(false);
    }
  }, []);

  const handleCreate = () => {
    if (!newProposal.name.trim()) {
      toast({ title: "Name Required", description: "Please enter a proposal name.", variant: "destructive" });
      return;
    }
    if (!uploadedPdf) {
      toast({ title: "PDF Required", description: "Please upload a PDF document.", variant: "destructive" });
      return;
    }
    if (!newProposal.redirectUrl.trim() || !newProposal.redirectUrl.match(/^https?:\/\/.+/)) {
      toast({ title: "Invalid Redirect URL", description: "Enter a valid URL starting with http:// or https://", variant: "destructive" });
      return;
    }

    createMutation.mutate({
      name: newProposal.name.trim(),
      pdfStorageKey: uploadedPdf.storageKey,
      pdfFilename: uploadedPdf.filename,
      pdfSha256: uploadedPdf.sha256,
      redirectUrl: newProposal.redirectUrl.trim(),
      internalNotes: newProposal.internalNotes.trim() || undefined,
    });
  };

  const getProposalUrl = (slug: string) => {
    if (publicFormDomain) {
      return `https://${publicFormDomain}/p/${slug}`;
    }
    return `${window.location.origin}/p/${slug}`;
  };

  const copyLink = (slug: string) => {
    navigator.clipboard.writeText(getProposalUrl(slug));
    toast({ title: "Copied", description: "Proposal link copied to clipboard." });
  };

  return (
    <DashboardLayout>
      <div className="flex flex-col gap-6">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-3xl font-bold tracking-tight">Send a Proposal</h2>
            <p className="text-muted-foreground mt-1">Create proposals with PDF documents for clients to sign.</p>
          </div>
          <Dialog open={isCreateOpen} onOpenChange={(open) => { setIsCreateOpen(open); if (!open) resetForm(); }}>
            <DialogTrigger asChild>
              <Button data-testid="button-new-proposal">
                <Plus className="w-4 h-4 mr-2" />
                New Proposal
              </Button>
            </DialogTrigger>
            <DialogContent className="max-w-lg">
              <DialogHeader>
                <DialogTitle>Create New Proposal</DialogTitle>
                <DialogDescription>Upload a PDF and set up signing details.</DialogDescription>
              </DialogHeader>
              <div className="space-y-4 py-4">
                <div className="space-y-2">
                  <Label htmlFor="name">Proposal Name</Label>
                  <Input
                    id="name"
                    placeholder="e.g., Service Agreement Q1 2026"
                    value={newProposal.name}
                    onChange={(e) => setNewProposal({ ...newProposal, name: e.target.value })}
                    data-testid="input-proposal-name"
                  />
                </div>

                <div className="space-y-2">
                  <Label>PDF Document</Label>
                  <div className="border-2 border-dashed rounded-lg p-6 text-center">
                    {isUploading ? (
                      <div className="flex flex-col items-center gap-2">
                        <Loader2 className="w-8 h-8 animate-spin text-primary" />
                        <p className="text-sm text-muted-foreground">Uploading...</p>
                      </div>
                    ) : uploadedPdf ? (
                      <div className="flex flex-col items-center gap-2">
                        <CheckCircle2 className="w-8 h-8 text-green-500" />
                        <p className="text-sm font-medium">{uploadedPdf.filename}</p>
                        <Button variant="ghost" size="sm" onClick={() => { setUploadedPdf(null); setPdfFile(null); }}>
                          Remove
                        </Button>
                      </div>
                    ) : (
                      <label className="cursor-pointer flex flex-col items-center gap-2">
                        <Upload className="w-8 h-8 text-muted-foreground" />
                        <p className="text-sm text-muted-foreground">Click to upload PDF (max 10MB)</p>
                        <input
                          type="file"
                          accept=".pdf,application/pdf"
                          className="hidden"
                          onChange={handleFileChange}
                          data-testid="input-pdf-upload"
                        />
                      </label>
                    )}
                  </div>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="redirectUrl">Redirect URL After Signing</Label>
                  <Input
                    id="redirectUrl"
                    placeholder="https://example.com/thank-you"
                    value={newProposal.redirectUrl}
                    onChange={(e) => setNewProposal({ ...newProposal, redirectUrl: e.target.value })}
                    data-testid="input-redirect-url"
                  />
                  <p className="text-xs text-muted-foreground">Where to send users after they sign the proposal.</p>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="notes">Internal Notes (Optional)</Label>
                  <Textarea
                    id="notes"
                    placeholder="Notes for your reference only..."
                    value={newProposal.internalNotes}
                    onChange={(e) => setNewProposal({ ...newProposal, internalNotes: e.target.value })}
                    className="h-20"
                    data-testid="input-internal-notes"
                  />
                </div>

                <Button
                  onClick={handleCreate}
                  disabled={createMutation.isPending || isUploading}
                  className="w-full"
                  data-testid="button-create-proposal"
                >
                  {createMutation.isPending ? (
                    <><Loader2 className="w-4 h-4 mr-2 animate-spin" /> Creating...</>
                  ) : (
                    "Create Proposal"
                  )}
                </Button>
              </div>
            </DialogContent>
          </Dialog>
        </div>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <FileText className="w-5 h-5" />
              Your Proposals
            </CardTitle>
            <CardDescription>Manage proposals and track signatures.</CardDescription>
          </CardHeader>
          <CardContent>
            {isLoading ? (
              <div className="flex items-center justify-center py-12">
                <Loader2 className="w-8 h-8 animate-spin text-muted-foreground" />
              </div>
            ) : proposals.length === 0 ? (
              <div className="text-center py-12 text-muted-foreground">
                <FileText className="w-12 h-12 mx-auto mb-4 opacity-20" />
                <p>No proposals yet.</p>
                <p className="text-sm mt-1">Create your first proposal to get started.</p>
              </div>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Name</TableHead>
                    <TableHead>PDF</TableHead>
                    <TableHead>Link</TableHead>
                    <TableHead>Created</TableHead>
                    <TableHead className="text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {proposals.map((proposal) => (
                    <TableRow key={proposal.id} data-testid={`row-proposal-${proposal.id}`}>
                      <TableCell>
                        <div className="font-medium" data-testid={`text-proposal-name-${proposal.id}`}>{proposal.name}</div>
                        {proposal.internalNotes && (
                          <div className="text-xs text-muted-foreground truncate max-w-[200px]">{proposal.internalNotes}</div>
                        )}
                      </TableCell>
                      <TableCell>
                        <a
                          href={proposal.pdfStorageKey}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="flex items-center gap-1 text-sm text-primary hover:underline"
                        >
                          <FileText className="w-3 h-3" />
                          {proposal.pdfFilename}
                        </a>
                      </TableCell>
                      <TableCell>
                        <code className="text-xs bg-muted px-2 py-1 rounded font-mono">/p/{proposal.slug}</code>
                      </TableCell>
                      <TableCell className="text-sm text-muted-foreground">
                        {format(new Date(proposal.createdAt), "MMM d, yyyy")}
                      </TableCell>
                      <TableCell className="text-right">
                        <div className="flex items-center justify-end gap-1">
                          <Button
                            variant="ghost"
                            size="icon"
                            onClick={() => setViewingSubmissions(proposal.id)}
                            title="View signatures"
                            data-testid={`button-view-signatures-${proposal.id}`}
                          >
                            <Users className="w-4 h-4" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon"
                            onClick={() => copyLink(proposal.slug)}
                            title="Copy link"
                            data-testid={`button-copy-link-${proposal.id}`}
                          >
                            <Copy className="w-4 h-4" />
                          </Button>
                          <a href={`/p/${proposal.slug}`} target="_blank" rel="noopener noreferrer">
                            <Button variant="ghost" size="icon" title="Preview" data-testid={`button-preview-${proposal.id}`}>
                              <Eye className="w-4 h-4" />
                            </Button>
                          </a>
                          <Button
                            variant="ghost"
                            size="icon"
                            onClick={() => setProposalToDelete({ id: proposal.id, name: proposal.name })}
                            title="Delete"
                            data-testid={`button-delete-${proposal.id}`}
                          >
                            <Trash2 className="w-4 h-4 text-red-500" />
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </CardContent>
        </Card>
      </div>

      {/* View Submissions Dialog */}
      <Dialog open={!!viewingSubmissions} onOpenChange={(open) => !open && setViewingSubmissions(null)}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>Proposal Signatures</DialogTitle>
            <DialogDescription>All signatures collected for this proposal.</DialogDescription>
          </DialogHeader>
          <div className="py-4">
            {submissions.length === 0 ? (
              <div className="text-center py-8 text-muted-foreground">
                <Clock className="w-10 h-10 mx-auto mb-3 opacity-20" />
                <p>No signatures yet.</p>
              </div>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Signer</TableHead>
                    <TableHead>Date Signed</TableHead>
                    <TableHead>IP Address</TableHead>
                    <TableHead>Signed At</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {submissions.map((sub) => (
                    <TableRow key={sub.id}>
                      <TableCell className="font-medium">{sub.signerName}</TableCell>
                      <TableCell>{sub.signerDate}</TableCell>
                      <TableCell className="font-mono text-xs">{sub.ipAddress || "—"}</TableCell>
                      <TableCell className="text-sm text-muted-foreground">
                        {format(new Date(sub.signedAt), "MMM d, yyyy h:mm a")}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </div>
        </DialogContent>
      </Dialog>

      {/* Delete Confirmation */}
      <AlertDialog open={!!proposalToDelete} onOpenChange={(open) => !open && setProposalToDelete(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete Proposal?</AlertDialogTitle>
            <AlertDialogDescription>
              This will remove "{proposalToDelete?.name}" from your proposals. Existing signatures will be preserved.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => proposalToDelete && deleteMutation.mutate(proposalToDelete.id)}
              className="bg-red-600 hover:bg-red-700"
            >
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </DashboardLayout>
  );
}
