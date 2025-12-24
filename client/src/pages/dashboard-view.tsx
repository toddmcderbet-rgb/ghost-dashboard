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
import { mockClients, mockLeads } from "@/lib/mock-data";
import { Search, ExternalLink, ArrowUpRight, DollarSign, Users, Activity, TrendingUp, Settings } from "lucide-react";
import { useState } from "react";
import { Link } from "wouter";

type StatKey = "revenue" | "leads" | "avgCost" | "activeClients" | "adSpend" | "profit";

export default function DashboardView() {
  const [searchTerm, setSearchTerm] = useState("");
  const [clientStatuses, setClientStatuses] = useState<Record<string, "active" | "paused" | "inactive">>(
    Object.fromEntries(mockClients.map(c => [c.id, c.status]))
  );
  const [adSpends, setAdSpends] = useState<Record<string, number>>(
    Object.fromEntries(mockClients.map(c => [c.id, c.adSpend]))
  );
  const [clientBalances, setClientBalances] = useState<Record<string, number>>(
    Object.fromEntries(mockClients.map(c => [c.id, c.balance]))
  );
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

  const totalRevenue = mockClients.reduce((acc, client) => acc + client.totalVolume, 0);
  const totalLeads = mockClients.reduce((acc, client) => acc + client.totalLeads, 0);
  const totalAdSpend = Object.values(adSpends).reduce((acc, spend) => acc + spend, 0);
  const totalProfit = totalRevenue - totalAdSpend;
  
  const filteredClients = mockClients.filter(client => 
    client.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
    client.company.toLowerCase().includes(searchTerm.toLowerCase())
  );

  // Sort by status: active first, then paused, then inactive
  const sortedClients = [...filteredClients].sort((a, b) => {
    const statusOrder = { active: 0, paused: 1, inactive: 2 };
    return statusOrder[clientStatuses[a.id]] - statusOrder[clientStatuses[b.id]];
  });

  const getStatusColor = (status: "active" | "paused" | "inactive") => {
    switch(status) {
      case "active": return "bg-green-500/10 text-green-500 border-green-500/20";
      case "paused": return "bg-yellow-500/10 text-yellow-500 border-yellow-500/20";
      case "inactive": return "bg-red-500/10 text-red-500 border-red-500/20";
    }
  };

  const getStatusLabel = (status: "active" | "paused" | "inactive") => {
    return status.charAt(0).toUpperCase() + status.slice(1);
  };

  const handleStatusChange = (clientId: string, newStatus: "active" | "paused" | "inactive") => {
    setClientStatuses(prev => ({ ...prev, [clientId]: newStatus }));
  };

  const handleAdSpendChange = (clientId: string, value: number) => {
    setAdSpends(prev => ({ ...prev, [clientId]: value }));
  };

  const calculateClientBalance = (clientId: string) => {
    const deliveredLeads = mockLeads.filter(l => l.clientId === clientId && l.status === "sold").length;
    return deliveredLeads * 50;
  };

  const handleResetBalance = () => {
    if (selectedClientId) {
      setClientBalances(prev => ({ ...prev, [selectedClientId]: 0 }));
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
    { key: "revenue" as StatKey, title: "Total Revenue", value: `$${totalRevenue.toLocaleString()}`, icon: DollarSign, description: "+20.1% from last month" },
    { key: "leads" as StatKey, title: "Total Leads Delivered", value: totalLeads, icon: Users, description: "+180 new leads" },
    { key: "avgCost" as StatKey, title: "Avg. Lead Cost", value: "$50.00", icon: ArrowUpRight, description: "Fixed rate pricing" },
    { key: "activeClients" as StatKey, title: "Active Clients", value: Object.values(clientStatuses).filter(s => s === "active").length, icon: Activity, description: "Currently active campaigns" },
    { key: "adSpend" as StatKey, title: "Total Ad Spend", value: `$${totalAdSpend.toLocaleString()}`, icon: TrendingUp, description: "Across all clients" },
    { key: "profit" as StatKey, title: "Total Profit", value: `$${totalProfit.toLocaleString()}`, icon: DollarSign, description: "Revenue - Ad Spend" },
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
              <Button variant="outline" size="sm" className="gap-2">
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
              {sortedClients.map((client) => {
                const calculatedBalance = calculateClientBalance(client.id);
                const displayBalance = clientBalances[client.id] !== undefined ? clientBalances[client.id] : calculatedBalance;
                
                return (
                  <TableRow key={client.id}>
                    <TableCell>
                      <div className="font-medium">{client.company}</div>
                      <div className="text-xs text-muted-foreground">{client.name}</div>
                    </TableCell>
                    <TableCell>
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <Badge variant="outline" className={`${getStatusColor(clientStatuses[client.id])} cursor-pointer`}>
                            {getStatusLabel(clientStatuses[client.id])}
                          </Badge>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="start">
                          <DropdownMenuItem onClick={() => handleStatusChange(client.id, "active")}>
                            <span className="text-green-500">● Active</span>
                          </DropdownMenuItem>
                          <DropdownMenuItem onClick={() => handleStatusChange(client.id, "paused")}>
                            <span className="text-yellow-500">● Paused</span>
                          </DropdownMenuItem>
                          <DropdownMenuItem onClick={() => handleStatusChange(client.id, "inactive")}>
                            <span className="text-red-500">● Inactive</span>
                          </DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </TableCell>
                    <TableCell className="text-right font-mono">{client.totalLeads}</TableCell>
                    <TableCell className="text-right font-mono">${client.totalVolume.toLocaleString()}</TableCell>
                    <TableCell className="text-right">
                      <div className="flex items-center justify-end gap-2">
                        <span className="text-sm">$</span>
                        <Input 
                          type="number" 
                          value={adSpends[client.id]} 
                          onChange={(e) => handleAdSpendChange(client.id, parseInt(e.target.value) || 0)}
                          className="w-24 bg-background/50 text-right font-mono text-sm"
                        />
                      </div>
                    </TableCell>
                    <TableCell className="text-right">
                      <button 
                        onClick={() => openResetDialog(client.id)}
                        className="font-mono text-muted-foreground hover:text-primary transition-colors cursor-pointer"
                      >
                        ${displayBalance.toLocaleString()}
                      </button>
                    </TableCell>
                    <TableCell className="text-right">
                      <Link href={`/c/${client.token}`}>
                        <a target="_blank" className="inline-flex items-center gap-1 text-xs text-primary hover:text-primary/80 transition-colors">
                          View Dashboard <ExternalLink className="w-3 h-3" />
                        </a>
                      </Link>
                    </TableCell>
                  </TableRow>
                );
              })}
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
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={handleResetBalance} className="bg-destructive hover:bg-destructive/90">
              Reset Balance
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </DashboardLayout>
  );
}
