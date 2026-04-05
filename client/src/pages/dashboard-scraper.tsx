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
  ChevronRight, X, ExternalLink, RefreshCw, LayoutDashboard, Radar,
  Shield, TriangleAlert, Zap, Target, TrendingUp, Filter, Eye,
  CircleDot, CheckCheck, Ban, Loader2
} from "lucide-react";
import {
  getFbLocations, createFbLocation, updateFbLocation, deleteFbLocation,
  getFbClients, createFbClient, updateFbClient, deleteFbClient,
  getFbAccounts, createFbAccount, updateFbAccount, deleteFbAccount,
  getFbGroups, createFbGroup, bulkAddFbGroups, updateFbGroup, deleteFbGroup,
  getFbLeads, getFbCommentLogs,
  getGhostScraperStats, getGsOpportunities, updateGsOpportunity,
  getGsErrors, resolveGsError,
  startScoutJob, getScoutJob,
  type FbLocation, type FbClient, type FbClientService, type FbAccount,
  type FbGroup, type FbLead, type FbCommentLog, type FbSystemError,
  type FbScoutJob, type FbScoutResult
} from "@/lib/api";

type Section = "dashboard" | "radar" | "locations" | "errors" | "comments";
type LocationTab = "overview" | "clients" | "accounts" | "groups" | "leads";

// ── Status helpers ────────────────────────────────────────────────────────────

const OPPORTUNITY_STATUSES = ["new", "qualified", "reviewed", "action_pending", "action_completed", "not_a_fit", "error", "closed"] as const;
const ACTION_STATES = ["none", "queued", "attempted", "completed", "failed"] as const;
const GROUP_CATEGORIES = ["contractor", "homeowner", "community", "niche", "other"] as const;

function statusColor(status: string): string {
  switch (status) {
    case "new": return "bg-neutral-500/20 text-neutral-300 border-neutral-500/40";
    case "qualified": return "bg-blue-500/20 text-blue-400 border-blue-500/40";
    case "reviewed": return "bg-purple-500/20 text-purple-400 border-purple-500/40";
    case "action_pending": return "bg-yellow-500/20 text-yellow-400 border-yellow-500/40";
    case "action_completed": return "bg-green-500/20 text-green-400 border-green-500/40";
    case "not_a_fit": return "bg-neutral-800/60 text-neutral-500 border-neutral-700/40";
    case "error": return "bg-red-500/20 text-red-400 border-red-500/40";
    case "closed": return "bg-neutral-900/80 text-neutral-600 border-neutral-800";
    default: return "bg-neutral-500/20 text-neutral-400 border-neutral-500/40";
  }
}

function actionStateColor(state: string): string {
  switch (state) {
    case "none": return "bg-neutral-800 text-neutral-500";
    case "queued": return "bg-yellow-500/20 text-yellow-400";
    case "attempted": return "bg-orange-500/20 text-orange-400";
    case "completed": return "bg-green-500/20 text-green-400";
    case "failed": return "bg-red-500/20 text-red-400";
    default: return "bg-neutral-800 text-neutral-500";
  }
}

function severityColor(sev: string): string {
  switch (sev) {
    case "critical": return "bg-red-600/30 text-red-300 border-red-600/40";
    case "error": return "bg-red-500/20 text-red-400 border-red-500/40";
    case "warning": return "bg-yellow-500/20 text-yellow-400 border-yellow-500/40";
    case "info": return "bg-blue-500/20 text-blue-400 border-blue-500/40";
    default: return "bg-neutral-500/20 text-neutral-400 border-neutral-500/40";
  }
}

function StatusBadge({ status }: { status: string }) {
  return <Badge className={`text-xs ${statusColor(status)}`}>{status.replace(/_/g, " ")}</Badge>;
}
function ActionStateBadge({ state }: { state: string }) {
  return <span className={`text-xs px-2 py-0.5 rounded font-medium ${actionStateColor(state)}`}>{state.replace(/_/g, " ")}</span>;
}
function CommentStatusBadge({ status }: { status: string }) {
  if (status === "commented") return <Badge className="bg-green-500/20 text-green-400 border-green-500/40 text-xs"><CheckCircle2 className="w-3 h-3 mr-1" />Commented</Badge>;
  if (status === "failed") return <Badge className="bg-red-500/20 text-red-400 border-red-500/40 text-xs"><AlertCircle className="w-3 h-3 mr-1" />Failed</Badge>;
  return <Badge className="bg-yellow-500/20 text-yellow-400 border-yellow-500/40 text-xs"><Clock className="w-3 h-3 mr-1" />Pending</Badge>;
}
function AccountStatusBadge({ status }: { status: string }) {
  if (status === "active") return <Badge className="bg-green-500/20 text-green-400 border-green-500/40 text-xs">Active</Badge>;
  return <Badge className="bg-neutral-500/20 text-neutral-400 border-neutral-500/40 text-xs">Paused</Badge>;
}
function ScoreBadge({ score }: { score: number | null | undefined }) {
  if (score === null || score === undefined) return null;
  const color = score >= 80 ? "bg-green-500/20 text-green-400" : score >= 50 ? "bg-yellow-500/20 text-yellow-400" : "bg-red-500/20 text-red-400";
  return <span className={`text-xs px-2 py-0.5 rounded font-mono font-bold ${color}`}>{score}</span>;
}

// ── Dashboard Section ─────────────────────────────────────────────────────────

