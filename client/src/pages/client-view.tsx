import { useRoute } from "wouter";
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
import { ShieldAlert, Gift, Search, Check, ChevronLeft, ChevronRight } from "lucide-react";
import { format, subDays, subMonths, startOfDay, eachDayOfInterval, eachWeekOfInterval, startOfWeek } from "date-fns";
import { useState, useMemo } from "react";
import { AreaChart, Area, XAxis, YAxis, Tooltip as RechartsTooltip, ResponsiveContainer } from "recharts";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { getClientByToken, getLeadsByClientId, getLeadMetadataByClientId, upsertLeadMetadata } from "@/lib/api";
import type { Lead, LeadMetadata } from "@shared/schema";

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

function getCurrentMonth(): string {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
}

function getPrevMonth(month: string): string {
  const [y, m] = month.split("-").map(Number);
  const d = new Date(y, m - 2, 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
}

function getNextMonth(month: string): string {
  const [y, m] = month.split("-").map(Number);
  const d = new Date(y, m, 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
}

function formatMonthLabel(month: string): string {
  const [y, m] = month.split("-").map(Number);
  return format(new Date(y, m - 1, 1), "MMMM yyyy");
}

function getMonthBounds(month: string): { start: Date; end: Date } {
  const [y, m] = month.split("-").map(Number);
  return {
    start: new Date(y, m - 1, 1),
    end: new Date(y, m, 1),
  };
}

export default function ClientView() {
  const [, params] = useRoute("/c/:token");
  const token = params?.token || "";
  const queryClient = useQueryClient();

  const [creditDialogOpen, setCreditDialogOpen] = useState(false);
  const [selectLeadDialogOpen, setSelectLeadDialogOpen] = useState(false);
  const [selectedLeadForTracker, setSelectedLeadForTracker] = useState<string | null>(null);
  const [trackerDialogOpen, setTrackerDialogOpen] = useState(false);
  const [noteText, setNoteText] = useState("");
  const [searchQuery, setSearchQuery] = useState("");
  const [chartRange, setChartRange] = useState<"7d" | "30d" | "6m">("7d");
  const [selectedMonth, setSelectedMonth] = useState(getCurrentMonth);

  const { data: client, isLoading: clientLoading } = useQuery({
    queryKey: ["client", token],
    queryFn: () => getClientByToken(token),
    enabled: !!token,
  });

  const { data: clientLeads = [], isLoading: leadsLoading } = useQuery({
    queryKey: ["leads", client?.id],
    queryFn: () => getLeadsByClientId(client!.id),
    enabled: !!client?.id,
  });

  const { data: leadMetadataList = [] } = useQuery({
    queryKey: ["leadMetadata", client?.id],
    queryFn: () => getLeadMetadataByClientId(client!.id),
    enabled: !!client?.id,
  });

  const metadataMap = leadMetadataList.reduce((acc, meta) => {
    acc[meta.leadId] = meta;
    return acc;
  }, {} as Record<string, LeadMetadata>);

  const creditedLeads = new Set(leadMetadataList.filter(m => m.isCredited).map(m => m.leadId));
  const usedCredits = creditedLeads.size;

  const monthBounds = useMemo(() => getMonthBounds(selectedMonth), [selectedMonth]);

  const monthLeads = useMemo(() => {
    return clientLeads.filter(lead => {
      const d = new Date(lead.date);
      return d >= monthBounds.start && d < monthBounds.end;
    });
  }, [clientLeads, monthBounds]);

  const monthBillableLeads = useMemo(() => {
    return monthLeads.filter(lead => lead.status !== "Credited");
  }, [monthLeads]);

  const filteredLeads = useMemo(() => {
    let leads = monthLeads;
    if (searchQuery.trim()) {
      const query = searchQuery.toLowerCase();
      leads = leads.filter(lead =>
        lead.name?.toLowerCase().includes(query) ||
        lead.phone?.toLowerCase().includes(query) ||
        lead.service?.toLowerCase().includes(query)
      );
    }
    return leads;
  }, [monthLeads, searchQuery]);

  const chartData = useMemo(() => {
    const now = new Date();
    let startDate: Date;
    let useWeeklyBuckets = false;

    if (chartRange === "7d") {
      startDate = subDays(now, 7);
    } else if (chartRange === "30d") {
      startDate = subDays(now, 30);
    } else {
      startDate = subMonths(now, 6);
      useWeeklyBuckets = true;
    }

    if (useWeeklyBuckets) {
      const weeks = eachWeekOfInterval({ start: startDate, end: now }, { weekStartsOn: 0 });
      return weeks.map(weekStart => {
        const weekEnd = new Date(weekStart);
        weekEnd.setDate(weekEnd.getDate() + 7);
        const count = clientLeads.filter(lead => {
          const leadDate = new Date(lead.date);
          return leadDate >= weekStart && leadDate < weekEnd;
        }).length;
        return {
          date: format(weekStart, "MMM d"),
          leads: count,
        };
      });
    } else {
      const days = eachDayOfInterval({ start: startDate, end: now });
      return days.map(day => {
        const dayStart = startOfDay(day);
        const dayEnd = new Date(dayStart);
        dayEnd.setDate(dayEnd.getDate() + 1);
        const count = clientLeads.filter(lead => {
          const leadDate = new Date(lead.date);
          return leadDate >= dayStart && leadDate < dayEnd;
        }).length;
        return {
          date: format(day, chartRange === "7d" ? "EEE" : "MMM d"),
          leads: count,
        };
      });
    }
  }, [clientLeads, chartRange]);

  const meetingSetCount = monthBillableLeads.filter(lead =>
    metadataMap[lead.id]?.followUpStatus === "meeting_set"
  ).length;
  const meetingRate = monthBillableLeads.length > 0
    ? ((meetingSetCount / monthBillableLeads.length) * 100).toFixed(1)
    : null;

  const leadCredits = Math.floor(monthBillableLeads.length / 10);
  const availableCredits = leadCredits - usedCredits;

  const updateMetadataMutation = useMutation({
    mutationFn: upsertLeadMetadata,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["leadMetadata", client?.id] });
      queryClient.invalidateQueries({ queryKey: ["leads", client?.id] });
    },
  });

  if (clientLoading) {
    return (
      <div className="min-h-screen bg-black text-white flex items-center justify-center p-4">
        <div className="text-center">
          <p className="text-gray-400">Loading...</p>
        </div>
      </div>
    );
  }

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

  const handleUseCredit = () => {
    setCreditDialogOpen(false);
    setSelectLeadDialogOpen(true);
  };

  const handleSelectLead = (leadId: string) => {
    if (!client) return;
    updateMetadataMutation.mutate({
      leadId,
      clientId: client.id,
      isCredited: true,
      followUpStatus: metadataMap[leadId]?.followUpStatus || "none",
      notes: metadataMap[leadId]?.notes || "",
    });
    setSelectLeadDialogOpen(false);
  };

  const handleOpenTracker = (leadId: string) => {
    setSelectedLeadForTracker(leadId);
    setNoteText(metadataMap[leadId]?.notes || "");
    setTrackerDialogOpen(true);
  };

  const handleSaveNotes = () => {
    if (selectedLeadForTracker && client) {
      updateMetadataMutation.mutate({
        leadId: selectedLeadForTracker,
        clientId: client.id,
        followUpStatus: metadataMap[selectedLeadForTracker]?.followUpStatus || "none",
        notes: noteText,
        isCredited: metadataMap[selectedLeadForTracker]?.isCredited || false,
      });
    }
  };

  const handleStatusChange = (status: FollowUpStatus) => {
    if (selectedLeadForTracker && client) {
      updateMetadataMutation.mutate({
        leadId: selectedLeadForTracker,
        clientId: client.id,
        followUpStatus: status,
        notes: metadataMap[selectedLeadForTracker]?.notes || "",
        isCredited: metadataMap[selectedLeadForTracker]?.isCredited || false,
      });
    }
  };

  const getStatusBadge = (status: string | undefined) => {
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
  const disputedCount = clientLeads.filter(l => l.status === "disputed").length;

  return (
    <div className="min-h-screen bg-background text-foreground font-sans">
      <header className="border-b border-border bg-card/50 backdrop-blur-md sticky top-0 z-10">
        <div className="max-w-6xl mx-auto px-4 py-4 flex justify-between items-center">
          <div>
            <h1 className="text-xl font-bold tracking-tight" data-testid="text-client-company">{client.company}</h1>
            <p className="text-xs text-muted-foreground font-mono" data-testid="text-client-id">ID: {client.id} • LIVE REPORT</p>
          </div>
          <div className="flex items-center gap-2">
            {client.status === "paused" ? (
              <>
                <span className="flex h-2 w-2 rounded-full bg-yellow-500"></span>
                <span className="text-xs font-medium text-yellow-500">PAUSED</span>
              </>
            ) : client.status === "inactive" ? (
              <>
                <span className="flex h-2 w-2 rounded-full bg-red-500"></span>
                <span className="text-xs font-medium text-red-500">INACTIVE</span>
              </>
            ) : (
              <>
                <span className="flex h-2 w-2 rounded-full bg-green-500 animate-pulse"></span>
                <span className="text-xs font-medium text-green-500">LIVE</span>
              </>
            )}
          </div>
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-4 py-8 space-y-8">
        {/* Month Selector */}
        <div className="flex items-center justify-center gap-3">
          <Button
            variant="ghost"
            size="icon"
            onClick={() => setSelectedMonth(getPrevMonth(selectedMonth))}
            data-testid="button-prev-month"
          >
            <ChevronLeft className="h-5 w-5" />
          </Button>
          <span className="text-lg font-semibold min-w-[180px] text-center" data-testid="text-selected-month">
            {formatMonthLabel(selectedMonth)}
          </span>
          <Button
            variant="ghost"
            size="icon"
            onClick={() => setSelectedMonth(getNextMonth(selectedMonth))}
            disabled={selectedMonth >= getCurrentMonth()}
            data-testid="button-next-month"
          >
            <ChevronRight className="h-5 w-5" />
          </Button>
        </div>

        {/* Metrics */}
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-4">
          <Card className="bg-card border-border">
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground uppercase">Total Leads</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-3xl font-bold" data-testid="text-total-leads">{monthBillableLeads.length}</div>
            </CardContent>
          </Card>
          <Card className="bg-card border-border">
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground uppercase">Lead Credits</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-3xl font-bold text-blue-400 flex items-center gap-2" data-testid="text-lead-credits">
                {availableCredits > 0 ? availableCredits : 0}
                {availableCredits > 0 && <Gift className="w-5 h-5" />}
              </div>
              <p className="text-xs text-muted-foreground mt-1">1 credit per 10 leads</p>
            </CardContent>
          </Card>
          <Card className="bg-card border-border">
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground uppercase">Meeting Rate</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-3xl font-bold text-blue-400" data-testid="text-meeting-rate">
                {meetingRate !== null ? `${meetingRate}%` : "—"}
              </div>
              <p className="text-xs text-muted-foreground mt-1">
                {meetingSetCount} of {monthBillableLeads.length} lead{monthBillableLeads.length !== 1 ? 's' : ''}
              </p>
            </CardContent>
          </Card>
          <Card className="bg-card border-border">
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground uppercase">Last 24h</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-3xl font-bold" data-testid="text-last-24h">
                {clientLeads.filter(l => new Date(l.date).getTime() > Date.now() - 86400000).length}
              </div>
            </CardContent>
          </Card>
          {(client?.showLeadBudget ?? true) && (
            <Card className="bg-card border-border">
              <CardHeader className="pb-2">
                <CardTitle className="text-sm font-medium text-muted-foreground uppercase">Lead Budget</CardTitle>
              </CardHeader>
              <CardContent>
                <div 
                  className={`text-3xl font-bold ${(client?.leadBudgetCents ?? 0) < 0 ? 'text-red-400/70' : 'text-purple-400'}`}
                  data-testid="text-lead-budget"
                >
                  {(client?.leadBudgetCents ?? 0) < 0 ? '-' : ''}${Math.abs((client?.leadBudgetCents ?? 0) / 100).toFixed(2)}
                </div>
              </CardContent>
            </Card>
          )}
        </div>

        {/* Lead Credits Action Bar */}
        {availableCredits > 0 && (
          <div className="bg-blue-500/10 border border-blue-500/20 rounded-lg p-4 flex justify-between items-center">
            <div>
              <h4 className="font-semibold text-blue-400">You have {availableCredits} lead credit{availableCredits !== 1 ? 's' : ''}!</h4>
              <p className="text-sm text-muted-foreground mt-1">Replace a lead at no cost with your Ghost Leads credit.</p>
            </div>
            <Button 
              onClick={() => setCreditDialogOpen(true)}
              className="bg-blue-600 hover:bg-blue-700"
              data-testid="button-use-credit"
            >
              Use Lead Credit
            </Button>
          </div>
        )}

        {/* Leads Over Time Chart */}
        <Card className="bg-card border-border">
          <CardHeader className="pb-2">
            <div className="flex items-center justify-between">
              <CardTitle className="text-lg font-semibold">Leads Delivered Over Time</CardTitle>
              <div className="flex gap-1">
                <Button
                  size="sm"
                  variant={chartRange === "7d" ? "default" : "outline"}
                  onClick={() => setChartRange("7d")}
                  className="text-xs h-7 px-2"
                  data-testid="button-chart-7d"
                >
                  7 Days
                </Button>
                <Button
                  size="sm"
                  variant={chartRange === "30d" ? "default" : "outline"}
                  onClick={() => setChartRange("30d")}
                  className="text-xs h-7 px-2"
                  data-testid="button-chart-30d"
                >
                  30 Days
                </Button>
                <Button
                  size="sm"
                  variant={chartRange === "6m" ? "default" : "outline"}
                  onClick={() => setChartRange("6m")}
                  className="text-xs h-7 px-2"
                  data-testid="button-chart-6m"
                >
                  6 Months
                </Button>
              </div>
            </div>
          </CardHeader>
          <CardContent>
            <div className="h-[200px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={chartData} margin={{ top: 10, right: 10, left: 0, bottom: 0 }}>
                  <defs>
                    <linearGradient id="leadGradient" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#3b82f6" stopOpacity={0.3}/>
                      <stop offset="95%" stopColor="#3b82f6" stopOpacity={0}/>
                    </linearGradient>
                  </defs>
                  <XAxis 
                    dataKey="date" 
                    axisLine={false} 
                    tickLine={false} 
                    tick={{ fill: '#6b7280', fontSize: 10 }}
                  />
                  <YAxis 
                    axisLine={false} 
                    tickLine={false} 
                    tick={{ fill: '#6b7280', fontSize: 10 }}
                    allowDecimals={false}
                  />
                  <RechartsTooltip 
                    contentStyle={{ 
                      backgroundColor: '#1f2937', 
                      border: '1px solid #374151', 
                      borderRadius: '8px',
                      fontSize: '12px'
                    }}
                    labelStyle={{ color: '#9ca3af' }}
                    itemStyle={{ color: '#3b82f6' }}
                  />
                  <Area 
                    type="monotone" 
                    dataKey="leads" 
                    stroke="#3b82f6" 
                    strokeWidth={2}
                    fill="url(#leadGradient)" 
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>

        {/* Lead Table */}
        <div className="bg-card border border-border rounded-lg shadow-sm overflow-hidden">
          <div className="p-4 border-b border-border flex items-center justify-between">
            <h3 className="text-lg font-semibold">Lead History</h3>
            <div className="relative w-64">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="Search leads..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-9 h-9"
                data-testid="input-search-leads"
              />
            </div>
          </div>
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow className="hover:bg-transparent">
                  <TableHead className="w-24">Date</TableHead>
                  <TableHead className="w-28">Source</TableHead>
                  <TableHead>Name</TableHead>
                  <TableHead>Phone</TableHead>
                  <TableHead className="w-20">ZIP</TableHead>
                  <TableHead>Service</TableHead>
                  <TableHead className="w-24">Status</TableHead>
                  <TableHead className="w-1/4">Follow Up & Notes</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredLeads.map((lead) => (
                  <TableRow key={lead.id} data-testid={`row-lead-${lead.id}`}>
                    <TableCell className="font-mono text-xs text-muted-foreground" data-testid={`text-lead-date-${lead.id}`}>
                      {format(new Date(lead.date), "MMM d, HH:mm")}
                    </TableCell>
                    <TableCell data-testid={`text-lead-source-${lead.id}`}>
                      <div className="flex items-center gap-2">
                        <span className="text-lg">
                          {(() => {
                            const src = lead.source?.toLowerCase() || "";
                            if (src.includes("google")) return "🔍";
                            if (src.includes("facebook")) return "📘";
                            if (src.includes("tiktok")) return "🎵";
                            if (src.includes("youtube")) return "▶️";
                            return "📋";
                          })()}
                        </span>
                        <div className="flex flex-col">
                          <span className="text-xs font-medium">{lead.source || "-"}</span>
                          {lead.isMarketRate && lead.marketRateStatus === "pending" ? (
                            <TooltipProvider>
                              <Tooltip>
                                <TooltipTrigger asChild>
                                  <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-medium bg-purple-500/20 text-purple-400 border border-purple-500/30 cursor-help">
                                    Calculating
                                  </span>
                                </TooltipTrigger>
                                <TooltipContent side="top" className="max-w-xs text-center">
                                  <p>Lead Prices Are Dependent On Market Rates And Are Calculated Within 24 Hours Of Delivery.</p>
                                </TooltipContent>
                              </Tooltip>
                            </TooltipProvider>
                          ) : (
                            <span className="text-xs text-green-500 font-mono">${lead.finalLeadPrice || lead.price || "0"}</span>
                          )}
                        </div>
                      </div>
                    </TableCell>
                    <TableCell className="font-medium" data-testid={`text-lead-name-${lead.id}`}>{lead.name || "-"}</TableCell>
                    <TableCell data-testid={`text-lead-phone-${lead.id}`}>{lead.phone || "-"}</TableCell>
                    <TableCell className="font-mono text-xs" data-testid={`text-lead-zip-${lead.id}`}>{lead.zip || "-"}</TableCell>
                    <TableCell data-testid={`text-lead-service-${lead.id}`}>{lead.service || "-"}</TableCell>
                    <TableCell>
                      {(() => {
                        const status = lead.status || "Delivered";
                        if (status === "Credited") {
                          return <Badge className="h-5 text-[10px] px-2 bg-blue-500 hover:bg-blue-600" data-testid={`badge-credited-${lead.id}`}>Credited</Badge>;
                        } else if (status === "Paid" || status === "Delivered") {
                          return <Badge variant="outline" className="h-5 text-[10px] px-2 border-green-500/30 text-green-500 bg-green-500/10" data-testid={`badge-delivered-${lead.id}`}>{status}</Badge>;
                        } else if (status === "disputed") {
                          return <Badge variant="destructive" className="h-5 text-[10px] px-2" data-testid={`badge-disputed-${lead.id}`}>Disputed</Badge>;
                        } else {
                          return <Badge variant="outline" className="h-5 text-[10px] px-2 border-green-500/30 text-green-500 bg-green-500/10" data-testid={`badge-delivered-${lead.id}`}>Delivered</Badge>;
                        }
                      })()}
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="flex flex-col gap-2">
                        <button 
                          onClick={() => handleOpenTracker(lead.id)}
                          className="text-xs text-primary hover:text-primary/80 transition-colors inline-block"
                          data-testid={`button-status-${lead.id}`}
                        >
                          {metadataMap[lead.id]?.followUpStatus ? (
                            <div>{getStatusBadge(metadataMap[lead.id].followUpStatus)}</div>
                          ) : (
                            <span className="text-muted-foreground hover:text-foreground">+ Status</span>
                          )}
                        </button>

                        <button 
                          onClick={() => handleOpenTracker(lead.id)}
                          className="text-xs text-left text-muted-foreground hover:text-foreground transition-colors w-full max-w-full overflow-hidden relative"
                          data-testid={`button-notes-${lead.id}`}
                        >
                          {metadataMap[lead.id]?.notes ? (
                            <span 
                              className="relative block max-h-[3rem] md:max-h-none overflow-hidden"
                              style={{
                                display: '-webkit-box',
                                WebkitLineClamp: 2,
                                WebkitBoxOrient: 'vertical' as const,
                                wordBreak: 'break-word',
                                overflowWrap: 'anywhere',
                                whiteSpace: 'normal',
                              }}
                            >
                              {metadataMap[lead.id].notes}
                            </span>
                          ) : (
                            <span className="italic">+ Add notes</span>
                          )}
                          {metadataMap[lead.id]?.notes && (
                            <div className="absolute bottom-0 left-0 right-0 h-4 bg-gradient-to-t from-background to-transparent pointer-events-none md:hidden" />
                          )}
                        </button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
                {filteredLeads.length === 0 && (
                  <TableRow>
                    <TableCell colSpan={8} className="text-center py-8 text-muted-foreground">
                      {searchQuery ? "No leads found matching your search." : "No leads found for this month."}
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          </div>
        </div>
      </main>

      {/* Use Credit Confirmation Dialog */}
      <AlertDialog open={creditDialogOpen} onOpenChange={setCreditDialogOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Use Lead Credit</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to use a lead credit? Ghost Leads will replace this lead at no cost.
              <p className="text-xs text-muted-foreground mt-2">
                You will have {availableCredits - 1} credit{availableCredits - 1 !== 1 ? 's' : ''} after
              </p>
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel data-testid="button-cancel-credit">Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={handleUseCredit} className="bg-blue-600 hover:bg-blue-700" data-testid="button-confirm-credit">
              Continue
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Select Lead Dialog */}
      <Dialog open={selectLeadDialogOpen} onOpenChange={setSelectLeadDialogOpen}>
        <DialogContent className="max-w-3xl max-h-[80vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Select Lead to Credit</DialogTitle>
            <DialogDescription>
              Choose which lead you'd like to replace with your Ghost Leads credit.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-2">
            {clientLeads.filter(l => !creditedLeads.has(l.id)).map((lead) => (
              <button
                key={lead.id}
                onClick={() => handleSelectLead(lead.id)}
                className="w-full p-4 border border-border rounded-lg hover:bg-muted/50 transition-colors text-left"
                data-testid={`button-select-lead-${lead.id}`}
              >
                <div className="flex justify-between items-start">
                  <div>
                    <div className="font-medium">{lead.name}</div>
                    <div className="text-sm text-muted-foreground">{lead.phone} • {lead.service}</div>
                    <div className="text-xs text-muted-foreground font-mono mt-1">
                      {format(new Date(lead.date), "MMM d, yyyy 'at' HH:mm")}
                    </div>
                  </div>
                  {lead.status === "disputed" && (
                    <Badge variant="destructive" className="text-[10px] px-2">Disputed</Badge>
                  )}
                </div>
              </button>
            ))}
          </div>
        </DialogContent>
      </Dialog>

      {/* Follow-Up Tracker Dialog */}
      <Dialog open={trackerDialogOpen} onOpenChange={setTrackerDialogOpen}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>Follow-Up Tracker</DialogTitle>
            <DialogDescription>
              {selectedLead && (
                <div className="mt-2">
                  <div className="font-medium text-foreground">{selectedLead.name}</div>
                  <div className="text-sm">{selectedLead.phone} • {selectedLead.service}</div>
                </div>
              )}
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4">
            <div>
              <label className="text-sm font-medium mb-2 block">Follow-Up Status</label>
              <div className="grid grid-cols-3 gap-2">
                {followUpOptions.map((option) => {
                  const isSelected = metadataMap[selectedLeadForTracker || ""]?.followUpStatus === option.value;
                  return (
                    <Button
                      key={option.value}
                      onClick={() => handleStatusChange(option.value)}
                      className={`${option.color} text-white text-xs relative transition-all ${
                        isSelected 
                          ? 'ring-2 ring-white ring-offset-2 ring-offset-background shadow-lg shadow-white/20' 
                          : 'opacity-70 hover:opacity-100'
                      }`}
                      data-testid={`button-followup-${option.value}`}
                    >
                      {isSelected && <Check className="w-3 h-3 mr-1" />}
                      {option.label}
                    </Button>
                  );
                })}
              </div>
            </div>

            <div>
              <label className="text-sm font-medium mb-2 block">Notes</label>
              <Textarea 
                placeholder="Add notes about this lead..." 
                className="min-h-[120px]"
                value={noteText}
                onChange={(e) => setNoteText(e.target.value)}
                onBlur={handleSaveNotes}
                data-testid="textarea-lead-notes"
              />
              <p className="text-xs text-muted-foreground mt-1">Notes save automatically</p>
            </div>
          </div>

          <DialogFooter>
            <Button onClick={() => setTrackerDialogOpen(false)} data-testid="button-close-tracker">Close</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}