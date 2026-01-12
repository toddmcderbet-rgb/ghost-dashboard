import { useState, useRef } from "react";
import { useRoute } from "wouter";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent } from "@/components/ui/card";
import { useQuery, useMutation } from "@tanstack/react-query";
import { format } from "date-fns";
import { Loader2, CheckCircle2, Calendar, User, Pen, AlertCircle, Download } from "lucide-react";
import { toast } from "@/hooks/use-toast";
import SignatureCanvas from "react-signature-canvas";
import ghostLogo from "@assets/Logo_1766539092102.png";

interface Proposal {
  id: string;
  name: string;
  slug: string;
  pdfStorageKey: string;
  pdfFilename: string;
  redirectUrl: string;
}

async function getProposalBySlug(slug: string): Promise<Proposal> {
  const res = await fetch(`/api/proposals/public/by-slug/${slug}`);
  if (!res.ok) {
    if (res.status === 404) throw new Error("Proposal not found");
    throw new Error("Failed to load proposal");
  }
  return res.json();
}

async function signProposal(proposalId: string, data: {
  signerName: string;
  signerDate: string;
  signatureImageStorageKey: string;
  signaturePointsJson?: string;
}): Promise<{ submissionId: string; redirectUrl: string }> {
  const res = await fetch(`/api/proposals/public/${proposalId}/sign`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(data),
  });
  if (!res.ok) {
    const err = await res.json();
    throw new Error(err.error || "Failed to sign proposal");
  }
  return res.json();
}

async function uploadSignatureImage(dataUrl: string): Promise<string> {
  const blob = await fetch(dataUrl).then(r => r.blob());
  
  const urlRes = await fetch("/api/uploads/request-url", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ name: "signature.png", size: blob.size, contentType: "image/png" }),
  });
  
  if (!urlRes.ok) throw new Error("Failed to get upload URL");
  const { uploadURL, objectPath } = await urlRes.json();

  const uploadRes = await fetch(uploadURL, {
    method: "PUT",
    headers: { "Content-Type": "image/png" },
    body: blob,
  });

  if (!uploadRes.ok) throw new Error("Failed to upload signature");
  return objectPath;
}

