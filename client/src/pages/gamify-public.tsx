import { useState, useMemo } from "react";
import { useRoute } from "wouter";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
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
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Trophy, Settings, Plus, Trash2, DollarSign, Loader2, TrendingUp, PieChart as PieChartIcon, Users, Pencil, Calendar } from "lucide-react";
import { format } from "date-fns";
import { AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, PieChart, Pie, Cell, Legend } from "recharts";
import confetti from "canvas-confetti";

interface LeaderboardSummary {
  leaderboard: { id: string; name: string; slug: string };
  available_months: string[];
  selected_month_key: string;
  totals: { company_total_cents: number };
  top3: { salesperson_id: string; name: string; total_cents: number }[];
  ranked: { salesperson_id: string; name: string; total_cents: number }[];
  salespeople: { id: string; display_name: string; is_active: boolean }[];
  sales: { id: string; prospect_name: string; deal_value_cents: number; salesperson_id: string; salesperson_name: string; created_at: string }[];
  daily_totals: { date: string; total_cents: number }[];
  pie_chart_data: { name: string; value: number; percentage: number }[];
}

const CHART_COLORS = ["#8b5cf6", "#06b6d4", "#22c55e", "#f59e0b", "#ef4444", "#ec4899", "#6366f1", "#14b8a6"];

function formatCurrency(cents: number): string {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: 2,
  }).format(cents / 100);
}

function formatShortCurrency(cents: number): string {
  const dollars = cents / 100;
  if (dollars >= 1000000) return `$${(dollars / 1000000).toFixed(1)}M`;
  if (dollars >= 1000) return `$${(dollars / 1000).toFixed(1)}K`;
  return formatCurrency(cents);
}

function triggerConfetti() {
  const duration = 3000;
  const end = Date.now() + duration;
  const colors = ["#8b5cf6", "#06b6d4", "#22c55e", "#f59e0b"];
  (function frame() {
    confetti({ particleCount: 4, angle: 60, spread: 55, origin: { x: 0 }, colors });
    confetti({ particleCount: 4, angle: 120, spread: 55, origin: { x: 1 }, colors });
    if (Date.now() < end) requestAnimationFrame(frame);
  })();
}

