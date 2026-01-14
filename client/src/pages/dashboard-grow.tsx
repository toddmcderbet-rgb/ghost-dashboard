import { DashboardLayout } from "@/components/layout/DashboardLayout";
import { 
  Table, 
  TableBody, 
  TableCell, 
  TableHead, 
  TableHeader, 
  TableRow 
} from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Search, Filter, RefreshCw, Phone, User, CheckCircle2, XCircle, Globe } from "lucide-react";
import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { getAllInternalLandingSubmissions } from "@/lib/api";
import { format, parseISO } from "date-fns";

export default function DashboardGrow() {
  const queryClient = useQueryClient();
  const [searchTerm, setSearchTerm] = useState("");
  const [qualifiedFilter, setQualifiedFilter] = useState("all");

  const { data: submissions = [], isLoading } = useQuery({
    queryKey: ["internalLandingSubmissions"],
    queryFn: getAllInternalLandingSubmissions,
  });

  const filteredSubmissions = submissions.filter((sub: any) => {
    const matchesSearch = 
      (sub.name?.toLowerCase() || "").includes(searchTerm.toLowerCase()) ||
      (sub.phone || "").includes(searchTerm) ||
      (sub.nicheText?.toLowerCase() || "").includes(searchTerm.toLowerCase()) ||
      (sub.pageName?.toLowerCase() || "").includes(searchTerm.toLowerCase());
      
    const matchesQualified = 
      qualifiedFilter === "all" || 
      (qualifiedFilter === "qualified" && sub.qualified) ||
      (qualifiedFilter === "disqualified" && !sub.qualified);
    
    return matchesSearch && matchesQualified;
  });

  const qualifiedCount = submissions.filter((s: any) => s.qualified).length;
  const disqualifiedCount = submissions.filter((s: any) => !s.qualified).length;

  return (
    <DashboardLayout>
      <div className="flex flex-col gap-6">
        <div>
          <h2 className="text-3xl font-bold tracking-tight">Internal Leads</h2>
          <p className="text-muted-foreground mt-1">Leads from internal landing page campaigns.</p>
        </div>

        <div className="grid grid-cols-3 gap-4">
          <Card>
            <CardContent className="pt-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-muted-foreground">Total Submissions</p>
                  <p className="text-3xl font-bold">{submissions.length}</p>
                </div>
                <Globe className="w-10 h-10 text-muted-foreground" />
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="pt-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-muted-foreground">Qualified</p>
                  <p className="text-3xl font-bold text-green-500">{qualifiedCount}</p>
                </div>
                <CheckCircle2 className="w-10 h-10 text-green-500" />
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="pt-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-muted-foreground">Disqualified</p>
                  <p className="text-3xl font-bold text-red-500">{disqualifiedCount}</p>
                </div>
                <XCircle className="w-10 h-10 text-red-500" />
              </div>
            </CardContent>
          </Card>
        </div>

        <div className="bg-card border border-border rounded-lg shadow-sm flex flex-col h-[calc(100vh-350px)]">
          <div className="p-4 border-b border-border flex flex-col md:flex-row gap-4 justify-between items-center">
            <div className="flex items-center gap-2 w-full md:w-auto">
              <div className="relative w-full md:w-64">
                <Search className="absolute left-2 top-2.5 h-4 w-4 text-muted-foreground" />
                <Input 
                  placeholder="Search leads..." 
                  className="pl-8" 
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  data-testid="input-search-internal-leads"
                />
              </div>
              <Select value={qualifiedFilter} onValueChange={setQualifiedFilter}>
                <SelectTrigger className="w-[180px]">
                  <Filter className="w-4 h-4 mr-2" />
                  <SelectValue placeholder="Status" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Leads</SelectItem>
                  <SelectItem value="qualified">Qualified Only</SelectItem>
                  <SelectItem value="disqualified">Disqualified Only</SelectItem>
                </SelectContent>
              </Select>
            </div>
            
            <Button 
              variant="outline" 
              size="sm" 
              className="gap-2"
              onClick={() => queryClient.invalidateQueries({ queryKey: ["internalLandingSubmissions"] })}
            >
              <RefreshCw className="w-4 h-4" /> Refresh
            </Button>
          </div>

          <div className="flex-1 overflow-auto">
            {isLoading ? (
              <div className="flex items-center justify-center h-full">
                <RefreshCw className="w-6 h-6 animate-spin text-muted-foreground" />
              </div>
            ) : filteredSubmissions.length === 0 ? (
              <div className="flex flex-col items-center justify-center h-full text-muted-foreground">
                <Globe className="w-12 h-12 mb-4" />
                <p>No submissions yet</p>
                <p className="text-sm">Leads from landing pages will appear here</p>
              </div>
            ) : (
              <Table>
                <TableHeader className="sticky top-0 bg-card z-10">
                  <TableRow>
                    <TableHead>Date</TableHead>
                    <TableHead>Page</TableHead>
                    <TableHead>Name</TableHead>
                    <TableHead>Phone</TableHead>
                    <TableHead>Revenue Range</TableHead>
                    <TableHead>Niche</TableHead>
                    <TableHead>Status</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredSubmissions.map((sub: any) => (
                    <TableRow key={sub.id}>
                      <TableCell className="text-xs text-muted-foreground">
                        {sub.createdAt ? format(new Date(sub.createdAt), "MMM d, HH:mm") : "--"}
                      </TableCell>
                      <TableCell>
                        <Badge variant="outline" className="text-xs">
                          {sub.pageName || sub.pageSlug || "Unknown"}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        {sub.name ? (
                          <div className="flex items-center gap-2">
                            <User className="w-3 h-3 text-muted-foreground" />
                            <span className="font-medium">{sub.name}</span>
                          </div>
                        ) : (
                          <span className="text-muted-foreground text-xs italic">--</span>
                        )}
                      </TableCell>
                      <TableCell>
                        {sub.phone ? (
                          <div className="flex items-center gap-2">
                            <Phone className="w-3 h-3 text-muted-foreground" />
                            <span className="font-mono text-sm">{sub.phone}</span>
                          </div>
                        ) : (
                          <span className="text-muted-foreground text-xs italic">--</span>
                        )}
                      </TableCell>
                      <TableCell className="text-sm">{sub.revenueRange || "--"}</TableCell>
                      <TableCell>
                        <span className="text-sm line-clamp-1">{sub.nicheText || "--"}</span>
                      </TableCell>
                      <TableCell>
                        {sub.qualified ? (
                          <Badge variant="outline" className="bg-green-500/10 text-green-500 border-green-500/20">
                            <CheckCircle2 className="w-3 h-3 mr-1" /> Qualified
                          </Badge>
                        ) : (
                          <Badge variant="outline" className="bg-red-500/10 text-red-500 border-red-500/20">
                            <XCircle className="w-3 h-3 mr-1" /> Disqualified
                          </Badge>
                        )}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </div>
        </div>
      </div>
    </DashboardLayout>
  );
}