export default function ProposalPublic() {
  const [, params] = useRoute("/p/:slug");
  const slug = params?.slug || "";
  
  const signatureRef = useRef<SignatureCanvas>(null);
  const [signerName, setSignerName] = useState("");
  const [signerDate, setSignerDate] = useState(format(new Date(), "yyyy-MM-dd"));
  const [isSigning, setIsSigning] = useState(false);
  const [isSigned, setIsSigned] = useState(false);
  const [hasDrawn, setHasDrawn] = useState(false);

  const { data: proposal, isLoading, error } = useQuery({
    queryKey: ["publicProposal", slug],
    queryFn: () => getProposalBySlug(slug),
    enabled: !!slug,
    retry: false,
  });

  const signMutation = useMutation({
    mutationFn: async () => {
      if (!proposal) throw new Error("No proposal");
      if (!signerName.trim()) throw new Error("Please enter your name");
      if (!hasDrawn) throw new Error("Please provide your signature");

      setIsSigning(true);

      const signatureDataUrl = signatureRef.current?.toDataURL("image/png");
      if (!signatureDataUrl) throw new Error("Could not capture signature");

      const signatureStorageKey = await uploadSignatureImage(signatureDataUrl);

      return signProposal(proposal.id, {
        signerName: signerName.trim(),
        signerDate,
        signatureImageStorageKey: signatureStorageKey,
        signaturePointsJson: JSON.stringify(signatureRef.current?.toData() || []),
      });
    },
    onSuccess: (result) => {
      setIsSigned(true);
      setTimeout(() => {
        window.location.href = result.redirectUrl;
      }, 3000);
    },
    onError: (error: any) => {
      setIsSigning(false);
      toast({ title: "Error", description: error.message, variant: "destructive" });
    },
  });

  const clearSignature = () => {
    signatureRef.current?.clear();
    setHasDrawn(false);
  };

  if (isLoading) {
    return (
      <div className="min-h-screen bg-[#0b0b0d] flex items-center justify-center">
        <div className="text-center">
          <Loader2 className="w-10 h-10 animate-spin text-primary mx-auto mb-4" />
          <p className="text-gray-400">Loading proposal...</p>
        </div>
      </div>
    );
  }

  if (error || !proposal) {
    return (
      <div className="min-h-screen bg-[#0b0b0d] flex items-center justify-center p-4">
        <Card className="max-w-md w-full bg-neutral-900 border-neutral-800">
          <CardContent className="pt-8 text-center">
            <AlertCircle className="w-12 h-12 text-red-500 mx-auto mb-4" />
            <h1 className="text-xl font-semibold text-white mb-2">Proposal Not Found</h1>
            <p className="text-gray-400">This proposal may have been removed or the link is incorrect.</p>
          </CardContent>
        </Card>
      </div>
    );
  }

  if (isSigned) {
    return (
      <div className="min-h-screen bg-[#0b0b0d] flex items-center justify-center p-4">
        <Card className="max-w-md w-full bg-neutral-900 border-neutral-800">
          <CardContent className="pt-8 text-center">
            <CheckCircle2 className="w-16 h-16 text-green-500 mx-auto mb-4" />
            <h1 className="text-2xl font-bold text-white mb-2">Thank You!</h1>
            <p className="text-gray-400 mb-4">Your signature has been recorded.</p>
            <p className="text-sm text-gray-500">Signature complete — redirecting you for payment…</p>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#0b0b0d]">
      <div className="max-w-4xl mx-auto p-4 py-8">
        <div className="text-center mb-8">
          <img src={ghostLogo} alt="Ghost Leads" className="w-16 h-16 mx-auto mb-4 object-contain" />
          <h1 className="text-2xl font-bold text-white mb-2" data-testid="text-proposal-name">{proposal.name}</h1>
          <p className="text-primary font-medium mb-1">We're excited to partner with you.</p>
          <p className="text-gray-400 text-sm">Please review the proposal and sign below.</p>
        </div>

        <Card className="mb-6 bg-neutral-900 border-neutral-800 overflow-hidden">
          <CardContent className="p-0">
            <div className="bg-neutral-800/50 p-4 border-b border-neutral-700 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 bg-neutral-700 rounded flex items-center justify-center">
                  <span className="text-xs text-gray-400">PDF</span>
                </div>
                <span className="font-medium text-white">{proposal.pdfFilename}</span>
              </div>
              <a
                href={proposal.pdfStorageKey}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center gap-1 text-primary hover:underline text-sm"
              >
                <Download className="w-4 h-4" />
                Download PDF
              </a>
            </div>
            <div className="aspect-[8.5/11] bg-neutral-950 relative">
              <iframe
                src={`${proposal.pdfStorageKey}#toolbar=0`}
                className="absolute inset-0 w-full h-full"
                title="Proposal PDF"
              />
            </div>
          </CardContent>
        </Card>

        <Card className="bg-neutral-900 border-neutral-800">
          <CardContent className="p-6">
            <h2 className="text-lg font-semibold text-white mb-4 flex items-center gap-2">
              <Pen className="w-5 h-5 text-primary" />
              Sign This Document
            </h2>

            <div className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="signerName" className="flex items-center gap-1 text-gray-300">
                    <User className="w-4 h-4" />
                    Full Name
                  </Label>
                  <Input
                    id="signerName"
                    placeholder="Type your full legal name"
                    value={signerName}
                    onChange={(e) => setSignerName(e.target.value)}
                    className="h-12 bg-neutral-800 border-neutral-700 text-white placeholder:text-gray-500"
                    data-testid="input-signer-name"
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="signerDate" className="flex items-center gap-1 text-gray-300">
                    <Calendar className="w-4 h-4" />
                    Date
                  </Label>
                  <Input
                    id="signerDate"
                    type="date"
                    value={signerDate}
                    onChange={(e) => setSignerDate(e.target.value)}
                    className="h-12 bg-neutral-800 border-neutral-700 text-white"
                    data-testid="input-signer-date"
                  />
                </div>
              </div>

              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <Label className="flex items-center gap-1 text-gray-300">
                    <Pen className="w-4 h-4" />
                    Signature
                  </Label>
                  <Button variant="ghost" size="sm" onClick={clearSignature} className="text-gray-400 hover:text-white">
                    Clear
                  </Button>
                </div>
                <div className="border-2 border-dashed border-neutral-700 rounded-lg bg-white relative">
                  <SignatureCanvas
                    ref={signatureRef}
                    canvasProps={{
                      className: "w-full h-40",
                      style: { width: "100%", height: "160px" },
                    }}
                    backgroundColor="white"
                    penColor="black"
                    onEnd={() => setHasDrawn(true)}
                  />
                  {!hasDrawn && (
                    <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                      <p className="text-gray-400 text-sm">Draw your signature here</p>
                    </div>
                  )}
                </div>
              </div>

              <div className="pt-4">
                <Button
                  onClick={() => signMutation.mutate()}
                  disabled={isSigning || !signerName.trim() || !hasDrawn}
                  className="w-full h-14 text-lg bg-green-600 hover:bg-green-700"
                  data-testid="button-sign-proposal"
                >
                  {isSigning ? (
                    <><Loader2 className="w-5 h-5 mr-2 animate-spin" /> Signing...</>
                  ) : (
                    <><CheckCircle2 className="w-5 h-5 mr-2" /> Sign Document</>
                  )}
                </Button>
                <p className="text-xs text-gray-500 text-center mt-3">
                  By clicking "Sign Document", you agree that your electronic signature is the legal equivalent of your handwritten signature.
                </p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
