import { DashboardLayout } from "@/components/layout/DashboardLayout";
import { StatCard } from "@/components/ui/stat-card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { 
  Table, 
  TableBody, 
  TableCell, 
  TableHead, 
  TableHeader, 
  TableRow 
} from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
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
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Search, ExternalLink, ArrowUpRight, DollarSign, Users, Activity, TrendingUp, Settings, Pencil, Trash2, X, Check, ClipboardList, Loader2, ChevronLeft, ChevronRight, Calendar } from "lucide-react";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useState, useMemo } from "react";
import { Link } from "wouter";
import { AreaChart, Area, XAxis, YAxis, Tooltip as RechartsTooltip, ResponsiveContainer } from "recharts";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { getAllClients, getAllLeads, updateClientStatus, updateClientAdSpend, updateClientBalance, updateClientLeadBudget, getLeadsByClientId, updateLead, deleteLead, getOverviewMetrics, getMonthlyAdSpend, updateMonthlyAdSpend, updateShowLeadBudget, updateCreativeCadence, updateMonthlyFinancials } from "@/lib/api";
import { getDemoMetrics, getDemoClients, getDemoChartData, getDemoMonthlyAdSpend } from "@/lib/mock-overview-data";
import { toast } from "sonner";
import { format, eachDayOfInterval, startOfDay, differenceInDays } from "date-fns";
import type { Lead, Client } from "@shared/schema";

type StatKey = "revenue" | "leads" | "avgCost" | "activeClients" | "adSpend" | "profit" | "vaPayroll" | "softwareStack";

function getCurrentMonth() {
  return new Date().toISOString().slice(0, 7);
}

function formatMonthLabel(month: string) {
  const [year, mon] = month.split("-").map(Number);
  const date = new Date(year, mon - 1, 1);
  return format(date, "MMMM yyyy");
}