export default function GamifyPublic() {
  const [, params] = useRoute("/g/:slug");
  const slug = params?.slug || "";
  const queryClient = useQueryClient();

  const [selectedMonth, setSelectedMonth] = useState<string | null>(null);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [prospectName, setProspectName] = useState("");
  const [dealValue, setDealValue] = useState("");
  const [selectedSalesperson, setSelectedSalesperson] = useState("");
  const [newSalespersonName, setNewSalespersonName] = useState("");
  const [successModal, setSuccessModal] = useState<{ prospect: string; salesperson: string; value: string } | null>(null);

  const [editModalOpen, setEditModalOpen] = useState(false);
  const [editingSale, setEditingSale] = useState<{ id: string; prospect_name: string; deal_value_cents: number; salesperson_id: string } | null>(null);
  const [editProspectName, setEditProspectName] = useState("");
  const [editDealValue, setEditDealValue] = useState("");
  const [editSalesperson, setEditSalesperson] = useState("");

  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [deletingSaleId, setDeletingSaleId] = useState<string | null>(null);

  const monthKey = selectedMonth || new Date().toISOString().slice(0, 7);

  const { data, isLoading, error } = useQuery({
    queryKey: ["gamify-public", slug, monthKey],
    queryFn: async () => {
      const res = await fetch(`/api/gamify/public/by-slug/${slug}/summary?month_key=${monthKey}`);
      if (!res.ok) {
        if (res.status === 404) throw new Error("not_found");
        throw new Error("Failed to fetch leaderboard");
      }
      return res.json() as Promise<LeaderboardSummary>;
    },
    enabled: !!slug,
    refetchInterval: 30000,
  });

  const invalidateData = () => {
    queryClient.invalidateQueries({ queryKey: ["gamify-public", slug] });
  };

  const createSaleMutation = useMutation({
    mutationFn: async (saleData: { prospect_name: string; deal_value_dollars: number; salesperson_id: string }) => {
      const res = await fetch(`/api/gamify/public/by-slug/${slug}/sales`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(saleData),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.error || "Failed to submit sale");
      }
      return res.json();
    },
    onSuccess: (_data, variables) => {
      invalidateData();
      const spName = data?.salespeople.find(sp => sp.id === variables.salesperson_id)?.display_name || "";
      setSuccessModal({
        prospect: variables.prospect_name,
        salesperson: spName,
        value: formatCurrency(variables.deal_value_dollars * 100),
      });
      triggerConfetti();
      setProspectName("");
      setDealValue("");
      setSelectedSalesperson("");
    },
  });

  const updateSaleMutation = useMutation({
    mutationFn: async ({ id, ...saleData }: { id: string; prospect_name: string; deal_value_dollars: number; salesperson_id: string }) => {
      const res = await fetch(`/api/gamify/public/sales/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(saleData),
      });
      if (!res.ok) throw new Error("Failed to update sale");
      return res.json();
    },
    onSuccess: () => {
      invalidateData();
      setEditModalOpen(false);
      setEditingSale(null);
    },
  });

  const deleteSaleMutation = useMutation({
    mutationFn: async (id: string) => {
      const res = await fetch(`/api/gamify/public/sales/${id}`, { method: "DELETE" });
      if (!res.ok) throw new Error("Failed to delete sale");
      return res.json();
    },
    onSuccess: () => {
      invalidateData();
      setDeleteDialogOpen(false);
      setDeletingSaleId(null);
      setEditModalOpen(false);
      setEditingSale(null);
    },
  });

  const createSalespersonMutation = useMutation({
    mutationFn: async (displayName: string) => {
      const res = await fetch(`/api/gamify/public/by-slug/${slug}/salespeople`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ display_name: displayName }),
      });
      if (!res.ok) throw new Error("Failed to add salesperson");
      return res.json();
    },
    onSuccess: () => {
      invalidateData();
      setNewSalespersonName("");
    },
  });

  const deleteSalespersonMutation = useMutation({
    mutationFn: async (id: string) => {
      const res = await fetch(`/api/gamify/public/salespeople/${id}`, { method: "DELETE" });
      if (!res.ok) throw new Error("Failed to delete salesperson");
      return res.json();
    },
    onSuccess: () => invalidateData(),
  });

  const handleSubmitSale = () => {
    const value = parseFloat(dealValue);
    if (!prospectName.trim() || isNaN(value) || value <= 0 || !selectedSalesperson) return;
    createSaleMutation.mutate({
      prospect_name: prospectName.trim(),
      deal_value_dollars: value,
      salesperson_id: selectedSalesperson,
    });
  };

  const handleAddSalesperson = () => {
    if (newSalespersonName.trim()) {
      createSalespersonMutation.mutate(newSalespersonName.trim());
    }
  };

  const openEditModal = (sale: typeof editingSale) => {
    if (!sale) return;
    setEditingSale(sale);
    setEditProspectName(sale.prospect_name);
    setEditDealValue(String(sale.deal_value_cents / 100));
    setEditSalesperson(sale.salesperson_id);
    setEditModalOpen(true);
  };

  const handleSaveEdit = () => {
    if (!editingSale) return;
    const value = parseFloat(editDealValue);
    if (!editProspectName.trim() || isNaN(value) || value <= 0 || !editSalesperson) return;
    updateSaleMutation.mutate({
      id: editingSale.id,
      prospect_name: editProspectName.trim(),
      deal_value_dollars: value,
      salesperson_id: editSalesperson,
    });
  };

  const handleDeleteClick = (saleId: string) => {
    setDeletingSaleId(saleId);
    setDeleteDialogOpen(true);
  };

  const confirmDelete = () => {
    if (deletingSaleId) {
      deleteSaleMutation.mutate(deletingSaleId);
    }
  };

  const chartData = useMemo(() => {
    if (!data?.daily_totals) return [];
    return data.daily_totals.map(d => {
      const [year, month, day] = d.date.split("-").map(Number);
      const localDate = new Date(year, month - 1, day);
      return {
        date: format(localDate, "MMM d"),
        day: format(localDate, "d"),
        value: d.total_cents / 100,
      };
    });
  }, [data?.daily_totals]);

  if (isLoading) {
    return (
      <div className="min-h-screen bg-neutral-950 flex items-center justify-center">
        <Loader2 className="w-10 h-10 animate-spin text-violet-500" />
      </div>
    );
  }

  if (error?.message === "not_found" || !data) {
    return (
      <div className="min-h-screen bg-neutral-950 flex items-center justify-center text-white">
        <div className="text-center">
          <Trophy className="w-20 h-20 text-violet-500/40 mx-auto mb-6" />
          <h1 className="text-3xl font-bold">Leaderboard not found</h1>
          <p className="text-neutral-400 mt-3">This leaderboard may have been deleted or doesn't exist.</p>
        </div>
      </div>
    );
  }

  const monthLabel = (key: string) => {
    const [year, month] = key.split("-");
    const date = new Date(parseInt(year), parseInt(month) - 1, 1);
    return format(date, "MMMM yyyy");
  };

  return (
    <div className="min-h-screen bg-neutral-950 text-white">
      <header className="sticky top-0 z-50 backdrop-blur-xl bg-neutral-950/80 border-b border-neutral-800/50">
        <div className="max-w-7xl mx-auto px-6 py-4 flex items-center justify-between">
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-violet-500 to-purple-600 flex items-center justify-center">
              <Trophy className="w-6 h-6 text-white" />
            </div>
            <div>
              <h1 className="text-xl font-bold tracking-tight">{data.leaderboard.name}</h1>
              <p className="text-sm text-neutral-400">Sales Leaderboard</p>
            </div>
          </div>
          <div className="flex items-center gap-4">
            <Select value={selectedMonth || data.selected_month_key} onValueChange={setSelectedMonth}>
              <SelectTrigger className="w-48 bg-neutral-900/50 border-neutral-700/50 hover:bg-neutral-800/50 transition-colors" data-testid="select-month">
                <Calendar className="w-4 h-4 mr-2 text-neutral-400" />
                <SelectValue>{monthLabel(selectedMonth || data.selected_month_key)}</SelectValue>
              </SelectTrigger>
              <SelectContent className="bg-neutral-900 border-neutral-700">
                {data.available_months.map((m) => (
                  <SelectItem key={m} value={m}>{monthLabel(m)}</SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Button
              variant="ghost"
              size="icon"
              onClick={() => setSettingsOpen(true)}
              className="text-neutral-400 hover:text-white hover:bg-neutral-800/50"
              data-testid="button-settings"
            >
              <Settings className="w-5 h-5" />
            </Button>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-6 py-8 space-y-8">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          {[0, 1, 2].map((idx) => {
            const entry = data.top3[idx];
            const medals = ["🥇", "🥈", "🥉"];
            const gradients = [
              "from-amber-500/20 via-yellow-500/10 to-transparent border-amber-500/30",
              "from-slate-400/20 via-gray-500/10 to-transparent border-slate-400/30",
              "from-orange-600/20 via-amber-600/10 to-transparent border-orange-600/30",
            ];
            const glows = ["shadow-amber-500/10", "shadow-slate-400/10", "shadow-orange-500/10"];
            return (
              <Card key={idx} className={`bg-gradient-to-br ${gradients[idx]} border backdrop-blur-sm shadow-lg ${glows[idx]}`}>
                <CardContent className="pt-6 pb-5 text-center">
                  <div className="text-5xl mb-3">{medals[idx]}</div>
                  <div className="text-lg font-semibold text-white/90 truncate px-2">{entry?.name || "—"}</div>
                  <div className="text-2xl font-mono font-bold text-emerald-400 mt-2">
                    {entry ? formatCurrency(entry.total_cents) : "$0.00"}
                  </div>
                </CardContent>
              </Card>
            );
          })}

          <Card className="bg-gradient-to-br from-emerald-500/10 to-transparent border border-emerald-500/20 backdrop-blur-sm">
            <CardContent className="pt-6 pb-5 text-center">
              <div className="w-12 h-12 rounded-full bg-emerald-500/20 flex items-center justify-center mx-auto mb-3">
                <DollarSign className="w-6 h-6 text-emerald-400" />
              </div>
              <div className="text-sm font-medium text-neutral-400 uppercase tracking-wide">Company Total</div>
              <div className="text-3xl font-mono font-bold text-emerald-400 mt-1">
                {formatCurrency(data.totals.company_total_cents)}
              </div>
            </CardContent>
          </Card>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <Card className="lg:col-span-2 bg-neutral-900/50 border-neutral-800/50 backdrop-blur-sm">
            <CardHeader className="pb-2">
              <CardTitle className="flex items-center gap-2 text-lg font-semibold">
                <TrendingUp className="w-5 h-5 text-violet-400" />
                Sales Volume Over Time
              </CardTitle>
            </CardHeader>
            <CardContent>
              {chartData.every(d => d.value === 0) ? (
                <div className="h-64 flex items-center justify-center text-neutral-500">
                  No sales data this month
                </div>
              ) : (
                <ResponsiveContainer width="100%" height={260}>
                  <AreaChart data={chartData} margin={{ top: 10, right: 10, left: 0, bottom: 0 }}>
                    <defs>
                      <linearGradient id="colorVolume" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#8b5cf6" stopOpacity={0.4} />
                        <stop offset="95%" stopColor="#8b5cf6" stopOpacity={0} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke="#333" />
                    <XAxis dataKey="day" tick={{ fill: "#888", fontSize: 12 }} tickLine={false} axisLine={{ stroke: "#444" }} />
                    <YAxis tick={{ fill: "#888", fontSize: 12 }} tickLine={false} axisLine={{ stroke: "#444" }} tickFormatter={(v) => `$${v >= 1000 ? `${v/1000}k` : v}`} />
                    <Tooltip
                      contentStyle={{ backgroundColor: "#1a1a1a", border: "1px solid #333", borderRadius: "8px" }}
                      labelStyle={{ color: "#888" }}
                      formatter={(value: number) => [formatCurrency(value * 100), "Volume"]}
                      labelFormatter={(label, payload) => payload[0]?.payload?.date || label}
                    />
                    <Area type="monotone" dataKey="value" stroke="#8b5cf6" strokeWidth={2} fillOpacity={1} fill="url(#colorVolume)" />
                  </AreaChart>
                </ResponsiveContainer>
              )}
            </CardContent>
          </Card>

          <Card className="bg-neutral-900/50 border-neutral-800/50 backdrop-blur-sm">
            <CardHeader className="pb-2">
              <CardTitle className="flex items-center gap-2 text-lg font-semibold">
                <PieChartIcon className="w-5 h-5 text-cyan-400" />
                Sales Share
              </CardTitle>
            </CardHeader>
            <CardContent>
              {data.pie_chart_data.length === 0 ? (
                <div className="h-64 flex items-center justify-center text-neutral-500">
                  No sales data this month
                </div>
              ) : (
                <ResponsiveContainer width="100%" height={260}>
                  <PieChart>
                    <Pie
                      data={data.pie_chart_data}
                      cx="50%"
                      cy="50%"
                      innerRadius={50}
                      outerRadius={80}
                      paddingAngle={2}
                      dataKey="value"
                      label={({ name, percentage }) => `${percentage}%`}
                      labelLine={false}
                    >
                      {data.pie_chart_data.map((_, idx) => (
                        <Cell key={idx} fill={CHART_COLORS[idx % CHART_COLORS.length]} />
                      ))}
                    </Pie>
                    <Tooltip
                      contentStyle={{ backgroundColor: "#1a1a1a", border: "1px solid #333", borderRadius: "8px" }}
                      formatter={(value: number) => formatCurrency(value)}
                    />
                    <Legend
                      layout="vertical"
                      align="right"
                      verticalAlign="middle"
                      iconType="circle"
                      iconSize={8}
                      formatter={(value, entry: any) => (
                        <span className="text-sm text-neutral-300">{value}</span>
                      )}
                    />
                  </PieChart>
                </ResponsiveContainer>
              )}
            </CardContent>
          </Card>
        </div>

        <Card className="bg-neutral-900/50 border-neutral-800/50 backdrop-blur-sm">
          <CardHeader className="pb-2">
            <CardTitle className="flex items-center gap-2 text-lg font-semibold">
              <Users className="w-5 h-5 text-blue-400" />
              Full Rankings
            </CardTitle>
          </CardHeader>
          <CardContent>
            <Table>
              <TableHeader>
                <TableRow className="border-neutral-800 hover:bg-transparent">
                  <TableHead className="w-16 text-neutral-400">#</TableHead>
                  <TableHead className="text-neutral-400">Name</TableHead>
                  <TableHead className="text-right text-neutral-400">Total Closed</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {data.ranked.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={3} className="text-center py-10 text-neutral-500">
                      No salespeople yet. Add some in settings!
                    </TableCell>
                  </TableRow>
                ) : (
                  data.ranked.map((entry, idx) => (
                    <TableRow key={entry.salesperson_id} className="border-neutral-800/50 hover:bg-neutral-800/30" data-testid={`row-ranked-${entry.salesperson_id}`}>
                      <TableCell className="font-mono text-neutral-500">{idx + 1}</TableCell>
                      <TableCell className="font-medium">{entry.name}</TableCell>
                      <TableCell className="text-right font-mono text-emerald-400 font-semibold">
                        {formatCurrency(entry.total_cents)}
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </CardContent>
        </Card>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <Card className="bg-neutral-900/50 border-neutral-800/50 backdrop-blur-sm">
            <CardHeader className="pb-3">
              <CardTitle className="text-lg font-semibold">Submit a Sale</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <Input
                placeholder="Prospect Name"
                value={prospectName}
                onChange={(e) => setProspectName(e.target.value)}
                className="bg-neutral-800/50 border-neutral-700/50 h-12 focus:border-violet-500 transition-colors"
                data-testid="input-prospect-name"
              />
              <Input
                type="number"
                step="0.01"
                min="0"
                max="1000000"
                placeholder="Deal Value ($)"
                value={dealValue}
                onChange={(e) => setDealValue(e.target.value)}
                className="bg-neutral-800/50 border-neutral-700/50 h-12 focus:border-violet-500 transition-colors"
                data-testid="input-deal-value"
              />
              <Select value={selectedSalesperson} onValueChange={setSelectedSalesperson}>
                <SelectTrigger className="bg-neutral-800/50 border-neutral-700/50 h-12" data-testid="select-salesperson">
                  <SelectValue placeholder="Select Salesperson" />
                </SelectTrigger>
                <SelectContent className="bg-neutral-900 border-neutral-700">
                  {data.salespeople.map((sp) => (
                    <SelectItem key={sp.id} value={sp.id}>{sp.display_name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <Button
                onClick={handleSubmitSale}
                disabled={!prospectName.trim() || !dealValue || !selectedSalesperson || createSaleMutation.isPending}
                className="w-full h-12 bg-gradient-to-r from-emerald-500 to-green-600 hover:from-emerald-600 hover:to-green-700 font-semibold text-base shadow-lg shadow-emerald-500/20"
                data-testid="button-submit-sale"
              >
                {createSaleMutation.isPending ? "Submitting..." : "Submit Sale"}
              </Button>
            </CardContent>
          </Card>

          <Card className="bg-neutral-900/50 border-neutral-800/50 backdrop-blur-sm">
            <CardHeader className="pb-3">
              <CardTitle className="text-lg font-semibold">Recent Closes</CardTitle>
            </CardHeader>
            <CardContent>
              {data.sales.length === 0 ? (
                <div className="text-center py-10 text-neutral-500">No closes this month</div>
              ) : (
                <div className="max-h-80 overflow-y-auto">
                  <Table>
                    <TableHeader>
                      <TableRow className="border-neutral-800 hover:bg-transparent">
                        <TableHead className="text-neutral-400">Prospect</TableHead>
                        <TableHead className="text-neutral-400">Rep</TableHead>
                        <TableHead className="text-right text-neutral-400">Value</TableHead>
                        <TableHead className="w-12"></TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {data.sales.slice(0, 10).map((sale) => (
                        <TableRow key={sale.id} className="border-neutral-800/50 hover:bg-neutral-800/30">
                          <TableCell className="font-medium truncate max-w-[120px]">{sale.prospect_name}</TableCell>
                          <TableCell className="text-neutral-400 truncate max-w-[100px]">{sale.salesperson_name}</TableCell>
                          <TableCell className="text-right font-mono text-emerald-400">{formatShortCurrency(sale.deal_value_cents)}</TableCell>
                          <TableCell>
                            <Button
                              variant="ghost"
                              size="icon"
                              className="h-8 w-8 text-neutral-400 hover:text-white"
                              onClick={() => openEditModal(sale)}
                              data-testid={`button-edit-sale-${sale.id}`}
                            >
                              <Pencil className="w-4 h-4" />
                            </Button>
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      </main>

      <Dialog open={successModal !== null} onOpenChange={() => setSuccessModal(null)}>
        <DialogContent className="bg-neutral-900 border-neutral-700 text-center max-w-md">
          <div className="py-4">
            <div className="text-6xl mb-4">🎉</div>
            <h2 className="text-2xl font-bold text-white mb-2">Congratulations!</h2>
            <p className="text-neutral-400 mb-6">You submitted a prospect!</p>
            {successModal && (
              <div className="bg-neutral-800/50 rounded-lg p-4 text-left space-y-2">
                <div className="flex justify-between">
                  <span className="text-neutral-400">Prospect:</span>
                  <span className="font-medium">{successModal.prospect}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-neutral-400">Salesperson:</span>
                  <span className="font-medium">{successModal.salesperson}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-neutral-400">Deal Value:</span>
                  <span className="font-mono font-semibold text-emerald-400">{successModal.value}</span>
                </div>
              </div>
            )}
          </div>
          <DialogFooter>
            <Button onClick={() => setSuccessModal(null)} className="w-full">Close</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={editModalOpen} onOpenChange={setEditModalOpen}>
        <DialogContent className="bg-neutral-900 border-neutral-700 max-w-md">
          <DialogHeader>
            <DialogTitle>Edit Close</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div>
              <label className="text-sm text-neutral-400 mb-1 block">Prospect Name</label>
              <Input
                value={editProspectName}
                onChange={(e) => setEditProspectName(e.target.value)}
                className="bg-neutral-800 border-neutral-700"
              />
            </div>
            <div>
              <label className="text-sm text-neutral-400 mb-1 block">Deal Value ($)</label>
              <Input
                type="number"
                step="0.01"
                min="0"
                value={editDealValue}
                onChange={(e) => setEditDealValue(e.target.value)}
                className="bg-neutral-800 border-neutral-700"
              />
            </div>
            <div>
              <label className="text-sm text-neutral-400 mb-1 block">Salesperson</label>
              <Select value={editSalesperson} onValueChange={setEditSalesperson}>
                <SelectTrigger className="bg-neutral-800 border-neutral-700">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent className="bg-neutral-900 border-neutral-700">
                  {data.salespeople.map((sp) => (
                    <SelectItem key={sp.id} value={sp.id}>{sp.display_name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
          <DialogFooter className="flex-col sm:flex-row gap-2">
            <Button
              variant="destructive"
              onClick={() => editingSale && handleDeleteClick(editingSale.id)}
              className="sm:mr-auto"
            >
              <Trash2 className="w-4 h-4 mr-2" />
              Delete
            </Button>
            <Button variant="outline" onClick={() => setEditModalOpen(false)}>Cancel</Button>
            <Button
              onClick={handleSaveEdit}
              disabled={updateSaleMutation.isPending}
              className="bg-violet-600 hover:bg-violet-700"
            >
              {updateSaleMutation.isPending ? "Saving..." : "Save Changes"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <AlertDialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
        <AlertDialogContent className="bg-neutral-900 border-neutral-700">
          <AlertDialogHeader>
            <AlertDialogTitle>Delete Close</AlertDialogTitle>
            <AlertDialogDescription className="text-neutral-400">
              Are you sure you want to delete this close? This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel className="bg-neutral-800 border-neutral-700 hover:bg-neutral-700">Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={confirmDelete}
              className="bg-red-600 hover:bg-red-700"
              disabled={deleteSaleMutation.isPending}
            >
              {deleteSaleMutation.isPending ? "Deleting..." : "Delete"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <Dialog open={settingsOpen} onOpenChange={setSettingsOpen}>
        <DialogContent className="max-w-lg bg-neutral-900 border-neutral-700">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Settings className="w-5 h-5" />
              Settings
            </DialogTitle>
          </DialogHeader>
          <Tabs defaultValue="salespeople">
            <TabsList className="grid w-full grid-cols-2 bg-neutral-800">
              <TabsTrigger value="salespeople">Salespeople</TabsTrigger>
              <TabsTrigger value="closes">All Closes</TabsTrigger>
            </TabsList>
            <TabsContent value="salespeople" className="space-y-4 mt-4">
              <div className="flex gap-2">
                <Input
                  placeholder="New salesperson name"
                  value={newSalespersonName}
                  onChange={(e) => setNewSalespersonName(e.target.value)}
                  className="bg-neutral-800 border-neutral-700"
                  data-testid="input-new-salesperson"
                />
                <Button
                  onClick={handleAddSalesperson}
                  disabled={!newSalespersonName.trim() || createSalespersonMutation.isPending}
                  data-testid="button-add-salesperson"
                >
                  <Plus className="w-4 h-4" />
                </Button>
              </div>
              <div className="space-y-2 max-h-60 overflow-y-auto">
                {data.salespeople.length === 0 ? (
                  <p className="text-center text-neutral-500 py-4">No salespeople yet.</p>
                ) : (
                  data.salespeople.map((sp) => (
                    <div key={sp.id} className="flex items-center justify-between py-2 px-3 bg-neutral-800/50 rounded-lg border border-neutral-700/50">
                      <span>{sp.display_name}</span>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => deleteSalespersonMutation.mutate(sp.id)}
                        className="text-red-400 hover:text-red-300 hover:bg-red-500/10"
                        data-testid={`button-delete-salesperson-${sp.id}`}
                      >
                        <Trash2 className="w-4 h-4" />
                      </Button>
                    </div>
                  ))
                )}
              </div>
            </TabsContent>
            <TabsContent value="closes" className="mt-4">
              <div className="max-h-80 overflow-y-auto space-y-2">
                {data.sales.length === 0 ? (
                  <p className="text-center text-neutral-500 py-4">No closes this month.</p>
                ) : (
                  data.sales.map((sale) => (
                    <div key={sale.id} className="flex items-center justify-between py-2 px-3 bg-neutral-800/50 rounded-lg border border-neutral-700/50">
                      <div className="flex-1 min-w-0">
                        <div className="font-medium truncate">{sale.prospect_name}</div>
                        <div className="text-xs text-neutral-400">
                          {sale.salesperson_name} · {formatCurrency(sale.deal_value_cents)}
                        </div>
                      </div>
                      <div className="flex items-center gap-1 ml-2">
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => openEditModal(sale)}
                          className="text-neutral-400 hover:text-white h-8 w-8 p-0"
                        >
                          <Pencil className="w-4 h-4" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => handleDeleteClick(sale.id)}
                          className="text-red-400 hover:text-red-300 hover:bg-red-500/10 h-8 w-8 p-0"
                          data-testid={`button-delete-sale-${sale.id}`}
                        >
                          <Trash2 className="w-4 h-4" />
                        </Button>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </TabsContent>
          </Tabs>
        </DialogContent>
      </Dialog>
    </div>
  );
}
