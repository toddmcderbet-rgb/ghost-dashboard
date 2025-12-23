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
import { mockClients, mockLeads } from "@/lib/mock-data";
import { Search, ExternalLink, ArrowUpRight, DollarSign, Users, Activity } from "lucide-react";
import { useState } from "react";
import { Link } from "wouter";

export default function DashboardView() {
  const [searchTerm, setSearchTerm] = useState("");

  const totalRevenue = mockClients.reduce((acc, client) => acc + client.totalVolume, 0);
  const totalLeads = mockClients.reduce((acc, client) => acc + client.totalLeads, 0);
  
  const filteredClients = mockClients.filter(client => 
    client.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
    client.company.toLowerCase().includes(searchTerm.toLowerCase())
  );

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

        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
          <StatCard 
            title="Total Revenue" 
            value={`$${totalRevenue.toLocaleString()}`} 
            icon={DollarSign}
            description="+20.1% from last month"
          />
          <StatCard 
            title="Total Leads Delivered" 
            value={totalLeads} 
            icon={Users}
            description="+180 new leads"
          />
          <StatCard 
            title="Active Clients" 
            value={mockClients.length} 
            icon={Activity}
            description="Currently active campaigns"
          />
          <StatCard 
            title="Avg. Lead Cost" 
            value="$50.00" 
            icon={ArrowUpRight}
            description="Fixed rate pricing"
          />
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
                <TableHead className="text-right">Balance</TableHead>
                <TableHead className="text-right">Action</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filteredClients.map((client) => (
                <TableRow key={client.id}>
                  <TableCell>
                    <div className="font-medium">{client.company}</div>
                    <div className="text-xs text-muted-foreground">{client.name}</div>
                  </TableCell>
                  <TableCell>
                    <Badge variant="outline" className="bg-green-500/10 text-green-500 border-green-500/20">Active</Badge>
                  </TableCell>
                  <TableCell className="text-right font-mono">{client.totalLeads}</TableCell>
                  <TableCell className="text-right font-mono">${client.totalVolume.toLocaleString()}</TableCell>
                  <TableCell className="text-right font-mono text-muted-foreground">${client.balance}</TableCell>
                  <TableCell className="text-right">
                    <Link href={`/c/${client.token}`}>
                      <a target="_blank" className="inline-flex items-center gap-1 text-xs text-primary hover:text-primary/80 transition-colors">
                        View Dashboard <ExternalLink className="w-3 h-3" />
                      </a>
                    </Link>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      </div>
    </DashboardLayout>
  );
}
