import { useRoute } from "wouter";
import { mockClients, mockLeads } from "@/lib/mock-data";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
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
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { ShieldAlert, CheckCircle, Gift } from "lucide-react";
import { format, parseISO } from "date-fns";
import { useState } from "react";

export default function ClientView() {
  const [, params] = useRoute("/c/:token");
  const token = params?.token;
  const [usedCredits, setUsedCredits] = useState(0);
  const [creditDialogOpen, setCreditorDialogOpen] = useState(false);
  const [selectLeadDialogOpen, setSelectLeadDialogOpen] = useState(false);
  const [creditedLeads, setCreditedLeads] = useState<Set<string>>(new Set());
  const [selectedLeadForCredit, setSelectedLeadForCredit] = useState<string | null>(null);
  
  const client = mockClients.find(c => c.token === token);
  
  if (!client) {
    return (
      <div className="min-h-screen bg-black text-white flex items-center justify-center p-4">
        <div className="text-center">
          <ShieldAlert className="w-12 h-12 text-red-500 mx-auto mb-4" />
          <h1 className="text-2xl font-bold mb-2">Access Denied</h1>
          <p className="text-gray-400">Invalid access token. Please contact your account manager.</p>
        </div>
      </div>
    );
  }

  const clientLeads = mockLeads.filter(l => l.clientId === client.id).sort((a, b) => 
    new Date(b.date).getTime() - new Date(a.date).getTime()
  );

  const leadCredits = Math.floor(clientLeads.length / 10);
  const availableCredits = leadCredits - usedCredits;

  const handleUseCredit = () => {
    setCreditorDialogOpen(false);
    setSelectLeadDialogOpen(true);
  };

  const handleSelectLead = (leadId: string) => {
    setSelectedLeadForCredit(leadId);
    setCreditedLeads(prev => new Set(Array.from(prev).concat([leadId])));
    setUsedCredits(prev => prev + 1);
    setSelectLeadDialogOpen(false);
  };

  return (
    <div className="min-h-screen bg-background text-foreground font-sans">
      <header className="border-b border-border bg-card/50 backdrop-blur-md sticky top-0 z-10">
        <div className="max-w-6xl mx-auto px-4 py-4 flex justify-between items-center">
          <div>
            <h1 className="text-xl font-bold tracking-tight">{client.company}</h1>
            <p className="text-xs text-muted-foreground font-mono">ID: {client.id} • LIVE REPORT</p>
          </div>
          <div className="flex items-center gap-2">
            <span className="flex h-2 w-2 rounded-full bg-green-500 animate-pulse"></span>
            <span className="text-xs font-medium text-green-500">LIVE</span>
          </div>
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-4 py-8 space-y-8">
        {/* Metrics */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <Card className="bg-card border-border">
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground uppercase">Total Leads</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-3xl font-bold">{clientLeads.length}</div>
            </CardContent>
          </Card>
          <Card className="bg-card border-border">
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground uppercase">Lead Credits</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-3xl font-bold text-blue-400 flex items-center gap-2">
                {availableCredits}
                {availableCredits > 0 && <Gift className="w-5 h-5" />}
              </div>
              <p className="text-xs text-muted-foreground mt-1">1 credit per 10 leads</p>
            </CardContent>
          </Card>
          <Card className="bg-card border-border">
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground uppercase">Valid Rate</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-3xl font-bold text-green-400">
                {clientLeads.length > 0 ? 
                  Math.round(((clientLeads.length - client.disputedLeads) / clientLeads.length) * 100) 
                  : 0}%
              </div>
            </CardContent>
          </Card>
           <Card className="bg-card border-border">
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground uppercase">Last 24h</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-3xl font-bold">
                 {clientLeads.filter(l => new Date(l.date).getTime() > Date.now() - 86400000).length}
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Lead Credits Action Bar */}
        {availableCredits > 0 && (
          <div className="bg-blue-500/10 border border-blue-500/20 rounded-lg p-4 flex justify-between items-center">
            <div>
              <h4 className="font-semibold text-blue-400">You have {availableCredits} lead credit{availableCredits !== 1 ? 's' : ''}!</h4>
              <p className="text-sm text-muted-foreground mt-1">Replace a lead at no cost with your Ghost Media lead credit.</p>
            </div>
            <Button 
              onClick={() => setCreditorDialogOpen(true)}
              className="bg-blue-600 hover:bg-blue-700"
            >
              Use Lead Credit
            </Button>
          </div>
        )}

        {/* Lead Table */}
        <div className="bg-card border border-border rounded-lg shadow-sm overflow-hidden">
          <div className="p-4 border-b border-border">
            <h3 className="text-lg font-semibold">Lead History</h3>
          </div>
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow className="hover:bg-transparent">
                  <TableHead>Date</TableHead>
                  <TableHead>Name</TableHead>
                  <TableHead>Phone</TableHead>
                  <TableHead>Service</TableHead>
                  <TableHead>Status</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {clientLeads.map((lead) => (
                  <TableRow key={lead.id}>
                    <TableCell className="font-mono text-xs text-muted-foreground">
                      {format(parseISO(lead.date), "MMM d, HH:mm")}
                    </TableCell>
                    <TableCell className="font-medium">{lead.name}</TableCell>
                    <TableCell>{lead.phone}</TableCell>
                    <TableCell>{lead.service}</TableCell>
                    <TableCell>
                      {creditedLeads.has(lead.id) ? (
                        <Badge className="h-5 text-[10px] px-2 bg-blue-500 hover:bg-blue-600">Credited Lead</Badge>
                      ) : lead.status === "disputed" ? (
                        <Badge variant="destructive" className="h-5 text-[10px] px-2">Disputed</Badge>
                      ) : (
                        <Badge variant="outline" className="h-5 text-[10px] px-2 border-green-500/30 text-green-500 bg-green-500/10">Delivered</Badge>
                      )}
                    </TableCell>
                  </TableRow>
                ))}
                {clientLeads.length === 0 && (
                  <TableRow>
                    <TableCell colSpan={5} className="text-center py-8 text-muted-foreground">
                      No leads found.
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          </div>
        </div>
      </main>

      {/* Use Credit Confirmation Dialog */}
      <AlertDialog open={creditDialogOpen} onOpenChange={setCreditorDialogOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Use Lead Credit</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to use a lead credit? Ghost Media will replace this lead at no cost.
              <p className="text-xs text-muted-foreground mt-2">
                You will have {availableCredits - 1} credit{availableCredits - 1 !== 1 ? 's' : ''} after
              </p>
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={handleUseCredit} className="bg-blue-600 hover:bg-blue-700">
              Continue
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Select Lead Dialog */}
      <Dialog open={selectLeadDialogOpen} onOpenChange={setSelectLeadDialogOpen}>
        <DialogContent className="max-h-[80vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Select a Lead to Credit</DialogTitle>
            <DialogDescription>
              Choose which lead you would like to use your lead credit on. This lead will be marked as "Credited Lead".
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-2">
            {clientLeads.map((lead) => (
              <button
                key={lead.id}
                onClick={() => handleSelectLead(lead.id)}
                className="w-full text-left p-3 rounded-md border border-border hover:bg-accent/50 transition-colors"
              >
                <div className="font-medium">{lead.name}</div>
                <div className="text-sm text-muted-foreground">
                  {lead.phone} • {lead.service} • {format(parseISO(lead.date), "MMM d, yyyy")}
                </div>
              </button>
            ))}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setSelectLeadDialogOpen(false)}>
              Cancel
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