function ScraperDashboard({ locations }: { locations: FbLocation[] }) {
  const { data: stats, isLoading } = useQuery({
    queryKey: ["ghostScraperStats"],
    queryFn: getGhostScraperStats,
    refetchInterval: 60000,
  });

  const statCards = stats ? [
    { label: "Active Markets", value: stats.activeMarkets, sub: `${stats.totalMarkets} total`, icon: <MapPin className="w-4 h-4 text-blue-400" />, color: "blue" },
    { label: "Active Clients", value: stats.activeClients, sub: `${stats.totalClients} total`, icon: <Users className="w-4 h-4 text-purple-400" />, color: "purple" },
    { label: "Active Groups", value: stats.activeGroups, sub: `${stats.totalGroups} total`, icon: <Globe className="w-4 h-4 text-green-400" />, color: "green" },
    { label: "Opportunities Today", value: stats.opportunitiesToday, sub: `${stats.opportunitiesThisWeek} this week`, icon: <Target className="w-4 h-4 text-yellow-400" />, color: "yellow" },
    { label: "Qualified Today", value: stats.qualifiedToday, sub: "status = qualified", icon: <CheckCheck className="w-4 h-4 text-cyan-400" />, color: "cyan" },
    { label: "Actions Completed", value: stats.actionCompletedToday, sub: "today", icon: <Zap className="w-4 h-4 text-lime-400" />, color: "lime" },
    { label: "Errors Today", value: stats.errorsToday, sub: `${stats.unresolvedErrors} unresolved`, icon: <TriangleAlert className="w-4 h-4 text-red-400" />, color: "red" },
  ] : [];

  return (
    <div className="flex-1 overflow-y-auto p-6">
      <div className="max-w-6xl mx-auto">
        <div className="flex items-center justify-between mb-6">
          <div>
            <h2 className="text-white text-xl font-bold">Ghost Scraper Dashboard</h2>
            <p className="text-neutral-400 text-sm">Control center overview · auto-refreshes every 60s</p>
          </div>
        </div>

        {isLoading && <p className="text-neutral-500 text-sm">Loading stats...</p>}

        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-8">
          {statCards.map(card => (
            <Card key={card.label} className="bg-neutral-900 border-neutral-800">
              <CardContent className="p-4">
                <div className="flex items-center gap-2 mb-2">{card.icon}<span className="text-neutral-400 text-xs uppercase tracking-widest">{card.label}</span></div>
                <div className="text-white text-2xl font-bold mb-0.5">{card.value}</div>
                <div className="text-neutral-600 text-xs">{card.sub}</div>
              </CardContent>
            </Card>
          ))}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <Card className="bg-neutral-900 border-neutral-800">
            <CardHeader className="pb-3"><CardTitle className="text-white text-sm">Markets at a Glance</CardTitle></CardHeader>
            <CardContent>
              <div className="space-y-2">
                {locations.length === 0 && <p className="text-neutral-600 text-sm text-center py-4">No markets configured</p>}
                {locations.map(loc => (
                  <div key={loc.id} className="flex items-center justify-between py-2 border-b border-neutral-800 last:border-0">
                    <div className="flex items-center gap-2">
                      <MapPin className="w-3.5 h-3.5 text-neutral-500" />
                      <span className="text-neutral-200 text-sm">{loc.name}</span>
                      <span className="text-neutral-600 text-xs">{loc.city}, {loc.state}</span>
                    </div>
                    <Badge className={loc.isActive ? "bg-green-500/20 text-green-400 border-green-500/40 text-xs" : "bg-neutral-700/40 text-neutral-500 text-xs"}>
                      {loc.isActive ? "Active" : "Inactive"}
                    </Badge>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>

          <Card className="bg-neutral-900 border-neutral-800">
            <CardHeader className="pb-3"><CardTitle className="text-white text-sm">Bot API Reference — <code className="text-primary font-normal">/api/ghost-scraper/*</code></CardTitle></CardHeader>
            <CardContent>
              <div className="mb-3 px-3 py-2 bg-yellow-500/8 border border-yellow-500/20 rounded text-xs font-mono">
                <span className="text-yellow-400 font-semibold">Required header: </span>
                <span className="text-yellow-300">X-GS-API-Key: &lt;GHOST_SCRAPER_API_KEY&gt;</span>
                <div className="text-yellow-700 text-[10px] mt-0.5">Required for all /config/* routes and bot write routes (POST/PATCH below)</div>
              </div>
              <div className="text-neutral-600 text-[10px] uppercase tracking-widest mb-2 px-1">Config reads</div>
              <div className="space-y-0 text-xs font-mono mb-3">
                {[
                  ["GET", "/api/ghost-scraper/config/markets", "All markets (locations)"],
                  ["GET", "/api/ghost-scraper/config/markets/:id/clients", "Clients + services for a market"],
                  ["GET", "/api/ghost-scraper/config/markets/:id/accounts", "Account slots for a market"],
                  ["GET", "/api/ghost-scraper/config/markets/:id/groups", "Groups for a market"],
                  ["GET", "/api/ghost-scraper/config/qualification-prompt/:clientId", "Qual rules for LLM"],
                  ["GET", "/api/ghost-scraper/config/leads/exists?postUrl=...", "Dedup check by postUrl"],
                ].map(([method, path, desc]) => (
                  <div key={path} className="flex items-start gap-2 py-1.5 border-b border-neutral-800/40 last:border-0">
                    <span className="shrink-0 px-1.5 py-0.5 rounded text-[10px] font-bold bg-blue-500/20 text-blue-400">{method}</span>
                    <div>
                      <div className="text-neutral-300">{path}</div>
                      <div className="text-neutral-600 text-[10px]">{desc}</div>
                    </div>
                  </div>
                ))}
              </div>
              <div className="text-neutral-600 text-[10px] uppercase tracking-widest mb-2 px-1">Data writes</div>
              <div className="space-y-0 text-xs font-mono">
                {[
                  ["POST", "/api/ghost-scraper/opportunities", "Ingest opportunity (dedup by postUrl)"],
                  ["PATCH", "/api/ghost-scraper/opportunities/:id", "Update status / actionState"],
                  ["POST", "/api/ghost-scraper/opportunity-actions", "Log action attempt"],
                  ["POST", "/api/ghost-scraper/errors", "Log system error"],
                  ["PATCH", "/api/ghost-scraper/groups/:id/scan-meta", "Update group scan timestamps"],
                  ["PATCH", "/api/ghost-scraper/account-slots/:id/link-meta", "Update account slot metadata"],
                ].map(([method, path, desc]) => (
                  <div key={path} className="flex items-start gap-2 py-1.5 border-b border-neutral-800/40 last:border-0">
                    <span className={`shrink-0 px-1.5 py-0.5 rounded text-[10px] font-bold ${method === "POST" ? "bg-green-500/20 text-green-400" : "bg-yellow-500/20 text-yellow-400"}`}>{method}</span>
                    <div>
                      <div className="text-neutral-300">{path}</div>
                      <div className="text-neutral-600 text-[10px]">{desc}</div>
                    </div>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}

// ── Opportunity Radar ─────────────────────────────────────────────────────────

function OpportunityRadar({ locations }: { locations: FbLocation[] }) {
  const qc = useQueryClient();
  const [filterLocation, setFilterLocation] = useState("all");
  const [filterStatus, setFilterStatus] = useState("all");
  const [filterActionState, setFilterActionState] = useState("all");
  const [sortBy, setSortBy] = useState<"newest" | "score">("newest");

  const filters: Record<string, string> = {};
  if (filterLocation !== "all") filters.locationId = filterLocation;
  if (filterStatus !== "all") filters.status = filterStatus;
  if (filterActionState !== "all") filters.actionState = filterActionState;

  const { data: opportunities = [], isLoading } = useQuery({
    queryKey: ["gsOpportunities", filters],
    queryFn: () => getGsOpportunities(Object.keys(filters).length ? filters : undefined),
    refetchInterval: 60000,
  });

  const updateStatusMut = useMutation({
    mutationFn: ({ id, status }: { id: string; status: string }) => updateGsOpportunity(id, { status } as any),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["gsOpportunities"] }); toast({ title: "Status updated" }); },
    onError: () => toast({ title: "Error", variant: "destructive" }),
  });

  const sorted = [...opportunities].sort((a, b) => {
    if (sortBy === "score") return (b.qualificationScore ?? 0) - (a.qualificationScore ?? 0);
    return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
  });

  const getLocationName = (id: string) => locations.find(l => l.id === id)?.name || id;

  return (
    <div className="flex-1 overflow-y-auto p-6">
      <div className="max-w-5xl mx-auto">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h2 className="text-white text-xl font-bold flex items-center gap-2"><Radar className="w-5 h-5 text-primary" />Lead Radar</h2>
            <p className="text-neutral-400 text-sm">All opportunities across all markets · auto-refreshes every 60s</p>
          </div>
          <div className="flex items-center gap-2">
            <Badge variant="outline" className="text-neutral-400">{opportunities.length} total</Badge>
            <Button size="sm" variant="ghost" onClick={() => qc.invalidateQueries({ queryKey: ["gsOpportunities"] })} className="gap-1 h-8">
              <RefreshCw className="w-3.5 h-3.5" /> Refresh
            </Button>
          </div>
        </div>

        {/* Filters */}
        <div className="flex flex-wrap gap-2 mb-5 p-3 bg-neutral-900/60 border border-neutral-800 rounded-lg">
          <Select value={filterLocation} onValueChange={setFilterLocation}>
            <SelectTrigger className="bg-neutral-800 border-neutral-700 h-8 text-xs w-36"><SelectValue placeholder="All markets" /></SelectTrigger>
            <SelectContent className="bg-neutral-900 border-neutral-800">
              <SelectItem value="all">All markets</SelectItem>
              {locations.map(l => <SelectItem key={l.id} value={l.id}>{l.name}</SelectItem>)}
            </SelectContent>
          </Select>
          <Select value={filterStatus} onValueChange={setFilterStatus}>
            <SelectTrigger className="bg-neutral-800 border-neutral-700 h-8 text-xs w-36"><SelectValue placeholder="All statuses" /></SelectTrigger>
            <SelectContent className="bg-neutral-900 border-neutral-800">
              <SelectItem value="all">All statuses</SelectItem>
              {OPPORTUNITY_STATUSES.map(s => <SelectItem key={s} value={s}>{s.replace(/_/g, " ")}</SelectItem>)}
            </SelectContent>
          </Select>
          <Select value={filterActionState} onValueChange={setFilterActionState}>
            <SelectTrigger className="bg-neutral-800 border-neutral-700 h-8 text-xs w-36"><SelectValue placeholder="All actions" /></SelectTrigger>
            <SelectContent className="bg-neutral-900 border-neutral-800">
              <SelectItem value="all">All actions</SelectItem>
              {ACTION_STATES.map(s => <SelectItem key={s} value={s}>{s.replace(/_/g, " ")}</SelectItem>)}
            </SelectContent>
          </Select>
          <Select value={sortBy} onValueChange={v => setSortBy(v as typeof sortBy)}>
            <SelectTrigger className="bg-neutral-800 border-neutral-700 h-8 text-xs w-36"><SelectValue /></SelectTrigger>
            <SelectContent className="bg-neutral-900 border-neutral-800">
              <SelectItem value="newest">Newest first</SelectItem>
              <SelectItem value="score">Highest score</SelectItem>
            </SelectContent>
          </Select>
          {(filterLocation !== "all" || filterStatus !== "all" || filterActionState !== "all") && (
            <Button size="sm" variant="ghost" onClick={() => { setFilterLocation("all"); setFilterStatus("all"); setFilterActionState("all"); }} className="h-8 text-xs gap-1 text-neutral-500">
              <X className="w-3 h-3" /> Clear
            </Button>
          )}
        </div>

        {isLoading && <div className="text-center py-12 text-neutral-600"><Loader2 className="w-8 h-8 mx-auto mb-3 animate-spin opacity-40" /><p className="text-sm">Loading...</p></div>}

        <div className="space-y-3">
          {!isLoading && sorted.length === 0 && (
            <div className="text-center py-16 text-neutral-600">
              <Radar className="w-10 h-10 mx-auto mb-3 opacity-30" />
              <p className="text-sm">No opportunities match these filters</p>
            </div>
          )}
          {sorted.map(opp => (
            <div key={opp.id} className="bg-neutral-900 border border-neutral-800 rounded-lg p-4" data-testid={`radar-opp-${opp.id}`}>
              <div className="flex items-start justify-between gap-3 mb-2">
                <div className="flex items-center gap-2 flex-wrap min-w-0">
                  <Badge variant="outline" className="text-xs text-blue-400 border-blue-500/30 shrink-0">{getLocationName(opp.locationId)}</Badge>
                  {opp.serviceDetected && <Badge variant="outline" className="text-xs text-purple-400 border-purple-500/30 shrink-0">{opp.serviceDetected}</Badge>}
                  <span className="text-neutral-500 text-xs">{opp.postAuthor || "Anonymous"}</span>
                  <span className="text-neutral-700 text-xs">·</span>
                  <span className="text-neutral-600 text-xs">{format(new Date(opp.createdAt), "MMM d, h:mm a")}</span>
                  {opp.qualificationScore !== null && opp.qualificationScore !== undefined && (
                    <><span className="text-neutral-700 text-xs">·</span><span className="text-neutral-500 text-xs">Score:</span><ScoreBadge score={opp.qualificationScore} /></>
                  )}
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <StatusBadge status={opp.status} />
                  <ActionStateBadge state={opp.actionState} />
                  {opp.postUrl && (
                    <a href={opp.postUrl} target="_blank" rel="noopener noreferrer" className="text-neutral-500 hover:text-blue-400">
                      <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                  )}
                </div>
              </div>

              <p className="text-neutral-300 text-sm leading-relaxed line-clamp-3 mb-2">{opp.postContent}</p>

              {opp.qualificationReasonSummary && (
                <div className="mb-2 bg-blue-500/8 border border-blue-500/20 rounded px-3 py-2">
                  <span className="text-blue-400 text-xs font-medium">Qualification: </span>
                  <span className="text-blue-300 text-xs">{opp.qualificationReasonSummary}</span>
                </div>
              )}
              {opp.llmSummary && (
                <div className="mb-2 bg-neutral-800/60 border border-neutral-700/40 rounded px-3 py-2">
                  <span className="text-neutral-400 text-xs font-medium">AI Summary: </span>
                  <span className="text-neutral-300 text-xs">{opp.llmSummary}</span>
                </div>
              )}

              {/* Quick status update */}
              <div className="flex items-center gap-2 mt-2 pt-2 border-t border-neutral-800">
                <span className="text-neutral-600 text-xs">Update:</span>
                <div className="flex gap-1 flex-wrap">
                  {OPPORTUNITY_STATUSES.filter(s => s !== opp.status).slice(0, 4).map(s => (
                    <button key={s} onClick={() => updateStatusMut.mutate({ id: opp.id, status: s })}
                      className="text-xs px-2 py-0.5 rounded border border-neutral-700 text-neutral-500 hover:border-neutral-500 hover:text-neutral-300 transition-colors"
                      data-testid={`status-btn-${s}-${opp.id}`}>
                      {s.replace(/_/g, " ")}
                    </button>
                  ))}
                </div>
                <CommentStatusBadge status={opp.commentStatus} />
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

// ── Error Center ──────────────────────────────────────────────────────────────

function ErrorCenter({ locations }: { locations: FbLocation[] }) {
  const qc = useQueryClient();
  const [filterMarket, setFilterMarket] = useState("all");
  const [filterSeverity, setFilterSeverity] = useState("all");
  const [filterResolved, setFilterResolved] = useState<"all" | "unresolved" | "resolved">("unresolved");

  const filters: { marketId?: string; severity?: string; resolved?: boolean } = {};
  if (filterMarket !== "all") filters.marketId = filterMarket;
  if (filterSeverity !== "all") filters.severity = filterSeverity;
  if (filterResolved === "unresolved") filters.resolved = false;
  if (filterResolved === "resolved") filters.resolved = true;

  const { data: errors = [], isLoading } = useQuery({
    queryKey: ["gsErrors", filters],
    queryFn: () => getGsErrors(filters),
    refetchInterval: 60000,
  });

  const resolveMut = useMutation({
    mutationFn: (id: string) => resolveGsError(id),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["gsErrors"] }); toast({ title: "Error resolved" }); },
    onError: () => toast({ title: "Failed to resolve", variant: "destructive" }),
  });

  const getMarketName = (id: string | null) => id ? locations.find(l => l.id === id)?.name || id : "—";

  return (
    <div className="flex-1 overflow-y-auto p-6">
      <div className="max-w-6xl mx-auto">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h2 className="text-white text-xl font-bold flex items-center gap-2"><Shield className="w-5 h-5 text-red-400" />Error Center</h2>
            <p className="text-neutral-400 text-sm">System errors and exceptions from all sources</p>
          </div>
          <div className="flex items-center gap-2">
            <Badge variant="outline" className={errors.filter(e => !e.resolved).length > 0 ? "text-red-400 border-red-500/40" : "text-neutral-400"}>
              {errors.filter(e => !e.resolved).length} unresolved
            </Badge>
            <Button size="sm" variant="ghost" onClick={() => qc.invalidateQueries({ queryKey: ["gsErrors"] })} className="gap-1 h-8">
              <RefreshCw className="w-3.5 h-3.5" /> Refresh
            </Button>
          </div>
        </div>

        {/* Filters */}
        <div className="flex flex-wrap gap-2 mb-5 p-3 bg-neutral-900/60 border border-neutral-800 rounded-lg">
          <Select value={filterMarket} onValueChange={setFilterMarket}>
            <SelectTrigger className="bg-neutral-800 border-neutral-700 h-8 text-xs w-36"><SelectValue placeholder="All markets" /></SelectTrigger>
            <SelectContent className="bg-neutral-900 border-neutral-800">
              <SelectItem value="all">All markets</SelectItem>
              {locations.map(l => <SelectItem key={l.id} value={l.id}>{l.name}</SelectItem>)}
            </SelectContent>
          </Select>
          <Select value={filterSeverity} onValueChange={setFilterSeverity}>
            <SelectTrigger className="bg-neutral-800 border-neutral-700 h-8 text-xs w-36"><SelectValue placeholder="All severities" /></SelectTrigger>
            <SelectContent className="bg-neutral-900 border-neutral-800">
              <SelectItem value="all">All severities</SelectItem>
              <SelectItem value="critical">Critical</SelectItem>
              <SelectItem value="error">Error</SelectItem>
              <SelectItem value="warning">Warning</SelectItem>
              <SelectItem value="info">Info</SelectItem>
            </SelectContent>
          </Select>
          <Select value={filterResolved} onValueChange={v => setFilterResolved(v as typeof filterResolved)}>
            <SelectTrigger className="bg-neutral-800 border-neutral-700 h-8 text-xs w-36"><SelectValue /></SelectTrigger>
            <SelectContent className="bg-neutral-900 border-neutral-800">
              <SelectItem value="all">All</SelectItem>
              <SelectItem value="unresolved">Unresolved</SelectItem>
              <SelectItem value="resolved">Resolved</SelectItem>
            </SelectContent>
          </Select>
        </div>

        {isLoading && <p className="text-neutral-500 text-sm">Loading...</p>}

        <div className="bg-neutral-900 border border-neutral-800 rounded-lg overflow-hidden">
          <Table>
            <TableHeader>
              <TableRow className="border-neutral-800 hover:bg-transparent">
                <TableHead className="text-neutral-400 text-xs">Time</TableHead>
                <TableHead className="text-neutral-400 text-xs">Severity</TableHead>
                <TableHead className="text-neutral-400 text-xs">Market</TableHead>
                <TableHead className="text-neutral-400 text-xs">Source</TableHead>
                <TableHead className="text-neutral-400 text-xs">Type</TableHead>
                <TableHead className="text-neutral-400 text-xs">Message</TableHead>
                <TableHead className="text-neutral-400 text-xs">Retry</TableHead>
                <TableHead className="text-neutral-400 text-xs">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {!isLoading && errors.length === 0 && (
                <TableRow className="border-neutral-800">
                  <TableCell colSpan={8} className="text-center text-neutral-600 py-12 text-sm">
                    <CheckCircle2 className="w-8 h-8 mx-auto mb-2 text-green-500/40" />
                    No errors match these filters
                  </TableCell>
                </TableRow>
              )}
              {errors.map(err => (
                <TableRow key={err.id} className="border-neutral-800" data-testid={`error-row-${err.id}`}>
                  <TableCell className="text-neutral-500 text-xs font-mono whitespace-nowrap">{format(new Date(err.createdAt), "MMM d HH:mm")}</TableCell>
                  <TableCell><Badge className={`text-xs ${severityColor(err.severity)}`}>{err.severity}</Badge></TableCell>
                  <TableCell className="text-neutral-300 text-xs">{getMarketName(err.marketId ?? null)}</TableCell>
                  <TableCell className="text-neutral-400 text-xs font-mono">{err.source}</TableCell>
                  <TableCell className="text-neutral-400 text-xs font-mono">{err.errorType || "—"}</TableCell>
                  <TableCell className="text-neutral-300 text-xs max-w-xs"><span className="line-clamp-2">{err.message}</span></TableCell>
                  <TableCell>
                    {err.retryable ? <Badge className="bg-yellow-500/20 text-yellow-400 text-xs">Yes</Badge> : <span className="text-neutral-600 text-xs">No</span>}
                  </TableCell>
                  <TableCell>
                    {!err.resolved ? (
                      <Button size="sm" variant="ghost" className="h-6 text-xs text-green-400 hover:text-green-300"
                        onClick={() => resolveMut.mutate(err.id)} disabled={resolveMut.isPending}
                        data-testid={`resolve-error-${err.id}`}>Resolve</Button>
                    ) : (
                      <span className="text-neutral-600 text-xs flex items-center gap-1"><CheckCircle2 className="w-3 h-3" />Resolved</span>
                    )}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      </div>
    </div>
  );
}

// ── Clients Panel (enhanced) ──────────────────────────────────────────────────

function ClientsPanel({ locationId }: { locationId: string }) {
  const qc = useQueryClient();
  const { data: clients = [] } = useQuery({ queryKey: ["fbClients", locationId], queryFn: () => getFbClients(locationId) });
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<(FbClient & { services: FbClientService[] }) | null>(null);
  const [form, setForm] = useState({
    name: "", phoneNumber: "", status: "active",
    qualificationDescription: "", excludedServices: "",
    includeKeywords: "", excludeKeywords: "", tierNotes: "", notes: "",
    comment1: "", comment2: "", services: ""
  });

  const openAdd = () => {
    setEditing(null);
    setForm({ name: "", phoneNumber: "", status: "active", qualificationDescription: "", excludedServices: "", includeKeywords: "", excludeKeywords: "", tierNotes: "", notes: "", comment1: "", comment2: "", services: "" });
    setOpen(true);
  };
  const openEdit = (c: FbClient & { services: FbClientService[] }) => {
    setEditing(c);
    setForm({
      name: c.name, phoneNumber: c.phoneNumber, status: c.status || "active",
      qualificationDescription: c.qualificationDescription,
      excludedServices: (c as any).excludedServices || "",
      includeKeywords: (c as any).includeKeywords || "",
      excludeKeywords: (c as any).excludeKeywords || "",
      tierNotes: (c as any).tierNotes || "",
      notes: (c as any).notes || "",
      comment1: c.comment1, comment2: c.comment2,
      services: c.services.map(s => s.service).join(", ")
    });
    setOpen(true);
  };

  const saveMut = useMutation({
    mutationFn: async () => {
      const services = form.services.split(",").map(s => s.trim()).filter(Boolean);
      const payload = {
        name: form.name, phoneNumber: form.phoneNumber, status: form.status,
        qualificationDescription: form.qualificationDescription,
        excludedServices: form.excludedServices,
        includeKeywords: form.includeKeywords, excludeKeywords: form.excludeKeywords,
        tierNotes: form.tierNotes, notes: form.notes,
        comment1: form.comment1, comment2: form.comment2,
        services,
      };
      if (editing) return updateFbClient(editing.id, payload);
      return createFbClient(locationId, payload);
    },
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["fbClients", locationId] }); setOpen(false); toast({ title: editing ? "Client updated" : "Client added" }); },
    onError: () => toast({ title: "Error", variant: "destructive" }),
  });

  const toggleStatusMut = useMutation({
    mutationFn: (c: FbClient) => updateFbClient(c.id, { status: c.status === "active" ? "inactive" : "active" } as any),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["fbClients", locationId] }),
  });

  const deleteMut = useMutation({
    mutationFn: deleteFbClient,
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["fbClients", locationId] }); toast({ title: "Client removed" }); },
  });

  const f = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => setForm(p => ({ ...p, [k]: e.target.value }));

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
                <div className="flex items-center gap-2 mb-1 flex-wrap">
                  <span className="text-white font-medium">{c.name}</span>
                  <span className="text-neutral-400 text-sm">{c.phoneNumber}</span>
                  <Badge className={(c as any).status === "inactive" ? "bg-neutral-700/40 text-neutral-500 text-xs" : "bg-green-500/20 text-green-400 border-green-500/40 text-xs"}>
                    {(c as any).status || "active"}
                  </Badge>
                </div>
                <div className="flex flex-wrap gap-1 mb-2">
                  {c.services.map(s => <Badge key={s.id} variant="outline" className="text-xs text-blue-400 border-blue-500/40">{s.service}</Badge>)}
                  {(c as any).excludedServices && (c as any).excludedServices.split(",").filter(Boolean).map((s: string, i: number) => (
                    <Badge key={i} variant="outline" className="text-xs text-red-400 border-red-500/30 line-through">{s.trim()}</Badge>
                  ))}
                </div>
                {c.qualificationDescription && <p className="text-neutral-400 text-xs line-clamp-2 mb-2">{c.qualificationDescription}</p>}
                {((c as any).tierNotes || (c as any).notes) && (
                  <div className="grid grid-cols-2 gap-2 mb-2">
                    {(c as any).tierNotes && <div className="bg-neutral-950 rounded p-2"><div className="text-neutral-500 text-xs mb-1">Tier Notes</div><p className="text-neutral-400 text-xs line-clamp-1">{(c as any).tierNotes}</p></div>}
                    {(c as any).notes && <div className="bg-neutral-950 rounded p-2"><div className="text-neutral-500 text-xs mb-1">Notes</div><p className="text-neutral-400 text-xs line-clamp-1">{(c as any).notes}</p></div>}
                  </div>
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
                <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => toggleStatusMut.mutate(c)} title="Toggle status" data-testid={`toggle-client-status-${c.id}`}>
                  {(c as any).status === "inactive" ? <Play className="w-3 h-3" /> : <Pause className="w-3 h-3" />}
                </Button>
                <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => openEdit(c)} data-testid={`edit-client-${c.id}`}><Pencil className="w-3 h-3" /></Button>
                <Button variant="ghost" size="icon" className="h-7 w-7 text-red-400 hover:text-red-300" onClick={() => deleteMut.mutate(c.id)} data-testid={`delete-client-${c.id}`}><Trash2 className="w-3 h-3" /></Button>
              </div>
            </div>
          </div>
        ))}
      </div>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="bg-neutral-900 border-neutral-800 max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader><DialogTitle className="text-white">{editing ? "Edit Client" : "Add Client"}</DialogTitle></DialogHeader>
          <div className="space-y-4 py-2">
            <div className="grid grid-cols-2 gap-3">
              <div><Label className="text-neutral-300 text-xs">Client Name</Label>
                <Input value={form.name} onChange={f("name")} className="bg-neutral-800 border-neutral-700 mt-1" placeholder="e.g., Tri-Men Turf" data-testid="input-client-name" /></div>
              <div><Label className="text-neutral-300 text-xs">Phone Number</Label>
                <Input value={form.phoneNumber} onChange={f("phoneNumber")} className="bg-neutral-800 border-neutral-700 mt-1" placeholder="+1 (813) 555-0000" data-testid="input-client-phone" /></div>
            </div>
            <div><Label className="text-neutral-300 text-xs">Status</Label>
              <Select value={form.status} onValueChange={v => setForm(p => ({ ...p, status: v }))}>
                <SelectTrigger className="bg-neutral-800 border-neutral-700 mt-1"><SelectValue /></SelectTrigger>
                <SelectContent className="bg-neutral-900 border-neutral-800">
                  <SelectItem value="active">Active</SelectItem>
                  <SelectItem value="inactive">Inactive</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="border-t border-neutral-800 pt-3">
              <p className="text-neutral-500 text-xs uppercase tracking-widest mb-3">Qualification Rules</p>
              <div className="space-y-3">
                <div><Label className="text-neutral-300 text-xs">Included Services (comma-separated)</Label>
                  <Input value={form.services} onChange={f("services")} className="bg-neutral-800 border-neutral-700 mt-1" placeholder="Turf, Pavers, Irrigation" data-testid="input-client-services" /></div>
                <div><Label className="text-neutral-300 text-xs">Excluded Services (comma-separated)</Label>
                  <Input value={form.excludedServices} onChange={f("excludedServices")} className="bg-neutral-800 border-neutral-700 mt-1" placeholder="Pools, Fencing" data-testid="input-client-excluded-services" /></div>
                <div className="grid grid-cols-2 gap-3">
                  <div><Label className="text-neutral-300 text-xs">Include Keywords</Label>
                    <Input value={form.includeKeywords} onChange={f("includeKeywords")} className="bg-neutral-800 border-neutral-700 mt-1" placeholder="backyard, front yard" data-testid="input-include-keywords" /></div>
                  <div><Label className="text-neutral-300 text-xs">Exclude Keywords</Label>
                    <Input value={form.excludeKeywords} onChange={f("excludeKeywords")} className="bg-neutral-800 border-neutral-700 mt-1" placeholder="diy, free, help" data-testid="input-exclude-keywords" /></div>
                </div>
                <div><Label className="text-neutral-300 text-xs">Qualification Description</Label>
                  <Textarea value={form.qualificationDescription} onChange={f("qualificationDescription")} className="bg-neutral-800 border-neutral-700 mt-1 text-sm" rows={3} placeholder="Describe what a perfect lead looks like..." data-testid="input-client-qual" /></div>
              </div>
            </div>
            <div className="border-t border-neutral-800 pt-3">
              <p className="text-neutral-500 text-xs uppercase tracking-widest mb-3">Notes</p>
              <div className="grid grid-cols-2 gap-3">
                <div><Label className="text-neutral-300 text-xs">Tier / Lead Quality Notes</Label>
                  <Textarea value={form.tierNotes} onChange={f("tierNotes")} className="bg-neutral-800 border-neutral-700 mt-1 text-sm" rows={2} placeholder="Priority tier, quality expectations..." data-testid="input-tier-notes" /></div>
                <div><Label className="text-neutral-300 text-xs">General Notes</Label>
                  <Textarea value={form.notes} onChange={f("notes")} className="bg-neutral-800 border-neutral-700 mt-1 text-sm" rows={2} placeholder="Any additional context..." data-testid="input-client-notes" /></div>
              </div>
            </div>
            <div className="border-t border-neutral-800 pt-3">
              <p className="text-neutral-500 text-xs uppercase tracking-widest mb-3">Response Templates</p>
              <div className="space-y-3">
                <div><Label className="text-neutral-300 text-xs">Comment 1</Label>
                  <Textarea value={form.comment1} onChange={f("comment1")} className="bg-neutral-800 border-neutral-700 mt-1 text-sm" rows={3} placeholder="First comment template..." data-testid="input-comment1" /></div>
                <div><Label className="text-neutral-300 text-xs">Comment 2 (use [PHONE] token)</Label>
                  <Textarea value={form.comment2} onChange={f("comment2")} className="bg-neutral-800 border-neutral-700 mt-1 text-sm" rows={3} placeholder="Here's their number: [PHONE]. They do great work!" data-testid="input-comment2" /></div>
              </div>
            </div>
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