function prevMonth(month: string) {
  const [year, mon] = month.split("-").map(Number);
  const d = new Date(year, mon - 2, 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
}

function nextMonth(month: string) {
  const [year, mon] = month.split("-").map(Number);
  const d = new Date(year, mon, 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
}

export default function DashboardView() {
  const queryClient = useQueryClient();
  const [searchTerm, setSearchTerm] = useState("");
  const [selectedMonth, setSelectedMonth] = useState(getCurrentMonth());
  const [visibleStats, setVisibleStats] = useState<Record<StatKey, boolean>>({
    revenue: true,
    leads: true,
    avgCost: true,
    activeClients: true,
    adSpend: true,
    profit: true,
    vaPayroll: true,
    softwareStack: true,
  });
  const [editFinancialOpen, setEditFinancialOpen] = useState(false);
  const [editFinancialKey, setEditFinancialKey] = useState<"vaPayroll" | "softwareStack" | null>(null);
  const [editFinancialValue, setEditFinancialValue] = useState("");
  const [resetDialogOpen, setResetDialogOpen] = useState(false);
  const [selectedClientId, setSelectedClientId] = useState<string | null>(null);
  
  // Manage Leads modal state
  const [manageLeadsOpen, setManageLeadsOpen] = useState(false);
  const [selectedClient, setSelectedClient] = useState<Client | null>(null);
  const [leadSearchQuery, setLeadSearchQuery] = useState("");
  const [editingLeadId, setEditingLeadId] = useState<string | null>(null);
  const [editForm, setEditForm] = useState({ name: "", phone: "", zip: "", service: "" });
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [leadToDelete, setLeadToDelete] = useState<Lead | null>(null);
  const [updatingStatusId, setUpdatingStatusId] = useState<string | null>(null);
  const [settingPriceLeadId, setSettingPriceLeadId] = useState<string | null>(null);
  const [pendingPrice, setPendingPrice] = useState("");
  const [addingBudgetClientId, setAddingBudgetClientId] = useState<string | null>(null);
  const [budgetAmount, setBudgetAmount] = useState("");
  const [creativeCadenceConfirmId, setCreativeCadenceConfirmId] = useState<string | null>(null);
  const [sortByCreativeCadence, setSortByCreativeCadence] = useState<"asc" | "desc" | null>("asc");
  const [demoMode, setDemoMode] = useState(false);

  // Fetch clients and leads
  const { data: clients = [] } = useQuery({
    queryKey: ["clients"],
    queryFn: getAllClients,
  });

  const { data: leads = [] } = useQuery({
    queryKey: ["leads"],
    queryFn: getAllLeads,
  });

  const { data: overviewMetrics } = useQuery({
    queryKey: ["overviewMetrics", selectedMonth],
    queryFn: () => getOverviewMetrics(selectedMonth),
  });

  const { data: monthlyAdSpendData = [] } = useQuery({
    queryKey: ["monthlyAdSpend", selectedMonth],
    queryFn: () => getMonthlyAdSpend(selectedMonth),
  });

  // Mutations
  const statusMutation = useMutation({
    mutationFn: ({ id, status }: { id: string; status: string }) => updateClientStatus(id, status),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["clients"] });
    },
  });

  const adSpendMutation = useMutation({
    mutationFn: ({ id, adSpend }: { id: string; adSpend: number }) => updateClientAdSpend(id, adSpend),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["clients"] });
    },
  });

  const balanceMutation = useMutation({
    mutationFn: ({ id, balance }: { id: string; balance: number }) => updateClientBalance(id, balance),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["clients"] });
    },
  });

  const budgetMutation = useMutation({
    mutationFn: ({ id, deltaCents }: { id: string; deltaCents: number }) => updateClientLeadBudget(id, deltaCents),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["clients"] });
      toast.success("Budget updated");
      setAddingBudgetClientId(null);
      setBudgetAmount("");
    },
  });

  const creativeCadenceMutation = useMutation({
    mutationFn: ({ id, date }: { id: string; date: string | null }) => updateCreativeCadence(id, date),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["clients"] });
      toast.success("Creative cadence updated");
      setCreativeCadenceConfirmId(null);
    },
  });

  const monthlyAdSpendMutation = useMutation({
    mutationFn: ({ clientId, month, amount }: { clientId: string; month: string; amount: number }) =>
      updateMonthlyAdSpend(clientId, month, amount),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["monthlyAdSpend", selectedMonth] });
      queryClient.invalidateQueries({ queryKey: ["overviewMetrics", selectedMonth] });
    },
  });

  const monthlyFinancialsMutation = useMutation({
    mutationFn: ({ month, data }: { month: string; data: { vaPayroll?: number; softwareStack?: number } }) =>
      updateMonthlyFinancials(month, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["overviewMetrics", selectedMonth] });
      toast.success("Saved");
      setEditFinancialOpen(false);
      setEditFinancialKey(null);
      setEditFinancialValue("");
    },
    onError: () => {
      toast.error("Failed to save");
    },
  });

  const showBudgetMutation = useMutation({
    mutationFn: ({ id, showLeadBudget }: { id: string; showLeadBudget: boolean }) =>
      updateShowLeadBudget(id, showLeadBudget),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["clients"] });
    },
  });

  // Fetch leads for selected client
  const { data: clientLeads = [], isLoading: leadsLoading } = useQuery({
    queryKey: ["clientLeads", selectedClient?.id],
    queryFn: () => selectedClient ? getLeadsByClientId(selectedClient.id) : Promise.resolve([]),
    enabled: !!selectedClient && manageLeadsOpen,
  });

  // Lead mutations
  const updateLeadMutation = useMutation({
    mutationFn: ({ leadId, data }: { leadId: string; data: { name?: string; phone?: string; zip?: string; service?: string; status?: string; finalLeadPrice?: string; marketRateStatus?: string } }) => 
      updateLead(leadId, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["clientLeads", selectedClient?.id] });
      queryClient.invalidateQueries({ queryKey: ["leads"] });
      toast.success("Lead updated");
      setEditingLeadId(null);
      setUpdatingStatusId(null);
    },
    onError: (error: Error) => {
      toast.error(error.message || "Failed to update lead");
      setUpdatingStatusId(null);
    },
  });

  const deleteLeadMutation = useMutation({
    mutationFn: (leadId: string) => deleteLead(leadId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["clientLeads", selectedClient?.id] });
      queryClient.invalidateQueries({ queryKey: ["leads"] });
      toast.success("Lead deleted");
      setDeleteDialogOpen(false);
      setLeadToDelete(null);
    },
    onError: (error: Error) => {
      toast.error(error.message || "Failed to delete lead");
    },
  });

  // Calculate stats for each client (for table display - all time)
  const clientsWithStats = clients.map(client => {
    const clientLeads = leads.filter(l => l.clientId === client.id);
    const soldLeads = clientLeads.filter(l => l.status === "sold");
    const disputedLeads = clientLeads.filter(l => l.status === "disputed");
    
    const billableLeads = soldLeads.filter(lead => 
      !(lead.isMarketRate && lead.marketRateStatus === "pending")
    );
    
    return {
      ...client,
      totalLeads: soldLeads.length,
      disputedLeads: disputedLeads.length,
      totalVolume: billableLeads.reduce((sum, lead) => sum + parseFloat(lead.finalLeadPrice || lead.price || "0"), 0),
    };
  });

  const totalRevenue = overviewMetrics?.totalRevenue ?? 0;
  const totalLeads = overviewMetrics?.totalLeads ?? 0;
  const totalAdSpend = overviewMetrics?.totalAdSpend ?? 0;
  const totalProfit = overviewMetrics?.totalProfit ?? 0;
  const activeClientsCount = overviewMetrics?.activeClients ?? 0;
  const avgLeadCost = overviewMetrics?.avgLeadCost ?? 0;
  const vaPayrollValue = overviewMetrics?.vaPayroll ?? 0;
  const softwareStackValue = overviewMetrics?.softwareStack ?? 0;

  // Demo-mode overrides — never reads from the database
  const demoData = demoMode ? getDemoMetrics(selectedMonth) : null;
  const displayRevenue       = demoData?.totalRevenue    ?? totalRevenue;
  const displayLeads         = demoData?.totalLeads      ?? totalLeads;
  const displayAdSpend       = demoData?.totalAdSpend    ?? totalAdSpend;
  const displayProfit        = demoData?.totalProfit     ?? totalProfit;
  const displayActiveClients = demoData?.activeClients   ?? activeClientsCount;
  const displayAvgLeadCost   = demoData?.avgLeadCost     ?? avgLeadCost;
  const displayVaPayroll     = demoData?.vaPayroll       ?? vaPayrollValue;
  const displaySoftwareStack = demoData?.softwareStack   ?? softwareStackValue;

  const getClientMonthlyAdSpend = (clientId: string) => {
    if (demoMode) return getDemoMonthlyAdSpend(clientId, selectedMonth);
    const record = monthlyAdSpendData.find(r => r.clientId === clientId);
    return record ? parseFloat(record.amount) : 0;
  };
  
  const filteredClients = clientsWithStats.filter(client => 
    client.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
    client.company.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const sortedClients = [...filteredClients].sort((a, b) => {
    if (sortByCreativeCadence) {
      const aDate = a.lastCreativeLaunchDate || "";
      const bDate = b.lastCreativeLaunchDate || "";
      if (!aDate && !bDate) return 0;
      if (!aDate) return sortByCreativeCadence === "asc" ? -1 : 1;
      if (!bDate) return sortByCreativeCadence === "asc" ? 1 : -1;
      const cmp = aDate.localeCompare(bDate);
      return sortByCreativeCadence === "asc" ? cmp : -cmp;
    }
    const statusOrder = { active: 0, paused: 1, inactive: 2 };
    return statusOrder[a.status as keyof typeof statusOrder] - statusOrder[b.status as keyof typeof statusOrder];
  });

  const getStatusColor = (status: string) => {
    switch(status) {
      case "active": return "bg-green-500/10 text-green-500 border-green-500/20";
      case "paused": return "bg-yellow-500/10 text-yellow-500 border-yellow-500/20";
      case "inactive": return "bg-red-500/10 text-red-500 border-red-500/20";
      default: return "";
    }
  };

  const getStatusLabel = (status: string) => {
    return status.charAt(0).toUpperCase() + status.slice(1);
  };

  const handleStatusChange = (clientId: string, newStatus: string) => {
    statusMutation.mutate({ id: clientId, status: newStatus });
  };

  const handleAdSpendChange = (clientId: string, value: number) => {
    adSpendMutation.mutate({ id: clientId, adSpend: value });
  };

  const handleResetBalance = () => {
    if (selectedClientId) {
      balanceMutation.mutate({ id: selectedClientId, balance: 0 });
      setResetDialogOpen(false);
      setSelectedClientId(null);
    }
  };

  const openResetDialog = (clientId: string) => {
    setSelectedClientId(clientId);
    setResetDialogOpen(true);
  };

  // Manage Leads helpers
  const openManageLeads = (client: Client) => {
    setSelectedClient(client);
    setManageLeadsOpen(true);
    setLeadSearchQuery("");
    setEditingLeadId(null);
  };

  const closeManageLeads = () => {
    setManageLeadsOpen(false);
    setSelectedClient(null);
    setLeadSearchQuery("");
    setEditingLeadId(null);
  };

  const startEditLead = (lead: Lead) => {
    setEditingLeadId(lead.id);
    setEditForm({
      name: lead.name || "",
      phone: lead.phone || "",
      zip: lead.zip || "",
      service: lead.service || "",
    });
  };

  const cancelEditLead = () => {
    setEditingLeadId(null);
    setEditForm({ name: "", phone: "", zip: "", service: "" });
  };

  const saveEditLead = () => {
    if (editingLeadId) {
      updateLeadMutation.mutate({ leadId: editingLeadId, data: editForm });
    }
  };

  const confirmDeleteLead = (lead: Lead) => {
    setLeadToDelete(lead);
    setDeleteDialogOpen(true);
  };

  const handleLeadStatusChange = (leadId: string, newStatus: string) => {
    setUpdatingStatusId(leadId);
    updateLeadMutation.mutate({ leadId, data: { status: newStatus } });
  };

  const startSettingPrice = (lead: Lead) => {
    setSettingPriceLeadId(lead.id);
    setPendingPrice(lead.finalLeadPrice || "");
  };

  const cancelSettingPrice = () => {
    setSettingPriceLeadId(null);
    setPendingPrice("");
  };

  const saveMarketRatePrice = () => {
    if (settingPriceLeadId && pendingPrice) {
      updateLeadMutation.mutate({ 
        leadId: settingPriceLeadId, 
        data: { finalLeadPrice: pendingPrice, marketRateStatus: "set" } 
      });
      setSettingPriceLeadId(null);
      setPendingPrice("");
    }
  };

  const getLeadStatusColor = (status: string | null) => {
    switch(status) {
      case "Delivered": return "bg-green-500/10 text-green-500 border-green-500/20";
      case "Paid": return "bg-green-500/10 text-green-500 border-green-500/20";
      case "Credited": return "bg-blue-500/10 text-blue-500 border-blue-500/20";
      default: return "bg-green-500/10 text-green-500 border-green-500/20";
    }
  };

  const executeDeleteLead = () => {
    if (leadToDelete) {
      deleteLeadMutation.mutate(leadToDelete.id);
    }
  };

  const filteredClientLeads = clientLeads.filter((lead: Lead) =>
    lead.name?.toLowerCase().includes(leadSearchQuery.toLowerCase()) ||
    lead.phone?.toLowerCase().includes(leadSearchQuery.toLowerCase()) ||
    lead.zip?.toLowerCase().includes(leadSearchQuery.toLowerCase()) ||
    lead.service?.toLowerCase().includes(leadSearchQuery.toLowerCase())
  );

  const getSourceIcon = (source: string | null) => {
    const src = source?.toLowerCase() || "";
    if (src.includes("google")) return "🔍";
    if (src.includes("facebook")) return "📘";
    if (src.includes("tiktok")) return "🎵";
    if (src.includes("youtube")) return "▶️";
    return "📋";
  };

  const toggleStat = (key: StatKey) => {
    setVisibleStats(prev => ({ ...prev, [key]: !prev[key] }));
  };

  const statConfigs = [
    { key: "revenue" as StatKey, title: "Total Revenue", value: `$${Math.round(displayRevenue).toLocaleString()}`, icon: DollarSign, description: `${formatMonthLabel(selectedMonth)}`, editable: false },
    { key: "leads" as StatKey, title: "Total Leads Delivered", value: displayLeads, icon: Users, description: `${formatMonthLabel(selectedMonth)}`, editable: false },
    { key: "avgCost" as StatKey, title: "Avg. Lead Cost", value: `$${displayAvgLeadCost.toFixed(2)}`, icon: ArrowUpRight, description: displayLeads > 0 ? `Per billable lead` : "No leads this month", editable: false },
    { key: "activeClients" as StatKey, title: "Active Clients", value: displayActiveClients, icon: Activity, description: "With leads this month", editable: false },
    { key: "adSpend" as StatKey, title: "Total Ad Spend", value: `$${Math.round(displayAdSpend).toLocaleString()}`, icon: TrendingUp, description: "Across all clients", editable: false },
    { key: "vaPayroll" as StatKey, title: "VA Payroll", value: `$${Math.round(displayVaPayroll).toLocaleString()}`, icon: DollarSign, description: demoMode ? "Demo value" : "Click to edit", editable: !demoMode },
    { key: "softwareStack" as StatKey, title: "Software Stack", value: `$${Math.round(displaySoftwareStack).toLocaleString()}`, icon: DollarSign, description: demoMode ? "Demo value" : "Click to edit", editable: !demoMode },
    { key: "profit" as StatKey, title: "Total Profit", value: `$${Math.round(displayProfit).toLocaleString()}`, icon: DollarSign, description: "Revenue − Ad Spend − VA − Software", editable: false },
  ];

  const visibleCards = statConfigs.filter(stat => visibleStats[stat.key]);

  const overviewChartData = useMemo(() => {
    const [year, mon] = selectedMonth.split("-").map(Number);
    const monthStart = new Date(year, mon - 1, 1);
    const monthEnd = new Date(year, mon, 0);
    const today = new Date();
    const endDate = monthEnd > today ? today : monthEnd;
    if (monthStart > today) return [];

    const days = eachDayOfInterval({ start: monthStart, end: endDate });
    return days.map(day => {
      const dayStart = startOfDay(day);
      const dayEnd = new Date(dayStart);
      dayEnd.setDate(dayEnd.getDate() + 1);
      const count = leads.filter(lead => {
        if (lead.status === "Credited") return false;
        const d = new Date(lead.date);
        return d >= dayStart && d < dayEnd;
      }).length;
      return {
        date: format(day, "MMM d"),
        leads: count,
      };
    });
  }, [leads, selectedMonth]);

  const displayChartData = demoMode ? getDemoChartData(selectedMonth) : overviewChartData;
  const displayTableClients: typeof sortedClients = demoMode
    ? (getDemoClients() as unknown as typeof sortedClients)
    : sortedClients;

  return (
    <DashboardLayout>
      <div className="flex flex-col gap-6">
        <div className="flex justify-between items-end">
          <div>
            <h2 className="text-3xl font-bold tracking-tight">Overview</h2>
            <p className="text-muted-foreground mt-1">System performance and client metrics.</p>
          </div>
          <div className="flex flex-col items-end gap-2">
            <div className="flex items-center gap-2 bg-card border border-border rounded-lg px-3 py-1.5">
              <Calendar className="w-4 h-4 text-muted-foreground" />
              <Button
                variant="ghost"
                size="icon"
                className="h-7 w-7"
                onClick={() => setSelectedMonth(prevMonth(selectedMonth))}
                data-testid="button-prev-month"
              >
                <ChevronLeft className="w-4 h-4" />
              </Button>
              <span className="text-sm font-medium min-w-[140px] text-center" data-testid="text-selected-month">
                {formatMonthLabel(selectedMonth)}
              </span>
              <Button
                variant="ghost"
                size="icon"
                className="h-7 w-7"
                onClick={() => setSelectedMonth(nextMonth(selectedMonth))}
                disabled={selectedMonth >= getCurrentMonth()}
                data-testid="button-next-month"
              >
                <ChevronRight className="w-4 h-4" />
              </Button>
            </div>
          </div>
        </div>

        {demoMode && (
          <div className="flex items-center gap-3 px-4 py-2.5 rounded-lg border border-yellow-500/40 bg-yellow-500/10 text-yellow-400 text-sm font-medium" data-testid="banner-demo-mode">
            <span className="inline-block w-2 h-2 rounded-full bg-yellow-400 animate-pulse" />
            Demo Mode — Data is simulated and does not reflect live activity
          </div>
        )}

        <div className="flex items-center justify-between">
          <div></div>
          <div className="flex items-center gap-2">
            <Button
              variant={demoMode ? "default" : "outline"}
              size="sm"
              className={`gap-2 ${demoMode ? "bg-yellow-500 text-black hover:bg-yellow-400" : ""}`}
              onClick={() => setDemoMode(prev => !prev)}
              data-testid="button-toggle-demo-mode"
            >
              {demoMode ? "Exit Demo" : "Demo Mode"}
            </Button>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="outline" size="sm" className="gap-2" data-testid="button-customize-stats">
                <Settings className="w-4 h-4" />
                Customize
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-56">
              <div className="p-2 space-y-2">
                {statConfigs.map(stat => (
                  <button
                    key={stat.key}
                    onClick={() => toggleStat(stat.key)}
                    className={`w-full text-left px-2 py-2 rounded text-sm transition-colors ${
                      visibleStats[stat.key]
                        ? "bg-primary/10 text-primary"
                        : "text-muted-foreground hover:bg-muted"
                    }`}
                    data-testid={`button-toggle-${stat.key}`}
                  >
                    <span className="inline-block w-4 h-4 mr-2 rounded border border-current flex items-center justify-center text-xs">
                      {visibleStats[stat.key] && "✓"}
                    </span>
                    {stat.title}
                  </button>
                ))}
              </div>
            </DropdownMenuContent>
          </DropdownMenu>
          </div>
        </div>

        <Card className="bg-card border-border">
          <CardHeader className="pb-2">
            <CardTitle className="text-lg font-semibold">Leads Delivered Over Time</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="h-[200px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={displayChartData} margin={{ top: 10, right: 10, left: 0, bottom: 0 }}>
                  <defs>
                    <linearGradient id="adminLeadGradient" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#3b82f6" stopOpacity={0.3}/>
                      <stop offset="95%" stopColor="#3b82f6" stopOpacity={0}/>
                    </linearGradient>
                  </defs>
                  <XAxis
                    dataKey="date"
                    axisLine={false}
                    tickLine={false}
                    tick={{ fill: '#6b7280', fontSize: 10 }}
                    interval={Math.max(0, Math.floor(displayChartData.length / 10))}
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
                    fill="url(#adminLeadGradient)"
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>

        <div className={`grid gap-4 ${visibleCards.length <= 2 ? "md:grid-cols-2" : visibleCards.length <= 3 ? "md:grid-cols-3" : "md:grid-cols-2 lg:grid-cols-3"}`}>
          {visibleCards.map((stat) => (
            stat.editable ? (
              <div
                key={stat.key}
                className="cursor-pointer group"
                onClick={() => {
                  const financialKey = stat.key as "vaPayroll" | "softwareStack";
                  const currentVal = financialKey === "vaPayroll" ? vaPayrollValue : softwareStackValue;
                  setEditFinancialKey(financialKey);
                  setEditFinancialValue(String(Math.round(currentVal)));
                  setEditFinancialOpen(true);
                }}
                data-testid={`card-${stat.key}`}
              >
                <StatCard
                  title={stat.title}
                  value={stat.value}
                  icon={stat.icon}
                  description={stat.description}
                />
              </div>
            ) : (
              <StatCard 
                key={stat.key}
                title={stat.title} 
                value={stat.value} 
                icon={stat.icon}
                description={stat.description}
              />
            )
          ))}
        </div>

        {/* Edit Financial Dialog */}
        <Dialog open={editFinancialOpen} onOpenChange={setEditFinancialOpen}>
          <DialogContent className="max-w-sm">
            <DialogHeader>
              <DialogTitle>
                {editFinancialKey === "vaPayroll" ? "VA Payroll" : "Software Stack"} — {formatMonthLabel(selectedMonth)}
              </DialogTitle>
            </DialogHeader>
            <div className="space-y-4 pt-2">
              <div className="space-y-1">
                <label className="text-sm text-muted-foreground">Amount ($)</label>
                <Input
                  type="number"
                  min="0"
                  placeholder="0"
                  value={editFinancialValue}
                  onChange={(e) => setEditFinancialValue(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      const amount = parseFloat(editFinancialValue);
                      if (!isNaN(amount) && amount >= 0 && editFinancialKey) {
                        monthlyFinancialsMutation.mutate({
                          month: selectedMonth,
                          data: { [editFinancialKey]: amount },
                        });
                      }
                    }
                  }}
                  autoFocus
                  data-testid="input-financial-amount"
                />
              </div>
              <div className="flex justify-end gap-2">
                <Button variant="outline" onClick={() => setEditFinancialOpen(false)} data-testid="button-cancel-financial">
                  Cancel
                </Button>
                <Button
                  onClick={() => {
                    const amount = parseFloat(editFinancialValue);
                    if (!isNaN(amount) && amount >= 0 && editFinancialKey) {
                      monthlyFinancialsMutation.mutate({
                        month: selectedMonth,
                        data: { [editFinancialKey]: amount },
                      });
                    }
                  }}
                  disabled={monthlyFinancialsMutation.isPending}
                  data-testid="button-save-financial"
                >
                  {monthlyFinancialsMutation.isPending ? "Saving..." : "Save"}
                </Button>
              </div>
            </div>
          </DialogContent>
        </Dialog>

        <div className="bg-card border border-border rounded-lg shadow-sm">
          <div className="p-6 border-b border-border flex justify-between items-center">
            <h3 className="text-lg font-semibold">Client Roster</h3>
            <div className="relative w-64">
              <Search className="absolute left-2 top-2.5 h-4 w-4 text-muted-foreground" />
              <Input 
                placeholder="Search clients..." 
                className="pl-8 bg-background/50" 
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                data-testid="input-search-clients"
              />
            </div>
          </div>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Client</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="text-center">Manage Leads</TableHead>
                <TableHead className="text-right">Leads</TableHead>
                <TableHead className="text-right">Spent</TableHead>
                <TableHead className="text-right">Ad Spend</TableHead>
                <TableHead className="text-right">
                  <button
                    onClick={() => {
                      if (sortByCreativeCadence === null) setSortByCreativeCadence("asc");
                      else if (sortByCreativeCadence === "asc") setSortByCreativeCadence("desc");
                      else setSortByCreativeCadence(null);
                    }}
                    className="inline-flex items-center gap-1 hover:text-foreground transition-colors cursor-pointer"
                    data-testid="button-sort-creative-cadence"
                  >
                    Creative Cadence
                    {sortByCreativeCadence === "asc" ? " ↑" : sortByCreativeCadence === "desc" ? " ↓" : ""}
                  </button>
                </TableHead>
                <TableHead className="text-right">Budget</TableHead>
                <TableHead className="text-center">Show Budget</TableHead>
                <TableHead className="text-right">Action</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {displayTableClients.map((client) => (
                <TableRow key={client.id} data-testid={`row-client-${client.id}`}>
                  <TableCell>
                    <div className="font-medium" data-testid={`text-client-company-${client.id}`}>{client.company}</div>
                    <div className="text-xs text-muted-foreground" data-testid={`text-client-name-${client.id}`}>{client.name}</div>
                  </TableCell>
                  <TableCell>
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Badge variant="outline" className={`${getStatusColor(client.status)} cursor-pointer`} data-testid={`badge-status-${client.id}`}>
                          {getStatusLabel(client.status)}
                        </Badge>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="start">
                        <DropdownMenuItem onClick={() => handleStatusChange(client.id, "active")} data-testid={`menu-status-active-${client.id}`}>
                          <span className="text-green-500">● Active</span>
                        </DropdownMenuItem>
                        <DropdownMenuItem onClick={() => handleStatusChange(client.id, "paused")} data-testid={`menu-status-paused-${client.id}`}>
                          <span className="text-yellow-500">● Paused</span>
                        </DropdownMenuItem>
                        <DropdownMenuItem onClick={() => handleStatusChange(client.id, "inactive")} data-testid={`menu-status-inactive-${client.id}`}>
                          <span className="text-red-500">● Inactive</span>
                        </DropdownMenuItem>
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </TableCell>
                  <TableCell className="text-center">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => openManageLeads(client)}
                      className="gap-1"
                      data-testid={`button-manage-leads-${client.id}`}
                    >
                      <ClipboardList className="w-3 h-3" />
                      Manage Leads
                    </Button>
                  </TableCell>
                  <TableCell className="text-right font-mono" data-testid={`text-leads-${client.id}`}>{client.totalLeads}</TableCell>
                  <TableCell className="text-right font-mono" data-testid={`text-volume-${client.id}`}>${client.totalVolume.toLocaleString()}</TableCell>
                  <TableCell className="text-right">
                    <div className="flex items-center justify-end gap-2">
                      <span className="text-sm">$</span>
                      <Input 
                        type="number" 
                        value={getClientMonthlyAdSpend(client.id)} 
                        onChange={(e) => monthlyAdSpendMutation.mutate({ clientId: client.id, month: selectedMonth, amount: parseFloat(e.target.value) || 0 })}
                        className="w-24 bg-background/50 text-right font-mono text-sm"
                        data-testid={`input-adspend-${client.id}`}
                      />
                    </div>
                  </TableCell>
                  <TableCell className="text-right">
                    <div className="flex items-center justify-end gap-1">
                      <button
                        onClick={() => setCreativeCadenceConfirmId(client.id)}
                        className={`text-sm transition-colors cursor-pointer ${
                          (() => {
                            if (!client.lastCreativeLaunchDate) return "text-muted-foreground hover:text-primary";
                            const daysOld = Math.max(0, differenceInDays(new Date(), new Date(client.lastCreativeLaunchDate + "T12:00:00")));
                            if (daysOld <= 7) return "text-green-400 hover:text-green-300";
                            if (daysOld <= 14) return "text-yellow-400 hover:text-yellow-300";
                            return "text-red-400 hover:text-red-300";
                          })()
                        }`}
                        data-testid={`button-cadence-${client.id}`}
                      >
                        {client.lastCreativeLaunchDate
                          ? format(new Date(client.lastCreativeLaunchDate + "T12:00:00"), "MMM d, yyyy")
                          : "—"}
                      </button>
                      <span className="relative inline-flex items-center justify-center w-5 h-5">
                        <Calendar className="w-3.5 h-3.5 text-muted-foreground pointer-events-none" />
                        <input
                          type="date"
                          className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
                          value={client.lastCreativeLaunchDate || ""}
                          onClick={(e) => e.stopPropagation()}
                          onChange={(e) => {
                            if (e.target.value) {
                              creativeCadenceMutation.mutate({ id: client.id, date: e.target.value });
                            }
                          }}
                          data-testid={`button-cadence-calendar-${client.id}`}
                        />
                      </span>
                    </div>
                  </TableCell>
                  <TableCell className="text-right">
                    {addingBudgetClientId === client.id ? (
                      <div className="flex items-center justify-end gap-1">
                        <span className="text-sm">+$</span>
                        <Input 
                          type="number" 
                          step="0.01"
                          value={budgetAmount} 
                          onChange={(e) => setBudgetAmount(e.target.value)}
                          className="w-20 bg-background/50 text-right font-mono text-sm h-7"
                          placeholder="0.00"
                          autoFocus
                          data-testid={`input-budget-${client.id}`}
                        />
                        <Button variant="ghost" size="sm" className="h-7 w-7 p-0" onClick={() => {
                          const dollars = parseFloat(budgetAmount);
                          if (!isNaN(dollars) && dollars !== 0) {
                            budgetMutation.mutate({ id: client.id, deltaCents: Math.round(dollars * 100) });
                          }
                        }} data-testid={`button-save-budget-${client.id}`}>
                          <Check className="w-3 h-3 text-green-500" />
                        </Button>
                        <Button variant="ghost" size="sm" className="h-7 w-7 p-0" onClick={() => { setAddingBudgetClientId(null); setBudgetAmount(""); }} data-testid={`button-cancel-budget-${client.id}`}>
                          <X className="w-3 h-3 text-muted-foreground" />
                        </Button>
                      </div>
                    ) : (
                      <button 
                        onClick={() => setAddingBudgetClientId(client.id)}
                        className={`font-mono transition-colors cursor-pointer ${(client.leadBudgetCents ?? 0) < 0 ? 'text-red-400' : 'text-green-400 hover:text-green-300'}`}
                        data-testid={`button-budget-${client.id}`}
                      >
                        {(client.leadBudgetCents ?? 0) < 0 ? '-' : ''}${Math.abs((client.leadBudgetCents ?? 0) / 100).toFixed(2)}
                      </button>
                    )}
                  </TableCell>
                  <TableCell className="text-center">
                    <button
                      onClick={() => showBudgetMutation.mutate({ id: client.id, showLeadBudget: !(client.showLeadBudget ?? true) })}
                      className={`text-xs px-2 py-1 rounded border transition-colors ${
                        (client.showLeadBudget ?? true)
                          ? 'bg-green-500/10 text-green-500 border-green-500/20'
                          : 'bg-muted text-muted-foreground border-border'
                      }`}
                      data-testid={`toggle-show-budget-${client.id}`}
                    >
                      {(client.showLeadBudget ?? true) ? 'ON' : 'OFF'}
                    </button>
                  </TableCell>
                  <TableCell className="text-right">
                    <a 
                      href={`/c/${client.token}`} 
                      target="_blank" 
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-xs text-primary hover:text-primary/80 transition-colors" 
                      data-testid={`link-dashboard-${client.id}`}
                    >
                      View Dashboard <ExternalLink className="w-3 h-3" />
                    </a>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      </div>

      <AlertDialog open={resetDialogOpen} onOpenChange={setResetDialogOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Reset Balance</AlertDialogTitle>
            <AlertDialogDescription>
              Would you really like to reset the balance for this client to $0.00?
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel data-testid="button-cancel-reset">Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={handleResetBalance} className="bg-destructive hover:bg-destructive/90" data-testid="button-confirm-reset">
              Reset Balance
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Creative Cadence Confirmation Modal */}
      <AlertDialog open={!!creativeCadenceConfirmId} onOpenChange={(open) => !open && setCreativeCadenceConfirmId(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Update Creative Cadence</AlertDialogTitle>
            <AlertDialogDescription>
              Did you just launch new creatives for this client?
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel data-testid="button-cadence-no">No</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => {
                if (creativeCadenceConfirmId) {
                  const today = format(new Date(), "yyyy-MM-dd");
                  creativeCadenceMutation.mutate({ id: creativeCadenceConfirmId, date: today });
                }
              }}
              className="bg-primary hover:bg-primary/90"
              data-testid="button-cadence-yes"
            >
              Yes
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Manage Leads Modal */}
      <Dialog open={manageLeadsOpen} onOpenChange={(open) => !open && closeManageLeads()}>
        <DialogContent className="max-w-4xl max-h-[85vh] overflow-hidden flex flex-col">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <ClipboardList className="w-5 h-5" />
              Manage Leads - {selectedClient?.company}
            </DialogTitle>
          </DialogHeader>
          
          <div className="flex-1 overflow-hidden flex flex-col">
            <div className="mb-4">
              <div className="relative w-64">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <Input
                  placeholder="Search leads..."
                  value={leadSearchQuery}
                  onChange={(e) => setLeadSearchQuery(e.target.value)}
                  className="pl-9"
                  data-testid="input-search-manage-leads"
                />
              </div>
            </div>

            <div className="flex-1 overflow-auto border rounded-lg">
              {leadsLoading ? (
                <div className="flex items-center justify-center h-40">
                  <div className="text-muted-foreground">Loading leads...</div>
                </div>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead className="w-24">Date</TableHead>
                      <TableHead className="w-24">Source</TableHead>
                      <TableHead>Name</TableHead>
                      <TableHead>Phone</TableHead>
                      <TableHead className="w-20">ZIP</TableHead>
                      <TableHead>Service</TableHead>
                      <TableHead className="w-32">Status</TableHead>
                      <TableHead className="w-24 text-center">Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {filteredClientLeads.map((lead: Lead) => (
                      <TableRow key={lead.id} data-testid={`row-manage-lead-${lead.id}`}>
                        <TableCell className="font-mono text-xs text-muted-foreground">
                          {format(new Date(lead.date), "MMM d, HH:mm")}
                        </TableCell>
                        <TableCell>
                          <div className="flex items-center gap-1">
                            <span>{getSourceIcon(lead.source)}</span>
                            {lead.isMarketRate && lead.marketRateStatus === "pending" ? (
                              settingPriceLeadId === lead.id ? (
                                <div className="flex items-center gap-1">
                                  <Input
                                    type="number"
                                    step="0.01"
                                    min="0"
                                    value={pendingPrice}
                                    onChange={(e) => setPendingPrice(e.target.value)}
                                    className="h-6 w-16 text-xs"
                                    placeholder="0.00"
                                    data-testid="input-market-price"
                                  />
                                  <Button variant="ghost" size="sm" className="h-6 w-6 p-0" onClick={saveMarketRatePrice} data-testid="button-save-price">
                                    <Check className="w-3 h-3 text-green-500" />
                                  </Button>
                                  <Button variant="ghost" size="sm" className="h-6 w-6 p-0" onClick={cancelSettingPrice} data-testid="button-cancel-price">
                                    <X className="w-3 h-3 text-muted-foreground" />
                                  </Button>
                                </div>
                              ) : (
                                <Badge 
                                  variant="outline" 
                                  className="bg-purple-500/10 text-purple-400 border-purple-500/20 text-xs cursor-pointer hover:bg-purple-500/20"
                                  onClick={() => startSettingPrice(lead)}
                                  data-testid="badge-pending-price"
                                >
                                  Pending
                                </Badge>
                              )
                            ) : (
                              <span className="text-xs">${lead.finalLeadPrice || lead.price || "0"}</span>
                            )}
                          </div>
                        </TableCell>
                        {editingLeadId === lead.id ? (
                          <>
                            <TableCell>
                              <Input
                                value={editForm.name}
                                onChange={(e) => setEditForm(prev => ({ ...prev, name: e.target.value }))}
                                className="h-8 text-sm"
                                data-testid="input-edit-name"
                              />
                            </TableCell>
                            <TableCell>
                              <Input
                                value={editForm.phone}
                                onChange={(e) => setEditForm(prev => ({ ...prev, phone: e.target.value }))}
                                className="h-8 text-sm"
                                data-testid="input-edit-phone"
                              />
                            </TableCell>
                            <TableCell>
                              <Input
                                value={editForm.zip}
                                onChange={(e) => setEditForm(prev => ({ ...prev, zip: e.target.value }))}
                                className="h-8 text-sm w-20"
                                data-testid="input-edit-zip"
                              />
                            </TableCell>
                            <TableCell>
                              <Input
                                value={editForm.service}
                                onChange={(e) => setEditForm(prev => ({ ...prev, service: e.target.value }))}
                                className="h-8 text-sm"
                                data-testid="input-edit-service"
                              />
                            </TableCell>
                            <TableCell>
                              <Badge variant="outline" className={getLeadStatusColor(lead.status)}>
                                {lead.status || "Delivered"}
                              </Badge>
                            </TableCell>
                            <TableCell>
                              <div className="flex items-center justify-center gap-1">
                                <Button
                                  variant="ghost"
                                  size="sm"
                                  onClick={saveEditLead}
                                  disabled={updateLeadMutation.isPending}
                                  data-testid="button-save-edit"
                                >
                                  <Check className="w-4 h-4 text-green-500" />
                                </Button>
                                <Button
                                  variant="ghost"
                                  size="sm"
                                  onClick={cancelEditLead}
                                  data-testid="button-cancel-edit"
                                >
                                  <X className="w-4 h-4 text-muted-foreground" />
                                </Button>
                              </div>
                            </TableCell>
                          </>
                        ) : (
                          <>
                            <TableCell className="font-medium">{lead.name || "-"}</TableCell>
                            <TableCell>{lead.phone || "-"}</TableCell>
                            <TableCell className="font-mono text-xs">{lead.zip || "-"}</TableCell>
                            <TableCell>{lead.service || "-"}</TableCell>
                            <TableCell>
                              {updatingStatusId === lead.id ? (
                                <Loader2 className="w-4 h-4 animate-spin text-muted-foreground" />
                              ) : (
                                <Select
                                  value={lead.status || "Delivered"}
                                  onValueChange={(value) => handleLeadStatusChange(lead.id, value)}
                                >
                                  <SelectTrigger className={`h-8 w-28 text-xs ${getLeadStatusColor(lead.status)}`} data-testid={`select-status-${lead.id}`}>
                                    <SelectValue />
                                  </SelectTrigger>
                                  <SelectContent>
                                    <SelectItem value="Delivered">Delivered</SelectItem>
                                    <SelectItem value="Credited">Credited</SelectItem>
                                    <SelectItem value="Paid">Paid</SelectItem>
                                  </SelectContent>
                                </Select>
                              )}
                            </TableCell>
                            <TableCell>
                              <div className="flex items-center justify-center gap-1">
                                <Button
                                  variant="ghost"
                                  size="sm"
                                  onClick={() => startEditLead(lead)}
                                  data-testid={`button-edit-lead-${lead.id}`}
                                >
                                  <Pencil className="w-4 h-4" />
                                </Button>
                                <Button
                                  variant="ghost"
                                  size="sm"
                                  onClick={() => confirmDeleteLead(lead)}
                                  data-testid={`button-delete-lead-${lead.id}`}
                                >
                                  <Trash2 className="w-4 h-4 text-destructive" />
                                </Button>
                              </div>
                            </TableCell>
                          </>
                        )}
                      </TableRow>
                    ))}
                    {filteredClientLeads.length === 0 && (
                      <TableRow>
                        <TableCell colSpan={8} className="text-center py-8 text-muted-foreground">
                          {leadSearchQuery ? "No leads found matching your search." : "No leads found for this client."}
                        </TableCell>
                      </TableRow>
                    )}
                  </TableBody>
                </Table>
              )}
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Delete Lead Confirmation */}
      <AlertDialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete Lead</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to delete this lead? This action cannot be undone.
              {leadToDelete && (
                <div className="mt-2 p-2 bg-muted rounded text-sm">
                  <div><strong>Name:</strong> {leadToDelete.name || "-"}</div>
                  <div><strong>Phone:</strong> {leadToDelete.phone || "-"}</div>
                </div>
              )}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel data-testid="button-cancel-delete">Cancel</AlertDialogCancel>
            <AlertDialogAction 
              onClick={executeDeleteLead} 
              className="bg-red-600 hover:bg-red-700 text-white"
              disabled={deleteLeadMutation.isPending}
              data-testid="button-confirm-delete"
            >
              {deleteLeadMutation.isPending ? "Deleting..." : "Delete Lead"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </DashboardLayout>
  );
}
