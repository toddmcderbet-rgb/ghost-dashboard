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
import { Search, ExternalLink, ArrowUpRight, DollarSign, Users, Activity, TrendingUp, Settings } from "lucide-react";
import { useState } from "react";
import { Link } from "wouter";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { getAllClients, getAllLeads, updateClientStatus, updateClientAdSpend, updateClientBalance } from "@/lib/api";

type StatKey = "revenue" | "leads" | "avgCost" | "activeClients" | "adSpend" | "profit";

export default function DashboardView() {
  const queryClient = useQueryClient();
  const [searchTerm, setSearchTerm] = useState("");
  const [visibleStats, setVisibleStats] = useState<Record<StatKey, boolean>>({
    revenue: true,
    leads: true,
    avgCost: true,
    activeClients: true,
    adSpend: true,
    profit: true,
  });
  const [resetDialogOpen, setResetDialogOpen] = useState(false);
  const [selectedClientId, setSelectedClientId] = useState<string | null>(null);

  // Fetch clients and leads
  const { data: clients = [] } = useQuery({
    queryKey: ["clients"],
    queryFn: getAllClients,
  });

  const { data: leads = [] } = useQuery({
    queryKey: ["leads"],
    queryFn: getAllLeads,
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

  // Calculate stats for each client
  const clientsWithStats = clients.map(client => {
    const clientLeads = leads.filter(l => l.clientId === client.id);
    const soldLeads = clientLeads.filter(l => l.status === "sold");
    const disputedLeads = clientLeads.filter(l => l.status === "disputed");
    
    return {
      ...client,
      totalLeads: soldLeads.length,
      disputedLeads: disputedLeads.length,
      totalVolume: soldLeads.reduce((sum, lead) => sum + parseFloat(lead.price || "0"), 0),
    };
  });

  const totalRevenue = clientsWithStats.reduce((acc, client) => acc + client.totalVolume, 0);
  const totalLeads = clientsWithStats.reduce((acc, client) => acc + client.totalLeads, 0);
  const totalAdSpend = clients.reduce((acc, client) => acc + parseFloat(client.adSpend || "0"), 0);
  const totalProfit = totalRevenue - totalAdSpend;
  const activeClientsCount = clients.filter(c => c.status === "active").length;
  
  const filteredClients = clientsWithStats.filter(client => 
    client.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
    client.company.toLowerCase().includes(searchTerm.toLowerCase())
  );

  // Sort by status: active first, then paused, then inactive
  const sortedClients = [...filteredClients].sort((a, b) => {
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

  const toggleStat = (key: StatKey) => {
    setVisibleStats(prev => ({ ...prev, [key]: !prev[key] }));
  };

  const statConfigs = [
    { key: "revenue" as StatKey, title: "Total Revenue", value: `$${Math.round(totalRevenue).toLocaleString()}`, icon: DollarSign, description: "+20.1% from last month" },
    { key: "leads" as StatKey, title: "Total Leads Delivered", value: totalLeads, icon: Users, description: "+180 new leads" },
    { key: "avgCost" as StatKey, title: "Avg. Lead Cost", value: "$50.00", icon: ArrowUpRight, description: "Fixed rate pricing" },
    { key: "activeClients" as StatKey, title: "Active Clients", value: activeClientsCount, icon: Activity, description: "Currently active campaigns" },
    { key: "adSpend" as StatKey, title: "Total Ad Spend", value: `$${Math.round(totalAdSpend).toLocaleString()}`, icon: TrendingUp, description: "Across all clients" },
    { key: "profit" as StatKey, title: "Total Profit", value: `$${Math.round(totalProfit).toLocaleString()}`, icon: DollarSign, description: "Revenue - Ad Spend" },
  ];

  const visibleCards = statConfigs.filter(stat => visibleStats[stat.key]);

  return (
    <DashboardLayout>
      <div className="flex flex-col gap-6">
        <div className="flex justify-between items-end">
          <div>
            <h2 className="text-3xl font-bold tracking-tight">Overview</h2>
            <p className="text-muted-foreground mt-1">System performance and client metrics.</p>
          </div>
          <div className="text-sm text-muted-foreground font-mono">
            {new Date().toLocaleDateString('en-US', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })}
          </div>
        </div>

        <div className="flex items-center justify-between">
          <div></div>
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

        <div className={`grid gap-4 ${visibleCards.length <= 2 ? "md:grid-cols-2" : visibleCards.length <= 3 ? "md:grid-cols-3" : "md:grid-cols-2 lg:grid-cols-3"}`}>
          {visibleCards.map((stat) => (
            <StatCard 
              key={stat.key}
              title={stat.title} 
              value={stat.value} 
              icon={stat.icon}
              description={stat.description}
            />
          ))}
        </div>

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
                <TableHead className="text-right">Leads</TableHead>
                <TableHead className="text-right">Spent</TableHead>
                <TableHead className="text-right">Ad Spend</TableHead>
                <TableHead className="text-right">Balance</TableHead>
                <TableHead className="text-right">Action</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {sortedClients.map((client) => (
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
                  <TableCell className="text-right font-mono" data-testid={`text-leads-${client.id}`}>{client.totalLeads}</TableCell>
                  <TableCell className="text-right font-mono" data-testid={`text-volume-${client.id}`}>${client.totalVolume.toLocaleString()}</TableCell>
                  <TableCell className="text-right">
                    <div className="flex items-center justify-end gap-2">
                      <span className="text-sm">$</span>
                      <Input 
                        type="number" 
                        value={parseFloat(client.adSpend)} 
                        onChange={(e) => handleAdSpendChange(client.id, parseInt(e.target.value) || 0)}
                        className="w-24 bg-background/50 text-right font-mono text-sm"
                        data-testid={`input-adspend-${client.id}`}
                      />
                    </div>
                  </TableCell>
                  <TableCell className="text-right">
                    <button 
                      onClick={() => openResetDialog(client.id)}
                      className="font-mono text-muted-foreground hover:text-primary transition-colors cursor-pointer"
                      data-testid={`button-balance-${client.id}`}
                    >
                      ${parseFloat(client.balance).toLocaleString()}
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
    </DashboardLayout>
  );
}