// ── Accounts Panel (enhanced — Operator Account Slots) ────────────────────────

function AccountsPanel({ locationId }: { locationId: string }) {
  const qc = useQueryClient();
  const { data: accounts = [] } = useQuery({ queryKey: ["fbAccounts", locationId], queryFn: () => getFbAccounts(locationId) });
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<FbAccount | null>(null);
  const [form, setForm] = useState({ displayName: "", username: "", notes: "", externalReferenceId: "" });

  const openAdd = () => { setEditing(null); setForm({ displayName: "", username: "", notes: "", externalReferenceId: "" }); setOpen(true); };
  const openEdit = (a: FbAccount) => {
    setEditing(a);
    setForm({ displayName: a.displayName, username: a.username, notes: (a as any).notes || "", externalReferenceId: (a as any).externalReferenceId || "" });
    setOpen(true);
  };

  const saveMut = useMutation({
    mutationFn: async () => {
      if (editing) return updateFbAccount(editing.id, form as any);
      return createFbAccount(locationId, { ...form, status: "active" } as any);
    },
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["fbAccounts", locationId] }); setOpen(false); toast({ title: editing ? "Account updated" : "Account linked" }); },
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
        <h3 className="text-white font-semibold text-sm uppercase tracking-widest">Operator Account Slots</h3>
        <Button size="sm" onClick={openAdd} className="gap-1 h-8" data-testid="button-add-account"><Plus className="w-3 h-3" /> Link Account</Button>
      </div>
      <div className="space-y-2">
        {accounts.length === 0 && <p className="text-neutral-500 text-sm py-4 text-center">No accounts linked</p>}
        {accounts.map(a => (
          <div key={a.id} className="bg-neutral-900 border border-neutral-800 rounded-lg p-3" data-testid={`account-row-${a.id}`}>
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="w-8 h-8 rounded-full bg-blue-500/20 flex items-center justify-center"><Facebook className="w-4 h-4 text-blue-400" /></div>
                <div>
                  <div className="text-white text-sm font-medium">{a.displayName}</div>
                  <div className="text-neutral-500 text-xs">{a.username}</div>
                  {(a as any).externalReferenceId && <div className="text-neutral-600 text-xs font-mono">ref: {(a as any).externalReferenceId}</div>}
                </div>
              </div>
              <div className="flex items-center gap-2">
                <AccountStatusBadge status={a.status} />
                {(a as any).lastLinkedAt && <span className="text-neutral-600 text-xs">linked {format(new Date((a as any).lastLinkedAt), "MMM d")}</span>}
                <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => openEdit(a)} data-testid={`edit-account-${a.id}`}><Pencil className="w-3 h-3" /></Button>
                <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => toggleMut.mutate({ id: a.id, status: a.status })} data-testid={`toggle-account-${a.id}`}>
                  {a.status === "active" ? <Pause className="w-3 h-3" /> : <Play className="w-3 h-3" />}
                </Button>
                <Button variant="ghost" size="icon" className="h-7 w-7 text-red-400 hover:text-red-300" onClick={() => deleteMut.mutate(a.id)} data-testid={`delete-account-${a.id}`}><Trash2 className="w-3 h-3" /></Button>
              </div>
            </div>
            {(a as any).notes && <p className="text-neutral-500 text-xs mt-2 pl-11">{(a as any).notes}</p>}
          </div>
        ))}
      </div>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="bg-neutral-900 border-neutral-800">
          <DialogHeader><DialogTitle className="text-white">{editing ? "Edit Account Slot" : "Link Account Slot"}</DialogTitle></DialogHeader>
          <div className="space-y-4 py-2">
            <div><Label className="text-neutral-300 text-xs">Display Name</Label>
              <Input value={form.displayName} onChange={e => setForm(p => ({ ...p, displayName: e.target.value }))} className="bg-neutral-800 border-neutral-700 mt-1" placeholder="e.g., Sarah M." data-testid="input-account-displayname" /></div>
            <div><Label className="text-neutral-300 text-xs">Username / Identifier</Label>
              <Input value={form.username} onChange={e => setForm(p => ({ ...p, username: e.target.value }))} className="bg-neutral-800 border-neutral-700 mt-1" placeholder="facebook.com/profile or username" data-testid="input-account-username" /></div>
            <div><Label className="text-neutral-300 text-xs">External Reference ID (optional)</Label>
              <Input value={form.externalReferenceId} onChange={e => setForm(p => ({ ...p, externalReferenceId: e.target.value }))} className="bg-neutral-800 border-neutral-700 mt-1" placeholder="Worker session ID, cookie ref, etc." data-testid="input-account-ref" /></div>
            <div><Label className="text-neutral-300 text-xs">Notes</Label>
              <Textarea value={form.notes} onChange={e => setForm(p => ({ ...p, notes: e.target.value }))} className="bg-neutral-800 border-neutral-700 mt-1 text-sm" rows={2} placeholder="Account notes, restrictions..." data-testid="input-account-notes" /></div>
            <p className="text-neutral-600 text-xs">Credentials are managed on the bot/VPS side. This tracks the slot identity for the external worker.</p>
          </div>
          <DialogFooter>
            <Button variant="ghost" onClick={() => setOpen(false)}>Cancel</Button>
            <Button onClick={() => saveMut.mutate()} disabled={!form.displayName || !form.username || saveMut.isPending} data-testid="button-save-account">{saveMut.isPending ? "Saving..." : "Save"}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

