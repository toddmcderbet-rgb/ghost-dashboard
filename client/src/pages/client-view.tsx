import { useRoute } from "wouter";
import { mockClients, mockLeads } from "@/lib/mock-data";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { 
  Table, 
  TableBody, 
  TableCell, 
  TableHead, 
  TableHeader, 
  TableRow 
} from "@/components/ui/table";
import { ShieldAlert, CheckCircle, Clock } from "lucide-react";
import { format, parseISO } from "date-fns";

export default function ClientView() {
  const [, params] = useRoute("/c/:token");
  const token = params?.token;
  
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
              <CardTitle className="text-sm font-medium text-muted-foreground uppercase">Disputed</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-3xl font-bold text-red-400">{client.disputedLeads}</div>
            </CardContent>
          </Card>
          <Card className="bg-card border-border">
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground uppercase">Valid Rate</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-3xl font-bold text-green-400">
                {Math.round(((clientLeads.length - client.disputedLeads) / clientLeads.length) * 100)}%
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
                      {lead.status === "disputed" ? (
                        <Badge variant="destructive" className="h-5 text-[10px] px-2">Disputed</Badge>
                      ) : (
                        <Badge variant="outline" className="h-5 text-[10px] px-2 border-green-500/30 text-green-500 bg-green-500/10">Delivered</Badge>
                      )}
                    </TableCell>
                  </TableRow>
                ))}
                {clientLeads.length === 0 && (
                  <TableRow>
                    <TableCell colSpan={5} className="text-center py-8 text-muted-foreground">
                      No leads found.
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          </div>
        </div>
      </main>
    </div>
  );
}
