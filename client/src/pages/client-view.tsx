import { useRoute } from "wouter";
import { mockClients, mockLeads } from "@/lib/mock-data";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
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
import { ShieldAlert, Gift, X } from "lucide-react";
import { format, parseISO } from "date-fns";
import { useState, useEffect } from "react";

type FollowUpStatus = "none" | "closed" | "meeting_set" | "follow_up_1" | "follow_up_2" | "follow_up_3" | "follow_up_4" | "follow_up_5" | "follow_up_6" | "follow_up_7";

const followUpOptions: { value: FollowUpStatus; label: string; color: string }[] = [
  { value: "closed", label: "Closed", color: "bg-green-600 hover:bg-green-700" },
  { value: "meeting_set", label: "Meeting Set", color: "bg-blue-600 hover:bg-blue-700" },
  { value: "follow_up_1", label: "Follow Up 1", color: "bg-purple-500 hover:bg-purple-600" },
  { value: "follow_up_2", label: "Follow Up 2", color: "bg-purple-600 hover:bg-purple-700" },
  { value: "follow_up_3", label: "Follow Up 3", color: "bg-purple-700 hover:bg-purple-800" },
  { value: "follow_up_4", label: "Follow Up 4", color: "bg-purple-800 hover:bg-purple-900" },
  { value: "follow_up_5", label: "Follow Up 5", color: "bg-indigo-600 hover:bg-indigo-700" },
  { value: "follow_up_6", label: "Follow Up 6", color: "bg-indigo-700 hover:bg-indigo-800" },
  { value: "follow_up_7", label: "Follow Up 7", color: "bg-indigo-800 hover:bg-indigo-900" },
];

