import { useState, useMemo } from "react";
import { useRoute } from "wouter";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Card, CardContent } from "@/components/ui/card";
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
} from "@/components/ui/dialog";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Trophy, Settings, Plus, Trash2, Medal, Users, DollarSign, Loader2 } from "lucide-react";
import { format } from "date-fns";

interface LeaderboardSummary {
  leaderboard: { id: string; name: string; slug: string };
  available_months: string[];
  selected_month_key: string;
  totals: { company_total_cents: number };
  top3: { salesperson_id: string; name: string; total_cents: number }[];
  ranked: { salesperson_id: string; name: string; total_cents: number }[];
  salespeople: { id: string; display_name: string; is_active: boolean }[];
  sales: { id: string; prospect_name: string; deal_value_cents: number; salesperson_name: string; created_at: string }[];
}

function formatCurrency(cents: number): string {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: 2,
  }).format(cents / 100);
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
  const [submitSuccess, setSubmitSuccess] = useState(false);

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
  });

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
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["gamify-public", slug] });
      setProspectName("");
      setDealValue("");
      setSelectedSalesperson("");
      setSubmitSuccess(true);
      setTimeout(() => setSubmitSuccess(false), 4000);
    },
  });

  const deleteSaleMutation = useMutation({
    mutationFn: async (id: string) => {
      const res = await fetch(`/api/gamify/public/sales/${id}`, { method: "DELETE" });
      if (!res.ok) throw new Error("Failed to delete sale");
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["gamify-public", slug] });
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
      queryClient.invalidateQueries({ queryKey: ["gamify-public", slug] });
      setNewSalespersonName("");
    },
  });

  const deleteSalespersonMutation = useMutation({
    mutationFn: async (id: string) => {
      const res = await fetch(`/api/gamify/public/salespeople/${id}`, { method: "DELETE" });
      if (!res.ok) throw new Error("Failed to delete salesperson");
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["gamify-public", slug] });
    },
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

  if (isLoading) {
    return (
      <div className="min-h-screen bg-neutral-950 flex items-center justify-center">
        <Loader2 className="w-8 h-8 animate-spin text-yellow-500" />
      </div>
    );
  }

  if (error?.message === "not_found" || !data) {
    return (
      <div className="min-h-screen bg-neutral-950 flex items-center justify-center text-white">
        <div className="text-center">
          <Trophy className="w-16 h-16 text-yellow-500/50 mx-auto mb-4" />
          <h1 className="text-2xl font-bold">Leaderboard not found</h1>
          <p className="text-muted-foreground mt-2">This leaderboard may have been deleted or doesn't exist.</p>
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
      <header className="border-b border-neutral-800 px-4 py-4">
        <div className="max-w-4xl mx-auto flex items-center justify-between">
          <div className="flex items-center gap-3">
            <Trophy className="w-8 h-8 text-yellow-500" />
            <div>
              <h1 className="text-xl font-bold">{data.leaderboard.name}</h1>
              <p className="text-xs text-muted-foreground">Sales Leaderboard</p>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <Select value={selectedMonth || data.selected_month_key} onValueChange={setSelectedMonth}>
              <SelectTrigger className="w-44 bg-neutral-900 border-neutral-700" data-testid="select-month">
                <SelectValue>{monthLabel(selectedMonth || data.selected_month_key)}</SelectValue>
              </SelectTrigger>
              <SelectContent>
                {data.available_months.map((m) => (
                  <SelectItem key={m} value={m}>{monthLabel(m)}</SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Button
              variant="ghost"
              size="icon"
              onClick={() => setSettingsOpen(true)}
              className="text-muted-foreground hover:text-white"
              data-testid="button-settings"
            >
              <Settings className="w-5 h-5" />
            </Button>
          </div>
        </div>
      </header>

      <main className="max-w-4xl mx-auto px-4 py-8 space-y-8">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {[0, 1, 2].map((idx) => {
            const entry = data.top3[idx];
            const medals = ["🥇", "🥈", "🥉"];
            const bgColors = [
              "bg-gradient-to-br from-yellow-500/20 to-yellow-600/10 border-yellow-500/30",
              "bg-gradient-to-br from-gray-400/20 to-gray-500/10 border-gray-400/30",
              "bg-gradient-to-br from-orange-600/20 to-orange-700/10 border-orange-600/30",
            ];
            return (
              <Card key={idx} className={`${bgColors[idx]} border`}>
                <CardContent className="pt-6 text-center">
                  <div className="text-4xl mb-2">{medals[idx]}</div>
                  <div className="text-lg font-bold">{entry?.name || "—"}</div>
                  <div className="text-2xl font-mono text-green-400 mt-2">
                    {entry ? formatCurrency(entry.total_cents) : "$0.00"}
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>

        <Card className="bg-neutral-900 border-neutral-800">
          <CardContent className="pt-6">
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2">
                <DollarSign className="w-5 h-5 text-green-500" />
                <span className="font-semibold">Company Total</span>
              </div>
              <span className="text-2xl font-mono text-green-400">
                {formatCurrency(data.totals.company_total_cents)}
              </span>
            </div>
          </CardContent>
        </Card>

        <Card className="bg-neutral-900 border-neutral-800">
          <CardContent className="pt-6">
            <div className="flex items-center gap-2 mb-4">
              <Users className="w-5 h-5 text-blue-500" />
              <span className="font-semibold">Full Rankings</span>
            </div>
            <Table>
              <TableHeader>
                <TableRow className="border-neutral-700">
                  <TableHead className="w-12">#</TableHead>
                  <TableHead>Name</TableHead>
                  <TableHead className="text-right">Total Closed</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {data.ranked.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={3} className="text-center py-8 text-muted-foreground">
                      No salespeople yet. Add some in settings!
                    </TableCell>
                  </TableRow>
                ) : (
                  data.ranked.map((entry, idx) => (
                    <TableRow key={entry.salesperson_id} className="border-neutral-700" data-testid={`row-ranked-${entry.salesperson_id}`}>
                      <TableCell className="font-mono text-muted-foreground">{idx + 1}</TableCell>
                      <TableCell className="font-medium">{entry.name}</TableCell>
                      <TableCell className="text-right font-mono text-green-400">
                        {formatCurrency(entry.total_cents)}
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </CardContent>
        </Card>

        <Card className="bg-neutral-900 border-neutral-800">
          <CardContent className="pt-6">
            <h3 className="font-semibold mb-4">Submit a Sale</h3>
            {submitSuccess ? (
              <div className="bg-green-500/10 border border-green-500/30 rounded-lg p-4 text-green-400 text-center">
                Submitted! We'll be in touch shortly if needed.
              </div>
            ) : (
              <div className="space-y-4">
                <Input
                  placeholder="Prospect Name"
                  value={prospectName}
                  onChange={(e) => setProspectName(e.target.value)}
                  className="bg-neutral-800 border-neutral-700"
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
                  className="bg-neutral-800 border-neutral-700"
                  data-testid="input-deal-value"
                />
                <Select value={selectedSalesperson} onValueChange={setSelectedSalesperson}>
                  <SelectTrigger className="bg-neutral-800 border-neutral-700" data-testid="select-salesperson">
                    <SelectValue placeholder="Select Salesperson" />
                  </SelectTrigger>
                  <SelectContent>
                    {data.salespeople.map((sp) => (
                      <SelectItem key={sp.id} value={sp.id}>{sp.display_name}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <Button
                  onClick={handleSubmitSale}
                  disabled={!prospectName.trim() || !dealValue || !selectedSalesperson || createSaleMutation.isPending}
                  className="w-full bg-green-600 hover:bg-green-700"
                  data-testid="button-submit-sale"
                >
                  {createSaleMutation.isPending ? "Submitting..." : "Submit Sale"}
                </Button>
              </div>
            )}
          </CardContent>
        </Card>
      </main>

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
              <TabsTrigger value="sales">Sales</TabsTrigger>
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
                  <p className="text-center text-muted-foreground py-4">No salespeople yet.</p>
                ) : (
                  data.salespeople.map((sp) => (
                    <div key={sp.id} className="flex items-center justify-between py-2 px-3 bg-neutral-800 rounded-lg">
                      <span>{sp.display_name}</span>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => deleteSalespersonMutation.mutate(sp.id)}
                        className="text-destructive hover:text-destructive"
                        data-testid={`button-delete-salesperson-${sp.id}`}
                      >
                        <Trash2 className="w-4 h-4" />
                      </Button>
                    </div>
                  ))
                )}
              </div>
            </TabsContent>
            <TabsContent value="sales" className="mt-4">
              <div className="space-y-2 max-h-80 overflow-y-auto">
                {data.sales.length === 0 ? (
                  <p className="text-center text-muted-foreground py-4">No sales this month.</p>
                ) : (
                  data.sales.map((sale) => (
                    <div key={sale.id} className="flex items-center justify-between py-2 px-3 bg-neutral-800 rounded-lg">
                      <div className="flex-1 min-w-0">
                        <div className="font-medium truncate">{sale.prospect_name}</div>
                        <div className="text-xs text-muted-foreground">
                          {sale.salesperson_name} · {formatCurrency(sale.deal_value_cents)}
                        </div>
                      </div>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => deleteSaleMutation.mutate(sale.id)}
                        className="text-destructive hover:text-destructive ml-2"
                        data-testid={`button-delete-sale-${sale.id}`}
                      >
                        <Trash2 className="w-4 h-4" />
                      </Button>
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