// ── Groups Panel (enhanced) ───────────────────────────────────────────────────

function GroupsPanel({ locationId }: { locationId: string }) {
  const qc = useQueryClient();
  const { data: groups = [] } = useQuery({ queryKey: ["fbGroups", locationId], queryFn: () => getFbGroups(locationId) });
  const { data: clients = [] } = useQuery({ queryKey: ["fbClients", locationId], queryFn: () => getFbClients(locationId) });
  const { data: accounts = [] } = useQuery({ queryKey: ["fbAccounts", locationId], queryFn: () => getFbAccounts(locationId) });
  const [singleUrl, setSingleUrl] = useState("");
  const [singleName, setSingleName] = useState("");
  const [singleCategory, setSingleCategory] = useState("other");
  const [singleNotes, setSingleNotes] = useState("");
  const [bulkText, setBulkText] = useState("");
  const [mode, setMode] = useState<"single" | "bulk" | "scout">("single");
  const [editOpen, setEditOpen] = useState(false);
  const [editingGroup, setEditingGroup] = useState<any>(null);
  const [editForm, setEditForm] = useState({ name: "", groupUrl: "", category: "other", notes: "" });

  // Scout state
  const [scoutUrls, setScoutUrls] = useState("");
  const [scoutAccountId, setScoutAccountId] = useState("");
  const [scoutClientId, setScoutClientId] = useState("");
  const [scoutJobId, setScoutJobId] = useState<string | null>(null);
  const [addedGroupUrls, setAddedGroupUrls] = useState<Set<string>>(new Set());

  const addSingle = useMutation({
    mutationFn: () => createFbGroup(locationId, { name: singleName || singleUrl, groupUrl: singleUrl, ...(singleCategory !== "other" ? { category: singleCategory } : {}), ...(singleNotes ? { notes: singleNotes } : {}) } as any),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["fbGroups", locationId] }); setSingleUrl(""); setSingleName(""); setSingleCategory("other"); setSingleNotes(""); toast({ title: "Group added" }); },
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

  const openEditGroup = (g: any) => { setEditingGroup(g); setEditForm({ name: g.name, groupUrl: g.groupUrl, category: g.category || "other", notes: g.notes || "" }); setEditOpen(true); };

  const saveEditMut = useMutation({
    mutationFn: () => updateFbGroup(editingGroup.id, editForm as any),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["fbGroups", locationId] }); setEditOpen(false); toast({ title: "Group updated" }); },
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

  const scoutMut = useMutation({
    mutationFn: () => {
      const groupUrls = scoutUrls.split("\n").map(u => u.trim()).filter(u => u.length > 0).slice(0, 20);
      return startScoutJob({ marketId: locationId, clientId: scoutClientId || null, accountId: scoutAccountId || null, groupUrls });
    },
    onSuccess: (data) => { setScoutJobId(data.jobId); setAddedGroupUrls(new Set()); },
    onError: (err: Error) => toast({ title: err.message || "Failed to start scout", variant: "destructive" }),
  });

  const { data: scoutData } = useQuery({
    queryKey: ["scoutJob", scoutJobId],
    queryFn: () => getScoutJob(scoutJobId!),
    enabled: !!scoutJobId,
    refetchInterval: (query) => {
      const status = query.state.data?.job?.status;
      return status === "complete" || status === "error" ? false : 5000;
    },
  });

  const addToMarketMut = useMutation({
    mutationFn: (groupUrl: string) => createFbGroup(locationId, { name: groupUrl, groupUrl }),
    onSuccess: (_data, groupUrl) => {
      qc.invalidateQueries({ queryKey: ["fbGroups", locationId] });
      setAddedGroupUrls(prev => new Set(Array.from(prev).concat(groupUrl)));
      toast({ title: "Group added to market" });
    },
    onError: () => toast({ title: "Failed to add group", variant: "destructive" }),
  });

  const scoutUrlList = scoutUrls.split("\n").map(u => u.trim()).filter(u => u.length > 0).slice(0, 20);

  function getResultForUrl(url: string): FbScoutResult | undefined {
    return scoutData?.results.find(r => r.groupUrl === url);
  }

  return (
    <div>
      <div className="flex items-center justify-between mb-4">
        <h3 className="text-white font-semibold text-sm uppercase tracking-widest">Facebook Groups</h3>
        <div className="flex gap-1">
          <Button size="sm" variant={mode === "single" ? "default" : "ghost"} onClick={() => setMode("single")} className="h-8 text-xs">Single</Button>
          <Button size="sm" variant={mode === "bulk" ? "default" : "ghost"} onClick={() => setMode("bulk")} className="h-8 text-xs">Bulk</Button>
          <Button size="sm" variant={mode === "scout" ? "default" : "ghost"} onClick={() => { setMode("scout"); setScoutJobId(null); setScoutUrls(""); }} className="h-8 text-xs gap-1" data-testid="button-scout-groups">
            <Radar className="w-3 h-3" /> Scout
          </Button>
        </div>
      </div>

      {mode === "single" ? (
        <div className="space-y-2 mb-4">
          <div className="flex gap-2">
            <Input value={singleName} onChange={e => setSingleName(e.target.value)} placeholder="Group name (optional)" className="bg-neutral-800 border-neutral-700 flex-1" data-testid="input-group-name" />
            <Input value={singleUrl} onChange={e => setSingleUrl(e.target.value)} placeholder="https://facebook.com/groups/..." className="bg-neutral-800 border-neutral-700 flex-1" data-testid="input-group-url" />
          </div>
          <div className="flex gap-2">
            <Select value={singleCategory} onValueChange={setSingleCategory}>
              <SelectTrigger className="bg-neutral-800 border-neutral-700 text-xs h-8 w-40"><SelectValue placeholder="Category" /></SelectTrigger>
              <SelectContent className="bg-neutral-900 border-neutral-800">
                {GROUP_CATEGORIES.map(c => <SelectItem key={c} value={c}>{c}</SelectItem>)}
              </SelectContent>
            </Select>
            <Input value={singleNotes} onChange={e => setSingleNotes(e.target.value)} placeholder="Notes (optional)" className="bg-neutral-800 border-neutral-700 flex-1 text-xs h-8" data-testid="input-group-notes" />
            <Button onClick={() => addSingle.mutate()} disabled={!singleUrl || addSingle.isPending} className="shrink-0 h-8" data-testid="button-add-group">Add</Button>
          </div>
        </div>
      ) : mode === "bulk" ? (
        <div className="mb-4 space-y-2">
          <Textarea value={bulkText} onChange={e => setBulkText(e.target.value)} placeholder={"Paste Facebook Group URLs, one per line:\nhttps://facebook.com/groups/tampalawn"} className="bg-neutral-800 border-neutral-700 text-sm font-mono" rows={5} data-testid="input-bulk-groups" />
          <Button onClick={() => addBulk.mutate()} disabled={!bulkText.trim() || addBulk.isPending} data-testid="button-bulk-add-groups">{addBulk.isPending ? "Adding..." : `Add ${bulkText.split("\n").filter(u => u.trim()).length} Groups`}</Button>
        </div>
      ) : (
        <div className="mb-4 space-y-3">
          {!scoutJobId ? (
            <>
              <div>
                <Label className="text-neutral-400 text-xs mb-1 block">Paste Facebook Group URLs (one per line, up to 20)</Label>
                <Textarea
                  value={scoutUrls}
                  onChange={e => setScoutUrls(e.target.value)}
                  placeholder={"https://facebook.com/groups/tampa-lawn-care\nhttps://facebook.com/groups/fl-homeowners"}
                  className="bg-neutral-800 border-neutral-700 text-sm font-mono"
                  rows={6}
                  data-testid="input-scout-urls"
                />
                {scoutUrlList.length > 0 && <p className="text-neutral-600 text-xs mt-1">{scoutUrlList.length} URL{scoutUrlList.length !== 1 ? "s" : ""} detected</p>}
              </div>
              <div className="flex gap-2">
                <div className="flex-1">
                  <Label className="text-neutral-400 text-xs mb-1 block">Select Account</Label>
                  <Select value={scoutAccountId} onValueChange={setScoutAccountId}>
                    <SelectTrigger className="bg-neutral-800 border-neutral-700 text-sm h-9" data-testid="select-scout-account">
                      <SelectValue placeholder="Choose account..." />
                    </SelectTrigger>
                    <SelectContent className="bg-neutral-900 border-neutral-800">
                      {accounts.length === 0 && <SelectItem value="__none" disabled>No accounts configured</SelectItem>}
                      {accounts.map((a: any) => <SelectItem key={a.id} value={a.id}>{a.displayName || a.profileName || a.id}</SelectItem>)}
                    </SelectContent>
                  </Select>
                </div>
                <div className="flex-1">
                  <Label className="text-neutral-400 text-xs mb-1 block">Select Client</Label>
                  <Select value={scoutClientId} onValueChange={setScoutClientId}>
                    <SelectTrigger className="bg-neutral-800 border-neutral-700 text-sm h-9" data-testid="select-scout-client">
                      <SelectValue placeholder="Choose client..." />
                    </SelectTrigger>
                    <SelectContent className="bg-neutral-900 border-neutral-800">
                      {clients.length === 0 && <SelectItem value="__none" disabled>No clients configured</SelectItem>}
                      {clients.map((c: any) => <SelectItem key={c.id} value={c.id}>{c.companyName}</SelectItem>)}
                    </SelectContent>
                  </Select>
                </div>
              </div>
              <Button
                onClick={() => scoutMut.mutate()}
                disabled={scoutUrlList.length === 0 || scoutMut.isPending}
                className="w-full gap-2"
                data-testid="button-run-scout"
              >
                {scoutMut.isPending ? <><Loader2 className="w-4 h-4 animate-spin" /> Starting scout...</> : <><Radar className="w-4 h-4" /> Run Scout</>}
              </Button>
            </>
          ) : (
            <div>
              <div className="flex items-center justify-between mb-3">
                <div className="flex items-center gap-2">
                  {scoutData?.job.status === "running" && <Loader2 className="w-4 h-4 animate-spin text-blue-400" />}
                  {scoutData?.job.status === "complete" && <CheckCircle2 className="w-4 h-4 text-green-400" />}
                  <span className="text-white text-sm font-medium">
                    {scoutData?.job.status === "complete" ? "Scout complete" : "Scouting groups..."}
                  </span>
                  <span className="text-neutral-500 text-xs">
                    {scoutData?.results.length ?? 0} / {scoutData?.job.groupUrls.length ?? scoutUrlList.length} processed
                  </span>
                </div>
                <Button size="sm" variant="ghost" className="h-7 text-xs" onClick={() => { setScoutJobId(null); setScoutUrls(""); }} data-testid="button-scout-reset">
                  New Scout
                </Button>
              </div>

              <div className="space-y-2">
                {(scoutData?.job.groupUrls ?? scoutUrlList).map(url => {
                  const result = getResultForUrl(url);
                  const isAdded = addedGroupUrls.has(url);
                  const isApproved = result?.decision === "approve";
                  const isSkipped = result?.decision === "skip";
                  const isPending = !result;
                  return (
                    <div
                      key={url}
                      className={`rounded-lg border p-3 ${isApproved ? "bg-green-950/30 border-green-800/50" : isSkipped ? "bg-neutral-900 border-neutral-800 opacity-60" : "bg-neutral-900 border-neutral-800"}`}
                      data-testid={`scout-result-${encodeURIComponent(url)}`}
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-2 mb-1">
                            {isPending && <Clock className="w-3.5 h-3.5 text-neutral-500 shrink-0" />}
                            {isApproved && <CheckCircle2 className="w-3.5 h-3.5 text-green-400 shrink-0" />}
                            {isSkipped && <Ban className="w-3.5 h-3.5 text-neutral-500 shrink-0" />}
                            <a href={url} target="_blank" rel="noopener noreferrer" className="text-blue-400 text-xs hover:underline truncate">{url}</a>
                          </div>
                          {isPending && (
                            <p className="text-neutral-600 text-xs">
                              {url === (scoutData?.job.groupUrls ?? scoutUrlList).find(u => !scoutData?.results.some(r => r.groupUrl === u && r.decision)) && (scoutData?.results.length ?? 0) > 0
                                ? "Scanning..."
                                : "Pending"}
                            </p>
                          )}
                          {result?.reason && <p className="text-neutral-400 text-xs mt-1">{result.reason}</p>}
                          {isApproved && result?.samplePosts && result.samplePosts.length > 0 && (
                            <div className="mt-2 space-y-1">
                              {result.samplePosts.slice(0, 5).map((post, i) => (
                                <div key={i} className="bg-green-950/40 border border-green-900/40 rounded px-2 py-1 text-xs text-green-300 line-clamp-2">{post}</div>
                              ))}
                            </div>
                          )}
                        </div>
                        {isApproved && (
                          <Button
                            size="sm"
                            variant={isAdded ? "ghost" : "default"}
                            className={`shrink-0 h-7 text-xs ${isAdded ? "text-green-400 cursor-default" : ""}`}
                            disabled={isAdded || addToMarketMut.isPending}
                            onClick={() => !isAdded && addToMarketMut.mutate(url)}
                            data-testid={`button-add-to-market-${encodeURIComponent(url)}`}
                          >
                            {isAdded ? "Added ✓" : "+ Add to Market"}
                          </Button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      )}

      <div className="space-y-2">
        {groups.length === 0 && <p className="text-neutral-500 text-sm py-4 text-center">No groups configured</p>}
        {groups.map((g: any) => (
          <div key={g.id} className="bg-neutral-900 border border-neutral-800 rounded-lg p-3" data-testid={`group-row-${g.id}`}>
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <Globe className="w-4 h-4 text-blue-400 shrink-0" />
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <div className="text-white text-sm font-medium truncate">{g.name}</div>
                    {g.category && g.category !== "other" && <Badge variant="outline" className="text-xs text-neutral-500 border-neutral-700">{g.category}</Badge>}
                  </div>
                  <a href={g.groupUrl} target="_blank" rel="noopener noreferrer" className="text-neutral-500 text-xs hover:text-blue-400 flex items-center gap-1 truncate">
                    {g.groupUrl} <ExternalLink className="w-2.5 h-2.5 shrink-0" />
                  </a>
                  {g.notes && <p className="text-neutral-600 text-xs mt-0.5">{g.notes}</p>}
                  <div className="flex gap-3 mt-1 text-xs text-neutral-700">
                    {g.lastScannedAt && <span>Scanned: {format(new Date(g.lastScannedAt), "MMM d HH:mm")}</span>}
                    {g.lastSuccessAt && <span className="text-green-700">✓ {format(new Date(g.lastSuccessAt), "MMM d")}</span>}
                    {g.lastErrorAt && <span className="text-red-700">✗ {format(new Date(g.lastErrorAt), "MMM d")}</span>}
                  </div>
                </div>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <Badge variant="outline" className="text-xs text-neutral-400">{g.leadsFound} leads</Badge>
                <AccountStatusBadge status={g.status} />
                <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => openEditGroup(g)} data-testid={`edit-group-${g.id}`}><Pencil className="w-3 h-3" /></Button>
                <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => toggleMut.mutate({ id: g.id, status: g.status })} data-testid={`toggle-group-${g.id}`}>
                  {g.status === "active" ? <Pause className="w-3 h-3" /> : <Play className="w-3 h-3" />}
                </Button>
                <Button variant="ghost" size="icon" className="h-7 w-7 text-red-400 hover:text-red-300" onClick={() => deleteMut.mutate(g.id)} data-testid={`delete-group-${g.id}`}><Trash2 className="w-3 h-3" /></Button>
              </div>
            </div>
          </div>
        ))}
      </div>

      <Dialog open={editOpen} onOpenChange={setEditOpen}>
        <DialogContent className="bg-neutral-900 border-neutral-800">
          <DialogHeader><DialogTitle className="text-white">Edit Group</DialogTitle></DialogHeader>
          <div className="space-y-4 py-2">
            <div><Label className="text-neutral-300 text-xs">Group Name</Label>
              <Input value={editForm.name} onChange={e => setEditForm(p => ({ ...p, name: e.target.value }))} className="bg-neutral-800 border-neutral-700 mt-1" /></div>
            <div><Label className="text-neutral-300 text-xs">Group URL</Label>
              <Input value={editForm.groupUrl} onChange={e => setEditForm(p => ({ ...p, groupUrl: e.target.value }))} className="bg-neutral-800 border-neutral-700 mt-1" /></div>
            <div><Label className="text-neutral-300 text-xs">Category</Label>
              <Select value={editForm.category} onValueChange={v => setEditForm(p => ({ ...p, category: v }))}>
                <SelectTrigger className="bg-neutral-800 border-neutral-700 mt-1"><SelectValue /></SelectTrigger>
                <SelectContent className="bg-neutral-900 border-neutral-800">
                  {GROUP_CATEGORIES.map(c => <SelectItem key={c} value={c}>{c}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div><Label className="text-neutral-300 text-xs">Notes</Label>
              <Textarea value={editForm.notes} onChange={e => setEditForm(p => ({ ...p, notes: e.target.value }))} className="bg-neutral-800 border-neutral-700 mt-1 text-sm" rows={2} /></div>
          </div>
          <DialogFooter>
            <Button variant="ghost" onClick={() => setEditOpen(false)}>Cancel</Button>
            <Button onClick={() => saveEditMut.mutate()} disabled={saveEditMut.isPending}>Save</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

// ── Lead Feed (per-location, enhanced) ───────────────────────────────────────

function LeadFeed({ locationId, clients, accounts, groups }: { locationId: string; clients: (FbClient & { services: FbClientService[] })[]; accounts: FbAccount[]; groups: FbGroup[] }) {
  const qc = useQueryClient();
  const [filterClient, setFilterClient] = useState("all");
  const [filterStatus, setFilterStatus] = useState("all");
  const { data: leads = [] } = useQuery({
    queryKey: ["fbLeads", locationId],
    queryFn: () => getFbLeads({ locationId }),
    refetchInterval: 60000,
  });

  const updateStatusMut = useMutation({
    mutationFn: ({ id, status }: { id: string; status: string }) => updateGsOpportunity(id, { status } as any),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["fbLeads", locationId] }); toast({ title: "Status updated" }); },
  });

  const filtered = leads.filter(l => {
    if (filterClient !== "all" && l.clientId !== filterClient) return false;
    if (filterStatus !== "all" && (l as any).status !== filterStatus) return false;
    return true;
  });

  const getClientName = (id: string | null) => clients.find(c => c.id === id)?.name || "—";
  const getAccountName = (id: string | null) => accounts.find(a => a.id === id)?.displayName || "—";
  const getGroupName = (id: string | null) => groups.find(g => g.id === id)?.name || "—";

  return (
    <div>
      <div className="flex items-center justify-between mb-4">
        <h3 className="text-white font-semibold text-sm uppercase tracking-widest">Opportunities</h3>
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
              {OPPORTUNITY_STATUSES.map(s => <SelectItem key={s} value={s}>{s.replace(/_/g, " ")}</SelectItem>)}
            </SelectContent>
          </Select>
        </div>
      </div>

      <div className="space-y-3">
        {filtered.length === 0 && (
          <div className="text-center py-12 text-neutral-600">
            <Bot className="w-10 h-10 mx-auto mb-3 opacity-40" />
            <p className="text-sm">No opportunities yet — worker will push leads here</p>
          </div>
        )}
        {filtered.map(lead => (
          <div key={lead.id} className="bg-neutral-900 border border-neutral-800 rounded-lg p-4" data-testid={`lead-card-${lead.id}`}>
            <div className="flex items-start justify-between gap-3 mb-3">
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 mb-1 flex-wrap">
                  <span className="text-neutral-400 text-xs font-mono">{lead.postAuthor || "Anonymous"}</span>
                  <span className="text-neutral-600 text-xs">·</span>
                  <span className="text-neutral-500 text-xs">{getGroupName(lead.groupId)}</span>
                  <span className="text-neutral-600 text-xs">·</span>
                  <span className="text-neutral-500 text-xs">{format(new Date(lead.createdAt), "MMM d, h:mm a")}</span>
                  {lead.qualificationScore !== null && lead.qualificationScore !== undefined && (
                    <><span className="text-neutral-700 text-xs">·</span><ScoreBadge score={lead.qualificationScore} /></>
                  )}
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
                <StatusBadge status={(lead as any).status || "new"} />
                <ActionStateBadge state={(lead as any).actionState || "none"} />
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
            <div className="flex items-center gap-2 mt-2 pt-2 border-t border-neutral-800">
              <span className="text-neutral-600 text-xs">Status:</span>
              {OPPORTUNITY_STATUSES.filter(s => s !== (lead as any).status).slice(0, 4).map(s => (
                <button key={s} onClick={() => updateStatusMut.mutate({ id: lead.id, status: s })}
                  className="text-xs px-2 py-0.5 rounded border border-neutral-700 text-neutral-500 hover:border-neutral-500 hover:text-neutral-300 transition-colors">
                  {s.replace(/_/g, " ")}
                </button>
              ))}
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

// ── Location Detail ───────────────────────────────────────────────────────────

function LocationDetail({ location }: { location: FbLocation }) {
  const [tab, setTab] = useState<LocationTab>("overview");
  const { data: clients = [] } = useQuery({ queryKey: ["fbClients", location.id], queryFn: () => getFbClients(location.id) });
  const { data: accounts = [] } = useQuery({ queryKey: ["fbAccounts", location.id], queryFn: () => getFbAccounts(location.id) });
  const { data: groups = [] } = useQuery({ queryKey: ["fbGroups", location.id], queryFn: () => getFbGroups(location.id) });
  const { data: leads = [] } = useQuery({ queryKey: ["fbLeads", location.id], queryFn: () => getFbLeads({ locationId: location.id }), refetchInterval: 60000 });

  const tabs: { key: LocationTab; label: string; icon: React.ReactNode }[] = [
    { key: "overview", label: "Overview", icon: <Activity className="w-3.5 h-3.5" /> },
    { key: "clients", label: `Clients (${clients.length})`, icon: <Users className="w-3.5 h-3.5" /> },
    { key: "accounts", label: `Slots (${accounts.length})`, icon: <Facebook className="w-3.5 h-3.5" /> },
    { key: "groups", label: `Groups (${groups.length})`, icon: <Globe className="w-3.5 h-3.5" /> },
    { key: "leads", label: `Opportunities (${leads.length})`, icon: <Target className="w-3.5 h-3.5" /> },
  ];

  return (
    <div>
      <div className="flex items-center gap-2 mb-6">
        <MapPin className="w-5 h-5 text-primary" />
        <div>
          <h2 className="text-white text-lg font-bold">{location.name}</h2>
          <p className="text-neutral-400 text-sm">{location.city}, {location.state}</p>
          {(location as any).notes && <p className="text-neutral-500 text-xs mt-0.5">{(location as any).notes}</p>}
        </div>
        <Badge className={`ml-2 ${location.isActive ? "bg-green-500/20 text-green-400 border-green-500/40" : "bg-neutral-500/20 text-neutral-400 border-neutral-500/40"}`}>
          {location.isActive ? "Active" : "Inactive"}
        </Badge>
      </div>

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
        <div>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
            {[
              { label: "Account Slots", value: accounts.filter(a => a.status === "active").length, icon: <Facebook className="w-4 h-4 text-blue-400" /> },
              { label: "Active Groups", value: groups.filter(g => g.status === "active").length, icon: <Globe className="w-4 h-4 text-green-400" /> },
              { label: "Active Clients", value: clients.filter(c => (c as any).status !== "inactive").length, icon: <Users className="w-4 h-4 text-purple-400" /> },
              { label: "Total Opportunities", value: leads.length, icon: <Target className="w-4 h-4 text-yellow-400" /> },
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

          <div className="grid grid-cols-2 gap-4">
            <Card className="bg-neutral-900 border-neutral-800">
              <CardHeader className="pb-2"><CardTitle className="text-sm text-neutral-300">Opportunity Status Breakdown</CardTitle></CardHeader>
              <CardContent>
                {OPPORTUNITY_STATUSES.map(s => {
                  const count = leads.filter(l => (l as any).status === s).length;
                  if (!count) return null;
                  return (
                    <div key={s} className="flex items-center justify-between py-1.5 border-b border-neutral-800/60 last:border-0">
                      <StatusBadge status={s} />
                      <span className="text-neutral-300 text-sm font-medium">{count}</span>
                    </div>
                  );
                })}
                {leads.length === 0 && <p className="text-neutral-600 text-sm text-center py-3">No opportunities yet</p>}
              </CardContent>
            </Card>
            <Card className="bg-neutral-900 border-neutral-800">
              <CardHeader className="pb-2"><CardTitle className="text-sm text-neutral-300">Onboarding Checklist</CardTitle></CardHeader>
              <CardContent>
                <div className="space-y-2">
                  {[
                    { label: "Market created", done: true },
                    { label: "Clients configured", done: clients.length > 0 },
                    { label: "Groups added", done: groups.length > 0 },
                    { label: "Account slots linked", done: accounts.length > 0 },
                    { label: "Qualification rules set", done: clients.some(c => c.qualificationDescription) },
                    { label: "Market marked active", done: location.isActive },
                  ].map(item => (
                    <div key={item.label} className="flex items-center gap-2">
                      {item.done ? <CheckCircle2 className="w-4 h-4 text-green-400 shrink-0" /> : <CircleDot className="w-4 h-4 text-neutral-600 shrink-0" />}
                      <span className={`text-xs ${item.done ? "text-neutral-300" : "text-neutral-600"}`}>{item.label}</span>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          </div>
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
  const [form, setForm] = useState({ name: "", city: "", state: "", notes: "" });

  const createMut = useMutation({
    mutationFn: () => createFbLocation({ name: form.name, city: form.city, state: form.state, notes: form.notes, isActive: true } as any),
    onSuccess: (loc) => { onCreated(loc); setForm({ name: "", city: "", state: "", notes: "" }); onClose(); toast({ title: "Location created", description: `${loc.name} is now ready to configure` }); },
    onError: () => toast({ title: "Error", variant: "destructive" }),
  });

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="bg-neutral-900 border-neutral-800">
        <DialogHeader><DialogTitle className="text-white">Add New Market</DialogTitle></DialogHeader>
        <div className="space-y-4 py-2">
          <div><Label className="text-neutral-300 text-xs">Market / Location Name</Label>
            <Input value={form.name} onChange={e => setForm(p => ({ ...p, name: e.target.value }))} className="bg-neutral-800 border-neutral-700 mt-1" placeholder="e.g., Tampa" data-testid="input-location-name" /></div>
          <div className="grid grid-cols-2 gap-3">
            <div><Label className="text-neutral-300 text-xs">City</Label>
              <Input value={form.city} onChange={e => setForm(p => ({ ...p, city: e.target.value }))} className="bg-neutral-800 border-neutral-700 mt-1" placeholder="Tampa" data-testid="input-location-city" /></div>
            <div><Label className="text-neutral-300 text-xs">State</Label>
              <Input value={form.state} onChange={e => setForm(p => ({ ...p, state: e.target.value }))} className="bg-neutral-800 border-neutral-700 mt-1" placeholder="FL" data-testid="input-location-state" /></div>
          </div>
          <div><Label className="text-neutral-300 text-xs">Notes (optional)</Label>
            <Textarea value={form.notes} onChange={e => setForm(p => ({ ...p, notes: e.target.value }))} className="bg-neutral-800 border-neutral-700 mt-1 text-sm" rows={2} placeholder="Market context, territory notes..." data-testid="input-location-notes" /></div>
        </div>
        <DialogFooter>
          <Button variant="ghost" onClick={onClose}>Cancel</Button>
          <Button onClick={() => createMut.mutate()} disabled={!form.name || !form.city || !form.state || createMut.isPending} data-testid="button-create-location">
            {createMut.isPending ? "Creating..." : "Create Market"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

// ── Main Component ────────────────────────────────────────────────────────────

export default function DashboardScraper() {
  const qc = useQueryClient();
  const [section, setSection] = useState<Section>("dashboard");
  const [selectedLocationId, setSelectedLocationId] = useState<string | null>(null);
  const [addLocOpen, setAddLocOpen] = useState(false);
  const [commentLogFilter, setCommentLogFilter] = useState("all");

  const { data: locations = [], isLoading: locsLoading } = useQuery({
    queryKey: ["fbLocations"],
    queryFn: getFbLocations,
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

  const navItems: { key: Section; label: string; icon: React.ReactNode }[] = [
    { key: "dashboard", label: "Dashboard", icon: <LayoutDashboard className="w-3.5 h-3.5" /> },
    { key: "radar", label: "Lead Radar", icon: <Radar className="w-3.5 h-3.5" /> },
    { key: "locations", label: "Locations", icon: <MapPin className="w-3.5 h-3.5" /> },
    { key: "errors", label: "Errors", icon: <Shield className="w-3.5 h-3.5" /> },
    { key: "comments", label: "Comment Log", icon: <List className="w-3.5 h-3.5" /> },
  ];

  return (
    <DashboardLayout>
      <div className="min-h-screen bg-neutral-950">
        {/* Top Navigation */}
        <div className="border-b border-neutral-800 bg-neutral-950 px-6 py-3 flex items-center justify-between">
          <div className="flex items-center gap-1">
            <Bot className="w-5 h-5 text-primary mr-3" />
            {navItems.map(item => (
              <button key={item.key} onClick={() => setSection(item.key)}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded text-sm transition-colors ${section === item.key ? "bg-neutral-800 text-white" : "text-neutral-400 hover:text-neutral-200"}`}
                data-testid={`nav-${item.key}`}>
                {item.icon}{item.label}
              </button>
            ))}
          </div>
          <Button size="sm" onClick={() => setAddLocOpen(true)} className="gap-1.5" data-testid="button-add-location">
            <Plus className="w-4 h-4" /> Add Market
          </Button>
        </div>

        <div className="flex h-[calc(100vh-56px-56px)]">

          {/* ── Dashboard ── */}
          {section === "dashboard" && <ScraperDashboard locations={locations} />}

          {/* ── Lead Radar ── */}
          {section === "radar" && <OpportunityRadar locations={locations} />}

          {/* ── Locations ── */}
          {section === "locations" && (
            <>
              {/* Sidebar */}
              <div className="w-64 border-r border-neutral-800 bg-neutral-950 flex flex-col shrink-0">
                <div className="p-4 border-b border-neutral-800">
                  <p className="text-neutral-500 text-xs uppercase tracking-widest">Markets ({locations.length})</p>
                </div>
                <div className="flex-1 overflow-y-auto p-2">
                  {locsLoading && <p className="text-neutral-600 text-xs p-3">Loading...</p>}
                  {!locsLoading && locations.length === 0 && (
                    <div className="p-4 text-center">
                      <p className="text-neutral-600 text-xs">No markets yet.</p>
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
                    <h3 className="text-neutral-400 text-lg font-medium mb-2">Select a market</h3>
                    <p className="text-neutral-600 text-sm max-w-sm mb-6">Choose a market from the sidebar to configure clients, account slots, groups, and view its opportunity feed.</p>
                    <Button onClick={() => setAddLocOpen(true)} className="gap-1.5"><Plus className="w-4 h-4" /> Add New Market</Button>
                  </div>
                ) : (
                  <LocationDetail key={selectedLocation.id} location={selectedLocation} />
                )}
              </div>
            </>
          )}

          {/* ── Errors ── */}
          {section === "errors" && <ErrorCenter locations={locations} />}

          {/* ── Comment Log ── */}
          {section === "comments" && (
            <div className="flex-1 overflow-y-auto p-6">
              <div className="max-w-7xl mx-auto">
                <div className="flex items-center justify-between mb-6">
                  <div>
                    <h2 className="text-white text-xl font-bold">Bot Comment Activity Log</h2>
                    <p className="text-neutral-400 text-sm">Every comment posted by the bot across all markets</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <Select value={commentLogFilter} onValueChange={setCommentLogFilter}>
                      <SelectTrigger className="bg-neutral-800 border-neutral-700 h-8 text-xs w-44"><SelectValue placeholder="All markets" /></SelectTrigger>
                      <SelectContent className="bg-neutral-900 border-neutral-800">
                        <SelectItem value="all">All markets</SelectItem>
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
                        <TableHead className="text-neutral-400 text-xs">Market</TableHead>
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
                      {commentLogs.map((log: FbCommentLog) => {
                        const loc = locations.find(l => l.id === log.locationId);
                        return (
                          <TableRow key={log.id} className="border-neutral-800" data-testid={`comment-log-${log.id}`}>
                            <TableCell className="text-neutral-400 text-xs font-mono whitespace-nowrap">{format(new Date(log.postedAt), "MMM d HH:mm")}</TableCell>
                            <TableCell className="text-neutral-300 text-xs">{loc?.name || "—"}</TableCell>
                            <TableCell className="text-neutral-300 text-xs max-w-[120px] truncate">{log.groupName || "—"}</TableCell>
                            <TableCell className="text-neutral-300 text-xs">{log.postAuthor || "—"}</TableCell>
                            <TableCell><Badge variant="outline" className="text-xs">{log.commentNumber}</Badge></TableCell>
                            <TableCell className="text-neutral-300 text-xs max-w-xs"><span className="line-clamp-2">{log.commentText}</span></TableCell>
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