export default function ClientView() {
  const [, params] = useRoute("/c/:token");
  const token = params?.token;

  // Initialize states from localStorage
  const getStorageKey = (key: string) => `client_${token}_${key}`;

  const [usedCredits, setUsedCredits] = useState<number>(() => {
    if (typeof window === "undefined") return 0;
    const saved = localStorage.getItem(getStorageKey("usedCredits"));
    return saved ? parseInt(saved) : 0;
  });

  const [creditedLeads, setCreditedLeads] = useState<Set<string>>(() => {
    if (typeof window === "undefined") return new Set();
    const saved = localStorage.getItem(getStorageKey("creditedLeads"));
    return new Set(saved ? JSON.parse(saved) : []);
  });

  const [followUpStatuses, setFollowUpStatuses] = useState<Record<string, FollowUpStatus>>(() => {
    if (typeof window === "undefined") return {};
    const saved = localStorage.getItem(getStorageKey("followUpStatuses"));
    return saved ? JSON.parse(saved) : {};
  });

  const [leadNotes, setLeadNotes] = useState<Record<string, string>>(() => {
    if (typeof window === "undefined") return {};
    const saved = localStorage.getItem(getStorageKey("leadNotes"));
    return saved ? JSON.parse(saved) : {};
  });

  const [creditDialogOpen, setCrediorDialogOpen] = useState(false);
  const [selectLeadDialogOpen, setSelectLeadDialogOpen] = useState(false);
  const [selectedLeadForTracker, setSelectedLeadForTracker] = useState<string | null>(null);
  const [trackerDialogOpen, setTrackerDialogOpen] = useState(false);
  const [noteText, setNoteText] = useState("");

  // Save to localStorage whenever states change
  useEffect(() => {
    if (token) {
      localStorage.setItem(getStorageKey("usedCredits"), usedCredits.toString());
    }
  }, [usedCredits, token, getStorageKey]);

  useEffect(() => {
    if (token) {
      localStorage.setItem(getStorageKey("creditedLeads"), JSON.stringify(Array.from(creditedLeads)));
    }
  }, [creditedLeads, token, getStorageKey]);

  useEffect(() => {
    if (token) {
      localStorage.setItem(getStorageKey("followUpStatuses"), JSON.stringify(followUpStatuses));
    }
  }, [followUpStatuses, token, getStorageKey]);

  useEffect(() => {
    if (token) {
      localStorage.setItem(getStorageKey("leadNotes"), JSON.stringify(leadNotes));
    }
  }, [leadNotes, token, getStorageKey]);
  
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
    setCrediorDialogOpen(false);
    setSelectLeadDialogOpen(true);
  };

  const handleSelectLead = (leadId: string) => {
    setCreditedLeads(prev => new Set(Array.from(prev).concat([leadId])));
    setUsedCredits(prev => prev + 1);
    setSelectLeadDialogOpen(false);
  };

  const handleOpenTracker = (leadId: string) => {
    setSelectedLeadForTracker(leadId);
    setNoteText(leadNotes[leadId] || "");
    setTrackerDialogOpen(true);
  };

  const handleSaveNotes = () => {
    if (selectedLeadForTracker) {
      setLeadNotes(prev => ({ ...prev, [selectedLeadForTracker]: noteText }));
    }
  };

  const handleStatusChange = (status: FollowUpStatus) => {
    if (selectedLeadForTracker) {
      setFollowUpStatuses(prev => ({ ...prev, [selectedLeadForTracker]: status }));
    }
  };

  const getStatusBadge = (status: FollowUpStatus | undefined) => {
    if (!status || status === "none") return <span className="text-xs text-muted-foreground">No status</span>;
    const option = followUpOptions.find(opt => opt.value === status);
    if (!option) return null;
    return (
      <Badge className={`${option.color} text-white text-[10px] px-2`}>
        {option.label}
      </Badge>
    );
  };

  const selectedLead = clientLeads.find(l => l.id === selectedLeadForTracker);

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
              onClick={() => setCrediorDialogOpen(true)}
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
                  <TableHead className="w-1/3">Follow Up & Notes</TableHead>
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
                    <TableCell className="text-right">
                      <div className="flex flex-col gap-2">
                        {/* Tracker Status */}
                        <button 
                          onClick={() => handleOpenTracker(lead.id)}
                          className="text-xs text-primary hover:text-primary/80 transition-colors inline-block"
                        >
                          {followUpStatuses[lead.id] ? (
                            <div>{getStatusBadge(followUpStatuses[lead.id])}</div>
                          ) : (
                            <span className="text-muted-foreground hover:text-foreground">+ Status</span>
                          )}
                        </button>

                        {/* Notes Preview */}
                        <button 
                          onClick={() => handleOpenTracker(lead.id)}
                          className="text-xs text-left text-muted-foreground hover:text-foreground transition-colors line-clamp-2 relative"
                        >
                          {leadNotes[lead.id] ? (
                            <span className="relative block">
                              {leadNotes[lead.id]}
                              <div className="absolute right-0 top-0 bottom-0 w-12 bg-gradient-to-l from-background to-transparent pointer-events-none" />
                            </span>
                          ) : (
                            <span className="italic">+ Add notes</span>
                          )}
                        </button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
                {clientLeads.length === 0 && (
                  <TableRow>
                    <TableCell colSpan={6} className="text-center py-8 text-muted-foreground">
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
      <AlertDialog open={creditDialogOpen} onOpenChange={setCrediorDialogOpen}>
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

      {/* Follow Up Tracker Dialog */}
      <Dialog open={trackerDialogOpen} onOpenChange={setTrackerDialogOpen}>
        <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Follow Up Tracker - {selectedLead?.name}</DialogTitle>
            <DialogDescription>
              Select a follow-up status for this lead and add notes.
            </DialogDescription>
          </DialogHeader>
          
          <div className="grid grid-cols-2 gap-6 py-4">
            {/* Left: Follow Up Status Buttons */}
            <div>
              <h4 className="text-sm font-semibold mb-3">Follow Up Status</h4>
              <div className="space-y-2">
                {followUpOptions.map((option) => (
                  <button
                    key={option.value}
                    onClick={() => handleStatusChange(option.value)}
                    className={`w-full px-4 py-2 rounded-md text-sm font-medium transition-colors ${
                      followUpStatuses[selectedLeadForTracker || ""] === option.value
                        ? option.color + " text-white"
                        : `border border-border hover:bg-accent/50`
                    }`}
                  >
                    {option.label}
                  </button>
                ))}
              </div>

              {/* Current Status Display */}
              {followUpStatuses[selectedLeadForTracker || ""] && (
                <div className="p-3 bg-accent/30 rounded-md border border-border mt-4">
                  <p className="text-xs text-muted-foreground">Current Status</p>
                  <div className="mt-2">
                    {getStatusBadge(followUpStatuses[selectedLeadForTracker || ""])}
                  </div>
                </div>
              )}
            </div>

            {/* Right: Notes Section */}
            <div>
              <h4 className="text-sm font-semibold mb-2">Notes</h4>
              <Textarea
                placeholder="Add notes about this lead..."
                value={noteText}
                onChange={(e) => setNoteText(e.target.value)}
                className="min-h-[320px] bg-background/50"
              />
              <p className="text-xs text-muted-foreground mt-2">
                {noteText.length} characters
              </p>
            </div>
          </div>

          <DialogFooter className="gap-2">
            <Button variant="outline" onClick={() => setTrackerDialogOpen(false)}>
              Close
            </Button>
            <Button onClick={() => {
              handleSaveNotes();
              setTrackerDialogOpen(false);
            }} className="bg-primary hover:bg-primary/90">
              Save Notes & Status
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
