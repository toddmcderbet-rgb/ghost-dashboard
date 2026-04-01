import { useState } from "react";
import { DashboardLayout } from "@/components/layout/DashboardLayout";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "@/hooks/use-toast";
import { format } from "date-fns";
import {
  MapPin, Users, Facebook, Globe, Plus, Trash2, Pencil, Pause, Play,
  CheckCircle2, AlertCircle, Clock, Bot, MessageSquare, Activity, List,
  ChevronRight, X, ExternalLink, RefreshCw
} from "lucide-react";
import {
  getFbLocations, createFbLocation, updateFbLocation, deleteFbLocation,
  getFbClients, createFbClient, updateFbClient, deleteFbClient,
  getFbAccounts, createFbAccount, updateFbAccount, deleteFbAccount,
  getFbGroups, createFbGroup, bulkAddFbGroups, updateFbGroup, deleteFbGroup,
  getFbLeads, getFbCommentLogs,
  type FbLocation, type FbClient, type FbClientService, type FbAccount,
  type FbGroup, type FbLead, type FbCommentLog
} from "@/lib/api";

type Section = "locations" | "activity" | "comments";
type LocationTab = "overview" | "clients" | "accounts" | "groups" | "leads";

// ── Helpers ──────────────────────────────────────────────────────────────────

function CommentStatusBadge({ status }: { status: string }) {
  if (status === "commented") return <Badge className="bg-green-500/20 text-green-400 border-green-500/40"><CheckCircle2 className="w-3 h-3 mr-1" />Commented</Badge>;
  if (status === "failed") return <Badge className="bg-red-500/20 text-red-400 border-red-500/40"><AlertCircle className="w-3 h-3 mr-1" />Failed</Badge>;
  return <Badge className="bg-yellow-500/20 text-yellow-400 border-yellow-500/40"><Clock className="w-3 h-3 mr-1" />Pending</Badge>;
}

function AccountStatusBadge({ status }: { status: string }) {
  if (status === "active") return <Badge className="bg-green-500/20 text-green-400 border-green-500/40">Active</Badge>;
  return <Badge className="bg-neutral-500/20 text-neutral-400 border-neutral-500/40">Paused</Badge>;
}

// ── Sub-panels ────────────────────────────────────────────────────────────────

function ClientsPanel({ locationId }: { locationId: string }) {
  const qc = useQueryClient();
  const { data: clients = [] } = useQuery({ queryKey: ["fbClients", locationId], queryFn: () => getFbClients(locationId) });
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<(FbClient & { services: FbClientService[] }) | null>(null);
  const [form, setForm] = useState({ name: "", phoneNumber: "", qualificationDescription: "", comment1: "", comment2: "", services: "" });

  const openAdd = () => { setEditing(null); setForm({ name: "", phoneNumber: "", qualificationDescription: "", comment1: "", comment2: "", services: "" }); setOpen(true); };
  const openEdit = (c: FbClient & { services: FbClientService[] }) => {
    setEditing(c);
    setForm({ name: c.name, phoneNumber: c.phoneNumber, qualificationDescription: c.qualificationDescription, comment1: c.comment1, comment2: c.comment2, services: c.services.map(s => s.service).join(", ") });
    setOpen(true);
  };

  const saveMut = useMutation({
    mutationFn: async () => {
      const services = form.services.split(",").map(s => s.trim()).filter(Boolean);
      if (editing) return updateFbClient(editing.id, { ...form, services });
      return createFbClient(locationId, { ...form, services });
    },
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["fbClients", locationId] }); setOpen(false); toast({ title: editing ? "Client updated" : "Client added" }); },
    onError: () => toast({ title: "Error", variant: "destructive" }),
  });

  const deleteMut = useMutation({
    mutationFn: deleteFbClient,
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["fbClients", locationId] }); toast({ title: "Client removed" }); },
  });

  return (
    <div>
      <div className="flex items-center justify-between mb-4">
        <h3 className="text-white font-semibold text-sm uppercase tracking-widest">Clients</h3>
        <Button size="sm" onClick={openAdd} className="gap-1 h-8" data-testid="button-add-client"><Plus className="w-3 h-3" /> Add Client</Button>
      </div>
      <div className="space-y-3">
        {clients.length === 0 && <p className="text-neutral-500 text-sm py-4 text-center">No clients yet</p>}
        {clients.map(c => (
          <div key={c.id} className="bg-neutral-900 border border-neutral-800 rounded-lg p-4" data-testid={`client-card-${c.id}`}>
            <div className="flex items-start justify-between gap-3">
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 mb-1">
                  <span className="text-white font-medium">{c.name}</span>
                  <span className="text-neutral-400 text-sm">{c.phoneNumber}</span>
                </div>
                <div className="flex flex-wrap gap-1 mb-2">
                  {c.services.map(s => <Badge key={s.id} variant="outline" className="text-xs text-blue-400 border-blue-500/40">{s.service}</Badge>)}
                </div>
                {c.qualificationDescription && (
                  <p className="text-neutral-400 text-xs line-clamp-2 mb-2">{c.qualificationDescription}</p>
                )}
                <div className="grid grid-cols-2 gap-2">
                  <div className="bg-neutral-950 rounded p-2">
                    <div className="text-neutral-500 text-xs mb-1">Comment 1</div>
                    <p className="text-neutral-300 text-xs line-clamp-2">{c.comment1 || <span className="text-neutral-600 italic">Not set</span>}</p>
                  </div>
                  <div className="bg-neutral-950 rounded p-2">
                    <div className="text-neutral-500 text-xs mb-1">Comment 2</div>
                    <p className="text-neutral-300 text-xs line-clamp-2">{c.comment2 || <span className="text-neutral-600 italic">Not set</span>}</p>
                  </div>
                </div>
              </div>
              <div className="flex gap-1 shrink-0">
                <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => openEdit(c)} data-testid={`edit-client-${c.id}`}><Pencil className="w-3 h-3" /></Button>
                <Button variant="ghost" size="icon" className="h-7 w-7 text-red-400 hover:text-red-300" onClick={() => deleteMut.mutate(c.id)} data-testid={`delete-client-${c.id}`}><Trash2 className="w-3 h-3" /></Button>
              </div>
            </div>
          </div>
        ))}
      </div>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="bg-neutral-900 border-neutral-800 max-w-lg max-h-[90vh] overflow-y-auto">
          <DialogHeader><DialogTitle className="text-white">{editing ? "Edit Client" : "Add Client"}</DialogTitle></DialogHeader>
          <div className="space-y-4 py-2">
            <div><Label className="text-neutral-300 text-xs">Client Name</Label>
              <Input value={form.name} onChange={e => setForm(p => ({ ...p, name: e.target.value }))} className="bg-neutral-800 border-neutral-700 mt-1" placeholder="e.g., Tri-Men Turf" data-testid="input-client-name" /></div>
            <div><Label className="text-neutral-300 text-xs">Phone Number</Label>
              <Input value={form.phoneNumber} onChange={e => setForm(p => ({ ...p, phoneNumber: e.target.value }))} className="bg-neutral-800 border-neutral-700 mt-1" placeholder="+1 (813) 555-0000" data-testid="input-client-phone" /></div>
            <div><Label className="text-neutral-300 text-xs">Services (comma-separated)</Label>
              <Input value={form.services} onChange={e => setForm(p => ({ ...p, services: e.target.value }))} className="bg-neutral-800 border-neutral-700 mt-1" placeholder="Turf, Pavers, Irrigation" data-testid="input-client-services" /></div>
            <div><Label className="text-neutral-300 text-xs">Lead Qualification Description</Label>
              <Textarea value={form.qualificationDescription} onChange={e => setForm(p => ({ ...p, qualificationDescription: e.target.value }))} className="bg-neutral-800 border-neutral-700 mt-1 text-sm" rows={3} placeholder="Describe what a perfect lead looks like for this client..." data-testid="input-client-qual" /></div>
            <div><Label className="text-neutral-300 text-xs">Comment 1</Label>
              <Textarea value={form.comment1} onChange={e => setForm(p => ({ ...p, comment1: e.target.value }))} className="bg-neutral-800 border-neutral-700 mt-1 text-sm" rows={3} placeholder="Oh wow, I actually just had my turf done recently..." data-testid="input-comment1" /></div>
            <div><Label className="text-neutral-300 text-xs">Comment 2 (use [PHONE] token)</Label>
              <Textarea value={form.comment2} onChange={e => setForm(p => ({ ...p, comment2: e.target.value }))} className="bg-neutral-800 border-neutral-700 mt-1 text-sm" rows={3} placeholder="Here's their number: [PHONE]. They do really great work..." data-testid="input-comment2" /></div>
          </div>
          <DialogFooter>
            <Button variant="ghost" onClick={() => setOpen(false)}>Cancel</Button>
            <Button onClick={() => saveMut.mutate()} disabled={!form.name || saveMut.isPending} data-testid="button-save-client">{saveMut.isPending ? "Saving..." : "Save"}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function AccountsPanel({ locationId }: { locationId: string }) {
  const qc = useQueryClient();
  const { data: accounts = [] } = useQuery({ queryKey: ["fbAccounts", locationId], queryFn: () => getFbAccounts(locationId) });
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({ displayName: "", username: "" });

  const addMut = useMutation({
    mutationFn: () => createFbAccount(locationId, { ...form, status: "active" }),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["fbAccounts", locationId] }); setOpen(false); setForm({ displayName: "", username: "" }); toast({ title: "Account linked" }); },
    onError: () => toast({ title: "Error", variant: "destructive" }),
  });

  const toggleMut = useMutation({
    mutationFn: ({ id, status }: { id: string; status: string }) => updateFbAccount(id, { status: status === "active" ? "paused" : "active" }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["fbAccounts", locationId] }),
  });

  const deleteMut = useMutation({
    mutationFn: deleteFbAccount,
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["fbAccounts", locationId] }); toast({ title: "Account removed" }); },
  });

  return (
    <div>
      <div className="flex items-center justify-between mb-4">
        <h3 className="text-white font-semibold text-sm uppercase tracking-widest">Facebook Accounts</h3>
        <Button size="sm" onClick={() => setOpen(true)} className="gap-1 h-8" data-testid="button-add-account"><Plus className="w-3 h-3" /> Link Account</Button>
      </div>
      <div className="space-y-2">
        {accounts.length === 0 && <p className="text-neutral-500 text-sm py-4 text-center">No accounts linked</p>}
        {accounts.map(a => (
          <div key={a.id} className="bg-neutral-900 border border-neutral-800 rounded-lg p-3 flex items-center justify-between" data-testid={`account-row-${a.id}`}>
            <div className="flex items-center gap-3">
              <div className="w-8 h-8 rounded-full bg-blue-500/20 flex items-center justify-center">
                <Facebook className="w-4 h-4 text-blue-400" />
              </div>
              <div>
                <div className="text-white text-sm font-medium">{a.displayName}</div>
                <div className="text-neutral-500 text-xs">{a.username}</div>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <AccountStatusBadge status={a.status} />
              <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => toggleMut.mutate({ id: a.id, status: a.status })} data-testid={`toggle-account-${a.id}`}>
                {a.status === "active" ? <Pause className="w-3 h-3" /> : <Play className="w-3 h-3" />}
              </Button>
              <Button variant="ghost" size="icon" className="h-7 w-7 text-red-400 hover:text-red-300" onClick={() => deleteMut.mutate(a.id)} data-testid={`delete-account-${a.id}`}><Trash2 className="w-3 h-3" /></Button>
            </div>
          </div>
        ))}
      </div>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="bg-neutral-900 border-neutral-800">
          <DialogHeader><DialogTitle className="text-white">Link Facebook Account</DialogTitle></DialogHeader>
          <div className="space-y-4 py-2">
            <div><Label className="text-neutral-300 text-xs">Display Name</Label>
              <Input value={form.displayName} onChange={e => setForm(p => ({ ...p, displayName: e.target.value }))} className="bg-neutral-800 border-neutral-700 mt-1" placeholder="e.g., Sarah M." data-testid="input-account-displayname" /></div>
            <div><Label className="text-neutral-300 text-xs">Username / Identifier</Label>
              <Input value={form.username} onChange={e => setForm(p => ({ ...p, username: e.target.value }))} className="bg-neutral-800 border-neutral-700 mt-1" placeholder="facebook.com/profile or username" data-testid="input-account-username" /></div>
            <p className="text-neutral-500 text-xs">Credentials are managed on the bot/VPS side. This links the identity to the location for rotation tracking.</p>
          </div>
          <DialogFooter>
            <Button variant="ghost" onClick={() => setOpen(false)}>Cancel</Button>
            <Button onClick={() => addMut.mutate()} disabled={!form.displayName || !form.username || addMut.isPending} data-testid="button-save-account">{addMut.isPending ? "Linking..." : "Link Account"}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function GroupsPanel({ locationId }: { locationId: string }) {
  const qc = useQueryClient();
  const { data: groups = [] } = useQuery({ queryKey: ["fbGroups", locationId], queryFn: () => getFbGroups(locationId) });
  const [singleUrl, setSingleUrl] = useState("");
  const [singleName, setSingleName] = useState("");
  const [bulkText, setBulkText] = useState("");
  const [mode, setMode] = useState<"single" | "bulk">("single");

  const addSingle = useMutation({
    mutationFn: () => createFbGroup(locationId, { name: singleName || singleUrl, groupUrl: singleUrl }),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["fbGroups", locationId] }); setSingleUrl(""); setSingleName(""); toast({ title: "Group added" }); },
    onError: () => toast({ title: "Error", variant: "destructive" }),
  });

  const addBulk = useMutation({
    mutationFn: () => {
      const urls = bulkText.split("\n").map(u => u.trim()).filter(u => u.length > 0);
      return bulkAddFbGroups(locationId, urls);
    },
    onSuccess: (data) => { qc.invalidateQueries({ queryKey: ["fbGroups", locationId] }); setBulkText(""); toast({ title: `${Array.isArray(data) ? data.length : 0} groups added` }); },
    onError: () => toast({ title: "Error", variant: "destructive" }),
  });

  const toggleMut = useMutation({
    mutationFn: ({ id, status }: { id: string; status: string }) => updateFbGroup(id, { status: status === "active" ? "paused" : "active" }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["fbGroups", locationId] }),
  });

  const deleteMut = useMutation({
    mutationFn: deleteFbGroup,
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["fbGroups", locationId] }); toast({ title: "Group removed" }); },
  });

  return (
    <div>
      <div className="flex items-center justify-between mb-4">
        <h3 className="text-white font-semibold text-sm uppercase tracking-widest">Facebook Groups</h3>
        <div className="flex gap-1">
          <Button size="sm" variant={mode === "single" ? "default" : "ghost"} onClick={() => setMode("single")} className="h-8 text-xs">Single</Button>
          <Button size="sm" variant={mode === "bulk" ? "default" : "ghost"} onClick={() => setMode("bulk")} className="h-8 text-xs">Bulk</Button>
        </div>
      </div>

      {mode === "single" ? (
        <div className="flex gap-2 mb-4">
          <Input value={singleName} onChange={e => setSingleName(e.target.value)} placeholder="Group name (optional)" className="bg-neutral-800 border-neutral-700 flex-1" data-testid="input-group-name" />
          <Input value={singleUrl} onChange={e => setSingleUrl(e.target.value)} placeholder="https://facebook.com/groups/..." className="bg-neutral-800 border-neutral-700 flex-1" data-testid="input-group-url" />
          <Button onClick={() => addSingle.mutate()} disabled={!singleUrl || addSingle.isPending} className="shrink-0" data-testid="button-add-group">Add</Button>
        </div>
      ) : (
        <div className="mb-4 space-y-2">
          <Textarea value={bulkText} onChange={e => setBulkText(e.target.value)} placeholder={"Paste Facebook Group URLs, one per line:\nhttps://facebook.com/groups/tampalawn\nhttps://facebook.com/groups/tampaneighbors"} className="bg-neutral-800 border-neutral-700 text-sm font-mono" rows={5} data-testid="input-bulk-groups" />
          <Button onClick={() => addBulk.mutate()} disabled={!bulkText.trim() || addBulk.isPending} data-testid="button-bulk-add-groups">{addBulk.isPending ? "Adding..." : `Add ${bulkText.split("\n").filter(u => u.trim()).length} Groups`}</Button>
        </div>
      )}

      <div className="space-y-2">
        {groups.length === 0 && <p className="text-neutral-500 text-sm py-4 text-center">No groups configured</p>}
        {groups.map(g => (
          <div key={g.id} className="bg-neutral-900 border border-neutral-800 rounded-lg p-3 flex items-center justify-between gap-3" data-testid={`group-row-${g.id}`}>
            <div className="flex items-center gap-3 min-w-0">
              <Globe className="w-4 h-4 text-blue-400 shrink-0" />
              <div className="min-w-0">
                <div className="text-white text-sm font-medium truncate">{g.name}</div>
                <a href={g.groupUrl} target="_blank" rel="noopener noreferrer" className="text-neutral-500 text-xs hover:text-blue-400 flex items-center gap-1 truncate">
                  {g.groupUrl} <ExternalLink className="w-2.5 h-2.5 shrink-0" />
                </a>
              </div>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <Badge variant="outline" className="text-xs text-neutral-400">{g.leadsFound} leads</Badge>
              <AccountStatusBadge status={g.status} />
              <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => toggleMut.mutate({ id: g.id, status: g.status })} data-testid={`toggle-group-${g.id}`}>
                {g.status === "active" ? <Pause className="w-3 h-3" /> : <Play className="w-3 h-3" />}
              </Button>
              <Button variant="ghost" size="icon" className="h-7 w-7 text-red-400 hover:text-red-300" onClick={() => deleteMut.mutate(g.id)} data-testid={`delete-group-${g.id}`}><Trash2 className="w-3 h-3" /></Button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

function LeadFeed({ locationId, clients, accounts, groups }: { locationId: string; clients: (FbClient & { services: FbClientService[] })[]; accounts: FbAccount[]; groups: FbGroup[] }) {
  const [filterClient, setFilterClient] = useState("all");
  const [filterStatus, setFilterStatus] = useState("all");
  const { data: leads = [] } = useQuery({
    queryKey: ["fbLeads", locationId],
    queryFn: () => getFbLeads({ locationId }),
    refetchInterval: 60000,
  });

  const filtered = leads.filter(l => {
    if (filterClient !== "all" && l.clientId !== filterClient) return false;
    if (filterStatus !== "all" && l.commentStatus !== filterStatus) return false;
    return true;
  });

  const getClientName = (id: string | null) => clients.find(c => c.id === id)?.name || "—";
  const getAccountName = (id: string | null) => accounts.find(a => a.id === id)?.displayName || "—";
  const getGroupName = (id: string | null) => groups.find(g => g.id === id)?.name || "—";

  return (
    <div>
      <div className="flex items-center justify-between mb-4">
        <h3 className="text-white font-semibold text-sm uppercase tracking-widest">Lead Feed</h3>
        <div className="flex gap-2">
          <Select value={filterClient} onValueChange={setFilterClient}>
            <SelectTrigger className="bg-neutral-800 border-neutral-700 h-8 text-xs w-36"><SelectValue placeholder="All clients" /></SelectTrigger>
            <SelectContent className="bg-neutral-900 border-neutral-800">
              <SelectItem value="all">All clients</SelectItem>
              {clients.map(c => <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>)}
            </SelectContent>
          </Select>
          <Select value={filterStatus} onValueChange={setFilterStatus}>
            <SelectTrigger className="bg-neutral-800 border-neutral-700 h-8 text-xs w-36"><SelectValue placeholder="All statuses" /></SelectTrigger>
            <SelectContent className="bg-neutral-900 border-neutral-800">
              <SelectItem value="all">All statuses</SelectItem>
              <SelectItem value="pending">Pending</SelectItem>
              <SelectItem value="commented">Commented</SelectItem>
              <SelectItem value="failed">Failed</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>

      <div className="space-y-3">
        {filtered.length === 0 && (
          <div className="text-center py-12 text-neutral-600">
            <Bot className="w-10 h-10 mx-auto mb-3 opacity-40" />
            <p className="text-sm">No leads yet — bot will push leads here as it finds them</p>
          </div>
        )}
        {filtered.map(lead => (
          <div key={lead.id} className="bg-neutral-900 border border-neutral-800 rounded-lg p-4" data-testid={`lead-card-${lead.id}`}>
            <div className="flex items-start justify-between gap-3 mb-3">
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 mb-1 flex-wrap">
                  <span className="text-neutral-400 text-xs font-mono">{lead.postAuthor || "Anonymous"}</span>
                  <span className="text-neutral-600 text-xs">•</span>
                  <span className="text-neutral-500 text-xs">{getGroupName(lead.groupId)}</span>
                  <span className="text-neutral-600 text-xs">•</span>
                  <span className="text-neutral-500 text-xs">{format(new Date(lead.createdAt), "MMM d, h:mm a")}</span>
                </div>
                <p className="text-neutral-300 text-sm leading-relaxed line-clamp-3">{lead.postContent}</p>
                {lead.llmSummary && (
                  <div className="mt-2 bg-blue-500/10 border border-blue-500/20 rounded px-3 py-2">
                    <span className="text-blue-400 text-xs font-medium">AI Summary: </span>
                    <span className="text-blue-300 text-xs">{lead.llmSummary}</span>
                  </div>
                )}
              </div>
              <div className="shrink-0 flex flex-col items-end gap-2">
                <CommentStatusBadge status={lead.commentStatus} />
                {lead.postUrl && (
                  <a href={lead.postUrl} target="_blank" rel="noopener noreferrer" className="text-neutral-500 hover:text-blue-400">
                    <ExternalLink className="w-3 h-3" />
                  </a>
                )}
              </div>
            </div>
            <div className="flex items-center gap-4 flex-wrap text-xs text-neutral-500">
              {lead.serviceDetected && <span className="text-purple-400 font-medium">{lead.serviceDetected}</span>}
              {lead.clientId && <span>Client: <span className="text-neutral-300">{getClientName(lead.clientId)}</span></span>}
              {lead.accountId && <span>Account: <span className="text-neutral-300">{getAccountName(lead.accountId)}</span></span>}
            </div>
            {lead.commentStatus === "commented" && (lead.comment1Text || lead.comment2Text) && (
              <div className="mt-3 grid grid-cols-2 gap-2">
                {lead.comment1Text && (
                  <div className="bg-neutral-950 rounded p-2">
                    <div className="text-neutral-500 text-xs mb-1">Comment 1 {lead.comment1Timestamp ? `· ${format(new Date(lead.comment1Timestamp), "h:mm a")}` : ""}</div>
                    <p className="text-neutral-300 text-xs">{lead.comment1Text}</p>
                  </div>
                )}
                {lead.comment2Text && (
                  <div className="bg-neutral-950 rounded p-2">
                    <div className="text-neutral-500 text-xs mb-1">Comment 2 {lead.comment2Timestamp ? `· ${format(new Date(lead.comment2Timestamp), "h:mm a")}` : ""}</div>
                    <p className="text-neutral-300 text-xs">{lead.comment2Text}</p>
                  </div>
                )}
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}

// ── Location Detail View ──────────────────────────────────────────────────────

function LocationDetail({ location }: { location: FbLocation }) {
  const [tab, setTab] = useState<LocationTab>("overview");
  const { data: clients = [] } = useQuery({ queryKey: ["fbClients", location.id], queryFn: () => getFbClients(location.id) });
  const { data: accounts = [] } = useQuery({ queryKey: ["fbAccounts", location.id], queryFn: () => getFbAccounts(location.id) });
  const { data: groups = [] } = useQuery({ queryKey: ["fbGroups", location.id], queryFn: () => getFbGroups(location.id) });
  const { data: leads = [] } = useQuery({ queryKey: ["fbLeads", location.id], queryFn: () => getFbLeads({ locationId: location.id }), refetchInterval: 60000 });

  const tabs: { key: LocationTab; label: string; icon: React.ReactNode }[] = [
    { key: "overview", label: "Overview", icon: <Activity className="w-3.5 h-3.5" /> },
    { key: "clients", label: `Clients (${clients.length})`, icon: <Users className="w-3.5 h-3.5" /> },
    { key: "accounts", label: `Accounts (${accounts.length})`, icon: <Facebook className="w-3.5 h-3.5" /> },
    { key: "groups", label: `Groups (${groups.length})`, icon: <Globe className="w-3.5 h-3.5" /> },
    { key: "leads", label: `Leads (${leads.length})`, icon: <MessageSquare className="w-3.5 h-3.5" /> },
  ];

  return (
    <div>
      {/* Location header */}
      <div className="flex items-center gap-2 mb-6">
        <MapPin className="w-5 h-5 text-primary" />
        <div>
          <h2 className="text-white text-lg font-bold">{location.name}</h2>
          <p className="text-neutral-400 text-sm">{location.city}, {location.state}</p>
        </div>
        <Badge className={`ml-2 ${location.isActive ? "bg-green-500/20 text-green-400 border-green-500/40" : "bg-neutral-500/20 text-neutral-400 border-neutral-500/40"}`}>
          {location.isActive ? "Active" : "Inactive"}
        </Badge>
      </div>

      {/* Tabs */}
      <div className="flex gap-1 mb-6 border-b border-neutral-800 pb-0">
        {tabs.map(t => (
          <button key={t.key} onClick={() => setTab(t.key)}
            className={`flex items-center gap-1.5 px-3 py-2 text-xs font-medium border-b-2 transition-colors -mb-px ${tab === t.key ? "border-primary text-primary" : "border-transparent text-neutral-400 hover:text-neutral-200"}`}
            data-testid={`tab-${t.key}`}>
            {t.icon}{t.label}
          </button>
        ))}
      </div>

      {tab === "overview" && (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
          {[
            { label: "Active Accounts", value: accounts.filter(a => a.status === "active").length, icon: <Facebook className="w-4 h-4 text-blue-400" /> },
            { label: "Groups Monitored", value: groups.filter(g => g.status === "active").length, icon: <Globe className="w-4 h-4 text-green-400" /> },
            { label: "Clients Configured", value: clients.length, icon: <Users className="w-4 h-4 text-purple-400" /> },
            { label: "Total Leads Found", value: leads.length, icon: <MessageSquare className="w-4 h-4 text-yellow-400" /> },
          ].map(stat => (
            <Card key={stat.label} className="bg-neutral-900 border-neutral-800">
              <CardContent className="p-4 flex items-center gap-3">
                {stat.icon}
                <div>
                  <div className="text-white text-xl font-bold">{stat.value}</div>
                  <div className="text-neutral-400 text-xs">{stat.label}</div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {tab === "clients" && <ClientsPanel locationId={location.id} />}
      {tab === "accounts" && <AccountsPanel locationId={location.id} />}
      {tab === "groups" && <GroupsPanel locationId={location.id} />}
      {tab === "leads" && <LeadFeed locationId={location.id} clients={clients} accounts={accounts} groups={groups} />}
    </div>
  );
}

// ── Add Location Modal ────────────────────────────────────────────────────────

function AddLocationModal({ open, onClose, onCreated }: { open: boolean; onClose: () => void; onCreated: (loc: FbLocation) => void }) {
  const [form, setForm] = useState({ name: "", city: "", state: "" });

  const createMut = useMutation({
    mutationFn: () => createFbLocation({ name: form.name, city: form.city, state: form.state, isActive: true }),
    onSuccess: (loc) => { onCreated(loc); setForm({ name: "", city: "", state: "" }); onClose(); toast({ title: "Location created", description: `${loc.name} is now ready to configure` }); },
    onError: () => toast({ title: "Error", variant: "destructive" }),
  });

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="bg-neutral-900 border-neutral-800">
        <DialogHeader><DialogTitle className="text-white">Add New Location</DialogTitle></DialogHeader>
        <div className="space-y-4 py-2">
          <div><Label className="text-neutral-300 text-xs">Location Name</Label>
            <Input value={form.name} onChange={e => setForm(p => ({ ...p, name: e.target.value }))} className="bg-neutral-800 border-neutral-700 mt-1" placeholder="e.g., Tampa" data-testid="input-location-name" /></div>
          <div className="grid grid-cols-2 gap-3">
            <div><Label className="text-neutral-300 text-xs">City</Label>
              <Input value={form.city} onChange={e => setForm(p => ({ ...p, city: e.target.value }))} className="bg-neutral-800 border-neutral-700 mt-1" placeholder="Tampa" data-testid="input-location-city" /></div>
            <div><Label className="text-neutral-300 text-xs">State</Label>
              <Input value={form.state} onChange={e => setForm(p => ({ ...p, state: e.target.value }))} className="bg-neutral-800 border-neutral-700 mt-1" placeholder="FL" data-testid="input-location-state" /></div>
          </div>
        </div>
        <DialogFooter>
          <Button variant="ghost" onClick={onClose}>Cancel</Button>
          <Button onClick={() => createMut.mutate()} disabled={!form.name || !form.city || !form.state || createMut.isPending} data-testid="button-create-location">
            {createMut.isPending ? "Creating..." : "Create Location"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

// ── Main Component ────────────────────────────────────────────────────────────

export default function DashboardScraper() {
  const qc = useQueryClient();
  const [section, setSection] = useState<Section>("locations");
  const [selectedLocationId, setSelectedLocationId] = useState<string | null>(null);
  const [addLocOpen, setAddLocOpen] = useState(false);
  const [commentLogFilter, setCommentLogFilter] = useState("all");

  const { data: locations = [], isLoading: locsLoading } = useQuery({
    queryKey: ["fbLocations"],
    queryFn: getFbLocations,
  });

  const { data: allLeads = [] } = useQuery({
    queryKey: ["fbLeads", "global"],
    queryFn: () => getFbLeads(),
    refetchInterval: 60000,
    enabled: section === "activity",
  });

  const { data: commentLogs = [] } = useQuery({
    queryKey: ["fbCommentLogs", commentLogFilter],
    queryFn: () => getFbCommentLogs(commentLogFilter !== "all" ? commentLogFilter : undefined),
    enabled: section === "comments",
  });

  const selectedLocation = locations.find(l => l.id === selectedLocationId) || null;

  const deleteMut = useMutation({
    mutationFn: deleteFbLocation,
    onSuccess: (_, id) => {
      qc.invalidateQueries({ queryKey: ["fbLocations"] });
      if (selectedLocationId === id) setSelectedLocationId(null);
      toast({ title: "Location deleted" });
    },
  });

  const toggleMut = useMutation({
    mutationFn: ({ id, isActive }: { id: string; isActive: boolean }) => updateFbLocation(id, { isActive: !isActive }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["fbLocations"] }),
  });

  return (
    <DashboardLayout>
      <div className="min-h-screen bg-neutral-950">
        {/* Top Navigation */}
        <div className="border-b border-neutral-800 bg-neutral-950 px-6 py-3 flex items-center justify-between">
          <div className="flex items-center gap-1">
            <Bot className="w-5 h-5 text-primary mr-3" />
            {(["locations", "activity", "comments"] as Section[]).map(s => {
              const labels: Record<Section, { label: string; icon: React.ReactNode }> = {
                locations: { label: "Locations", icon: <MapPin className="w-3.5 h-3.5" /> },
                activity: { label: "Global Activity Feed", icon: <Activity className="w-3.5 h-3.5" /> },
                comments: { label: "Bot Comment Log", icon: <List className="w-3.5 h-3.5" /> },
              };
              return (
                <button key={s} onClick={() => setSection(s)}
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded text-sm transition-colors ${section === s ? "bg-neutral-800 text-white" : "text-neutral-400 hover:text-neutral-200"}`}
                  data-testid={`nav-${s}`}>
                  {labels[s].icon}{labels[s].label}
                </button>
              );
            })}
          </div>
          <Button size="sm" onClick={() => setAddLocOpen(true)} className="gap-1.5" data-testid="button-add-location">
            <Plus className="w-4 h-4" /> Add New Location
          </Button>
        </div>

        <div className="flex h-[calc(100vh-56px-56px)]">

          {/* ── Locations Section ── */}
          {section === "locations" && (
            <>
              {/* Sidebar */}
              <div className="w-64 border-r border-neutral-800 bg-neutral-950 flex flex-col shrink-0">
                <div className="p-4 border-b border-neutral-800">
                  <p className="text-neutral-500 text-xs uppercase tracking-widest">Markets</p>
                </div>
                <div className="flex-1 overflow-y-auto p-2">
                  {locsLoading && <p className="text-neutral-600 text-xs p-3">Loading...</p>}
                  {!locsLoading && locations.length === 0 && (
                    <div className="p-4 text-center">
                      <p className="text-neutral-600 text-xs">No locations yet.</p>
                      <Button size="sm" variant="ghost" className="mt-2 text-xs gap-1" onClick={() => setAddLocOpen(true)}>
                        <Plus className="w-3 h-3" /> Add one
                      </Button>
                    </div>
                  )}
                  {locations.map(loc => (
                    <div key={loc.id}
                      className={`group flex items-center justify-between px-3 py-2.5 rounded-lg cursor-pointer transition-colors mb-0.5 ${selectedLocationId === loc.id ? "bg-neutral-800 text-white" : "text-neutral-400 hover:bg-neutral-900 hover:text-neutral-200"}`}
                      onClick={() => setSelectedLocationId(loc.id)}
                      data-testid={`location-item-${loc.id}`}>
                      <div className="flex items-center gap-2 min-w-0">
                        <MapPin className="w-3.5 h-3.5 shrink-0" />
                        <div className="min-w-0">
                          <div className="text-sm font-medium truncate">{loc.name}</div>
                          <div className="text-xs text-neutral-600 truncate">{loc.city}, {loc.state}</div>
                        </div>
                      </div>
                      <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                        <button onClick={e => { e.stopPropagation(); toggleMut.mutate({ id: loc.id, isActive: loc.isActive }); }}
                          className="p-1 hover:text-yellow-400 transition-colors" data-testid={`toggle-location-${loc.id}`}>
                          {loc.isActive ? <Pause className="w-3 h-3" /> : <Play className="w-3 h-3" />}
                        </button>
                        <button onClick={e => { e.stopPropagation(); if (confirm(`Delete ${loc.name}?`)) deleteMut.mutate(loc.id); }}
                          className="p-1 hover:text-red-400 transition-colors" data-testid={`delete-location-${loc.id}`}>
                          <Trash2 className="w-3 h-3" />
                        </button>
                        <ChevronRight className="w-3 h-3" />
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Main panel */}
              <div className="flex-1 overflow-y-auto p-6">
                {!selectedLocation ? (
                  <div className="flex flex-col items-center justify-center h-full text-center">
                    <MapPin className="w-12 h-12 text-neutral-700 mb-4" />
                    <h3 className="text-neutral-400 text-lg font-medium mb-2">Select a location</h3>
                    <p className="text-neutral-600 text-sm max-w-sm mb-6">Choose a market from the sidebar to view and configure its clients, accounts, groups, and lead feed.</p>
                    <Button onClick={() => setAddLocOpen(true)} className="gap-1.5"><Plus className="w-4 h-4" /> Add New Location</Button>
                  </div>
                ) : (
                  <LocationDetail key={selectedLocation.id} location={selectedLocation} />
                )}
              </div>
            </>
          )}

          {/* ── Global Activity Feed ── */}
          {section === "activity" && (
            <div className="flex-1 overflow-y-auto p-6">
              <div className="max-w-4xl mx-auto">
                <div className="flex items-center justify-between mb-6">
                  <div>
                    <h2 className="text-white text-xl font-bold">Global Activity Feed</h2>
                    <p className="text-neutral-400 text-sm">All qualified leads across all locations · auto-refreshes every 60s</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <Badge variant="outline" className="text-neutral-400">{allLeads.length} total</Badge>
                    <Button size="sm" variant="ghost" onClick={() => qc.invalidateQueries({ queryKey: ["fbLeads", "global"] })} className="gap-1 h-8">
                      <RefreshCw className="w-3.5 h-3.5" /> Refresh
                    </Button>
                  </div>
                </div>

                <div className="space-y-4">
                  {allLeads.length === 0 && (
                    <div className="text-center py-16 text-neutral-600">
                      <Activity className="w-10 h-10 mx-auto mb-3 opacity-40" />
                      <p className="text-sm">No leads yet. The bot will push qualified posts here in real time.</p>
                    </div>
                  )}
                  {allLeads.map(lead => {
                    const loc = locations.find(l => l.id === lead.locationId);
                    return (
                      <div key={lead.id} className="bg-neutral-900 border border-neutral-800 rounded-lg p-4" data-testid={`activity-lead-${lead.id}`}>
                        <div className="flex items-start justify-between gap-3 mb-2">
                          <div className="flex items-center gap-2 flex-wrap">
                            {loc && <Badge variant="outline" className="text-xs text-blue-400 border-blue-500/30">{loc.name}</Badge>}
                            {lead.serviceDetected && <Badge variant="outline" className="text-xs text-purple-400 border-purple-500/30">{lead.serviceDetected}</Badge>}
                            <span className="text-neutral-500 text-xs">{lead.postAuthor || "Anonymous"} · {format(new Date(lead.createdAt), "MMM d, h:mm a")}</span>
                          </div>
                          <CommentStatusBadge status={lead.commentStatus} />
                        </div>
                        <p className="text-neutral-300 text-sm line-clamp-3 mb-2">{lead.postContent}</p>
                        {lead.llmSummary && (
                          <p className="text-blue-400 text-xs"><span className="font-medium">AI: </span>{lead.llmSummary}</p>
                        )}
                        {lead.postUrl && (
                          <a href={lead.postUrl} target="_blank" rel="noopener noreferrer" className="text-neutral-600 hover:text-blue-400 text-xs flex items-center gap-1 mt-2">
                            <ExternalLink className="w-2.5 h-2.5" /> View original post
                          </a>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {/* ── Bot Comment Log ── */}
          {section === "comments" && (
            <div className="flex-1 overflow-y-auto p-6">
              <div className="max-w-7xl mx-auto">
                <div className="flex items-center justify-between mb-6">
                  <div>
                    <h2 className="text-white text-xl font-bold">Bot Comment Activity Log</h2>
                    <p className="text-neutral-400 text-sm">Every comment posted by the bot across all locations</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <Select value={commentLogFilter} onValueChange={setCommentLogFilter}>
                      <SelectTrigger className="bg-neutral-800 border-neutral-700 h-8 text-xs w-44"><SelectValue placeholder="All locations" /></SelectTrigger>
                      <SelectContent className="bg-neutral-900 border-neutral-800">
                        <SelectItem value="all">All locations</SelectItem>
                        {locations.map(l => <SelectItem key={l.id} value={l.id}>{l.name}</SelectItem>)}
                      </SelectContent>
                    </Select>
                    <Badge variant="outline" className="text-neutral-400">{commentLogs.length} comments</Badge>
                  </div>
                </div>

                <div className="bg-neutral-900 border border-neutral-800 rounded-lg overflow-hidden">
                  <Table>
                    <TableHeader>
                      <TableRow className="border-neutral-800 hover:bg-transparent">
                        <TableHead className="text-neutral-400 text-xs">Timestamp</TableHead>
                        <TableHead className="text-neutral-400 text-xs">Location</TableHead>
                        <TableHead className="text-neutral-400 text-xs">Group</TableHead>
                        <TableHead className="text-neutral-400 text-xs">Post Author</TableHead>
                        <TableHead className="text-neutral-400 text-xs">#</TableHead>
                        <TableHead className="text-neutral-400 text-xs">Comment Text</TableHead>
                        <TableHead className="text-neutral-400 text-xs">Post</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {commentLogs.length === 0 && (
                        <TableRow className="border-neutral-800">
                          <TableCell colSpan={7} className="text-center text-neutral-600 py-12 text-sm">No comments logged yet</TableCell>
                        </TableRow>
                      )}
                      {commentLogs.map(log => {
                        const loc = locations.find(l => l.id === log.locationId);
                        return (
                          <TableRow key={log.id} className="border-neutral-800" data-testid={`comment-log-${log.id}`}>
                            <TableCell className="text-neutral-400 text-xs font-mono whitespace-nowrap">{format(new Date(log.postedAt), "MMM d HH:mm")}</TableCell>
                            <TableCell className="text-neutral-300 text-xs">{loc?.name || "—"}</TableCell>
                            <TableCell className="text-neutral-300 text-xs max-w-[120px] truncate">{log.groupName || "—"}</TableCell>
                            <TableCell className="text-neutral-300 text-xs">{log.postAuthor || "—"}</TableCell>
                            <TableCell><Badge variant="outline" className="text-xs">{log.commentNumber}</Badge></TableCell>
                            <TableCell className="text-neutral-300 text-xs max-w-xs">
                              <span className="line-clamp-2">{log.commentText}</span>
                            </TableCell>
                            <TableCell>
                              {log.postUrl && (
                                <a href={log.postUrl} target="_blank" rel="noopener noreferrer" className="text-neutral-500 hover:text-blue-400">
                                  <ExternalLink className="w-3 h-3" />
                                </a>
                              )}
                            </TableCell>
                          </TableRow>
                        );
                      })}
                    </TableBody>
                  </Table>
                </div>
              </div>
            </div>
          )}
        </div>

        <AddLocationModal
          open={addLocOpen}
          onClose={() => setAddLocOpen(false)}
          onCreated={(loc) => { qc.invalidateQueries({ queryKey: ["fbLocations"] }); setSelectedLocationId(loc.id); setSection("locations"); }}
        />
      </div>
    </DashboardLayout>
  );
}
