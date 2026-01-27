import { useState } from "react";
import { useLocation } from "wouter";
import { DashboardLayout } from "@/components/layout/DashboardLayout";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogFooter } from "@/components/ui/dialog";
import { 
  Table, 
  TableBody, 
  TableCell, 
  TableHead, 
  TableHeader, 
  TableRow 
} from "@/components/ui/table";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { 
  Plus, 
  Bot, 
  Globe, 
  Search, 
  MessageSquare, 
  Zap, 
  AlertCircle, 
  CheckCircle2, 
  Pause, 
  Trash2, 
  Settings,
  X,
  Eye,
  Clock,
  Target,
  Factory,
  Play,
  Loader2,
  RefreshCw,
  GraduationCap
} from "lucide-react";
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
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { 
  getAllScraperBots, 
  createScraperBot, 
  updateScraperBot, 
  deleteScraperBot,
  loginScraperBot,
  getAllScraperSources,
  createScraperSource,
  updateScraperSource,
  scanScraperSource,
  deleteScraperSource,
  getAllScraperLeads,
  updateScraperLeadStatus,
  getAllScraperCampaigns,
  getScraperMessageLogs,
  getAllAccountFactoryJobs,
  startAccountFactory,
  deleteAccountFactoryJob,
  retryAccountFactoryJob,
  getAccountFactorySelectors,
  updateAccountFactorySelectors,
  type SelectorConfig
} from "@/lib/api";
import type { ScraperBot, ScraperSource, ScraperLead, ScraperCampaign, ScraperMessageLog, AccountFactoryJob, InsertScraperBot, InsertScraperSource } from "@shared/schema";
import { Textarea } from "@/components/ui/textarea";
import { format } from "date-fns";
import { toast } from "@/hooks/use-toast";

export default function DashboardScraper() {
  const [, navigate] = useLocation();
  const queryClient = useQueryClient();
  const [activeTab, setActiveTab] = useState("feed");
  
  // Bot form state
  const [isBotDialogOpen, setIsBotDialogOpen] = useState(false);
  const [newBot, setNewBot] = useState<Partial<InsertScraperBot>>({
    name: "",
    platform: "nextdoor",
    username: "",
    password: "",
    proxyString: "",
    status: "active"
  });
  const [botToDelete, setBotToDelete] = useState<ScraperBot | null>(null);

  // Source form state
  const [isSourceDialogOpen, setIsSourceDialogOpen] = useState(false);
  const [newSource, setNewSource] = useState<Partial<InsertScraperSource>>({
    name: "",
    platform: "nextdoor",
    sourceType: "feed",
    url: "",
    keywords: [],
    isActive: true,
    botId: null
  });
  const [keywordInput, setKeywordInput] = useState("");
  const [sourceToDelete, setSourceToDelete] = useState<ScraperSource | null>(null);

  // Account Factory form state
  const [factoryMode, setFactoryMode] = useState<"single" | "bulk">("single");
  const [isSelectorDialogOpen, setIsSelectorDialogOpen] = useState(false);
  const [selectorConfig, setSelectorConfig] = useState<SelectorConfig | null>(null);
  const [factoryForm, setFactoryForm] = useState({
    textVerifiedApiKey: "",
    baseEmail: "nextdoormember@gmail.com",
    // Single bot fields
    firstName: "",
    lastName: "",
    proxy: "",
    password: "",
    address: "",
    city: "",
    state: "",
    zipCode: "",
    // Bulk import
    bulkData: "",
    // Training mode - runs browser visible in VNC for observation
    trainingMode: false,
    // Learning mode - records user interactions to save selectors
    learningMode: false
  });

  // Data queries
  const { data: bots = [] } = useQuery({
    queryKey: ["scraperBots"],
    queryFn: getAllScraperBots,
  });

  const { data: sources = [] } = useQuery({
    queryKey: ["scraperSources"],
    queryFn: getAllScraperSources,
  });

  const { data: leads = [] } = useQuery({
    queryKey: ["scraperLeads"],
    queryFn: getAllScraperLeads,
    refetchInterval: 10000,
  });

  const { data: campaigns = [] } = useQuery({
    queryKey: ["scraperCampaigns"],
    queryFn: getAllScraperCampaigns,
  });

  const { data: logs = [] } = useQuery({
    queryKey: ["scraperLogs"],
    queryFn: () => getScraperMessageLogs(),
  });

  const { data: factoryJobs = [] } = useQuery({
    queryKey: ["factoryJobs"],
    queryFn: getAllAccountFactoryJobs,
    refetchInterval: 5000,
  });

  // Check if saved API key exists
  const { data: factoryConfig } = useQuery({
    queryKey: ["factoryConfig"],
    queryFn: async () => {
      const res = await fetch("/api/account-factory/config");
      if (!res.ok) throw new Error("Failed to fetch config");
      return res.json() as Promise<{ hasApiKey: boolean }>;
    },
  });

  const { data: selectorsData } = useQuery({
    queryKey: ["factorySelectors"],
    queryFn: getAccountFactorySelectors,
  });

  const updateSelectorsMutation = useMutation({
    mutationFn: updateAccountFactorySelectors,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["factorySelectors"] });
      setIsSelectorDialogOpen(false);
      toast({ title: "Selectors updated" });
    },
    onError: () => {
      toast({ title: "Error", description: "Failed to update selectors", variant: "destructive" });
    },
  });

  // Factory mutations
  const startFactoryMutation = useMutation({
    mutationFn: startAccountFactory,
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ["factoryJobs"] });
      // Reset form fields but keep API key and base email
      setFactoryForm(prev => ({
        ...prev,
        firstName: "",
        lastName: "",
        proxy: "",
        password: "",
        address: "",
        city: "",
        state: "",
        zipCode: "",
        bulkData: ""
      }));
      toast({ title: "Factory Started", description: data.message });
    },
    onError: () => {
      toast({ title: "Error", description: "Failed to start account factory", variant: "destructive" });
    },
  });

  const deleteFactoryJobMutation = useMutation({
    mutationFn: deleteAccountFactoryJob,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["factoryJobs"] });
      toast({ title: "Job deleted" });
    },
  });

  const retryFactoryJobMutation = useMutation({
    mutationFn: retryAccountFactoryJob,
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ["factoryJobs"] });
      toast({ title: "Job retry started", description: data.message });
    },
    onError: () => {
      toast({ title: "Error", description: "Failed to retry job", variant: "destructive" });
    },
  });

  // Bot mutations
  const createBotMutation = useMutation({
    mutationFn: createScraperBot,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["scraperBots"] });
      setIsBotDialogOpen(false);
      setNewBot({ name: "", platform: "nextdoor", username: "", password: "", proxyString: "", status: "active" });
      toast({ title: "Bot deployed", description: "New bot identity created successfully" });
    },
    onError: () => {
      toast({ title: "Error", description: "Failed to create bot", variant: "destructive" });
    },
  });

  const updateBotMutation = useMutation({
    mutationFn: ({ id, updates }: { id: string; updates: Partial<InsertScraperBot> }) => 
      updateScraperBot(id, updates),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["scraperBots"] });
      toast({ title: "Bot updated" });
    },
  });

  const deleteBotMutation = useMutation({
    mutationFn: deleteScraperBot,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["scraperBots"] });
      setBotToDelete(null);
      toast({ title: "Bot deleted" });
    },
  });

  const [loggingInBotId, setLoggingInBotId] = useState<string | null>(null);
  const loginBotMutation = useMutation({
    mutationFn: loginScraperBot,
    onSuccess: (result) => {
      queryClient.invalidateQueries({ queryKey: ["scraperBots"] });
      setLoggingInBotId(null);
      if (result.success) {
        toast({ title: "Login successful", description: "Bot is now logged in and ready to operate" });
      } else {
        toast({ title: "Login failed", description: result.error || "Unknown error", variant: "destructive" });
      }
    },
    onError: () => {
      setLoggingInBotId(null);
      toast({ title: "Error", description: "Failed to login bot", variant: "destructive" });
    },
  });

  // Source mutations
  const createSourceMutation = useMutation({
    mutationFn: createScraperSource,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["scraperSources"] });
      setIsSourceDialogOpen(false);
      setNewSource({ name: "", platform: "nextdoor", sourceType: "feed", url: "", keywords: [], isActive: true, botId: null });
      setKeywordInput("");
      toast({ title: "Source added", description: "New source is now being monitored" });
    },
    onError: () => {
      toast({ title: "Error", description: "Failed to create source", variant: "destructive" });
    },
  });

  const deleteSourceMutation = useMutation({
    mutationFn: deleteScraperSource,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["scraperSources"] });
      setSourceToDelete(null);
      toast({ title: "Source deleted" });
    },
  });

  const [scanningSourceId, setScanningSourceId] = useState<string | null>(null);
  const scanSourceMutation = useMutation({
    mutationFn: scanScraperSource,
    onSuccess: (result) => {
      queryClient.invalidateQueries({ queryKey: ["scraperSources"] });
      queryClient.invalidateQueries({ queryKey: ["scraperLeads"] });
      setScanningSourceId(null);
      if (result.success) {
        toast({ 
          title: "Scan complete", 
          description: `Scanned ${result.postsScanned} posts, found ${result.leadsCreated} leads` 
        });
      } else {
        toast({ title: "Scan failed", description: result.errorMessage, variant: "destructive" });
      }
    },
    onError: () => {
      setScanningSourceId(null);
      toast({ title: "Error", description: "Failed to run scan", variant: "destructive" });
    },
  });

  // Lead mutations
  const updateLeadStatusMutation = useMutation({
    mutationFn: ({ id, status }: { id: string; status: string }) => 
      updateScraperLeadStatus(id, status),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["scraperLeads"] });
    },
  });

  const handleAddKeyword = () => {
    if (keywordInput.trim() && !newSource.keywords?.includes(keywordInput.trim())) {
      setNewSource(prev => ({
        ...prev,
        keywords: [...(prev.keywords || []), keywordInput.trim()]
      }));
      setKeywordInput("");
    }
  };

  const handleRemoveKeyword = (keyword: string) => {
    setNewSource(prev => ({
      ...prev,
      keywords: prev.keywords?.filter(k => k !== keyword) || []
    }));
  };

  const handleCreateBot = () => {
    if (newBot.name && newBot.username && newBot.password && newBot.proxyString) {
      createBotMutation.mutate(newBot as InsertScraperBot);
    }
  };

  const handleCreateSource = () => {
    if (newSource.name && newSource.url) {
      createSourceMutation.mutate(newSource as InsertScraperSource);
    }
  };

  const getBotName = (botId: string | null) => {
    if (!botId) return "Unassigned";
    const bot = bots.find(b => b.id === botId);
    return bot?.name || "Unknown";
  };

  const getStatusBadge = (status: string) => {
    switch (status) {
      case "active":
        return <Badge className="bg-green-500/20 text-green-400 border-green-500/50"><CheckCircle2 className="w-3 h-3 mr-1" /> Active</Badge>;
      case "paused":
        return <Badge className="bg-yellow-500/20 text-yellow-400 border-yellow-500/50"><Pause className="w-3 h-3 mr-1" /> Paused</Badge>;
      case "error":
        return <Badge className="bg-red-500/20 text-red-400 border-red-500/50"><AlertCircle className="w-3 h-3 mr-1" /> Error</Badge>;
      case "new":
        return <Badge className="bg-blue-500/20 text-blue-400 border-blue-500/50"><Zap className="w-3 h-3 mr-1" /> New</Badge>;
      case "replied":
        return <Badge className="bg-purple-500/20 text-purple-400 border-purple-500/50"><MessageSquare className="w-3 h-3 mr-1" /> Replied</Badge>;
      case "ignored":
        return <Badge className="bg-neutral-500/20 text-neutral-400 border-neutral-500/50">Ignored</Badge>;
      case "converted":
        return <Badge className="bg-green-500/20 text-green-400 border-green-500/50"><Target className="w-3 h-3 mr-1" /> Converted</Badge>;
      default:
        return <Badge variant="outline">{status}</Badge>;
    }
  };

  const platformEmoji = (platform: string) => {
    switch (platform) {
      case "nextdoor": return "🏠";
      case "reddit": return "🔴";
      default: return "🌐";
    }
  };

  return (
    <DashboardLayout>
      <div className="min-h-screen bg-neutral-950 p-6">
        <div className="max-w-7xl mx-auto">
          {/* Header */}
          <div className="flex items-center justify-between mb-6">
            <div>
              <h1 className="text-2xl font-bold text-white flex items-center gap-2">
                <Bot className="w-6 h-6 text-primary" />
                Ghost Scraper
              </h1>
              <p className="text-neutral-400 text-sm mt-1">
                Lead generation through intelligent social monitoring
              </p>
            </div>
            <div className="flex items-center gap-3">
              <div className="text-right">
                <div className="text-sm text-neutral-400">Active Bots</div>
                <div className="text-xl font-bold text-white">{bots.filter(b => b.status === "active").length}</div>
              </div>
              <div className="h-10 w-px bg-neutral-800" />
              <div className="text-right">
                <div className="text-sm text-neutral-400">Leads Today</div>
                <div className="text-xl font-bold text-green-400">
                  {leads.filter(l => {
                    const today = new Date();
                    const leadDate = new Date(l.capturedAt);
                    return leadDate.toDateString() === today.toDateString();
                  }).length}
                </div>
              </div>
            </div>
          </div>

          {/* Main Tabs */}
          <Tabs value={activeTab} onValueChange={setActiveTab}>
            <TabsList className="bg-neutral-900 border border-neutral-800 mb-6">
              <TabsTrigger value="feed" className="data-[state=active]:bg-neutral-800" data-testid="tab-feed">
                <Zap className="w-4 h-4 mr-2" /> Live Feed
              </TabsTrigger>
              <TabsTrigger value="bots" className="data-[state=active]:bg-neutral-800" data-testid="tab-bots">
                <Bot className="w-4 h-4 mr-2" /> Bot Army
              </TabsTrigger>
              <TabsTrigger value="sources" className="data-[state=active]:bg-neutral-800" data-testid="tab-sources">
                <Globe className="w-4 h-4 mr-2" /> Sources
              </TabsTrigger>
              <TabsTrigger value="campaigns" className="data-[state=active]:bg-neutral-800" data-testid="tab-campaigns">
                <MessageSquare className="w-4 h-4 mr-2" /> Campaigns
              </TabsTrigger>
              <TabsTrigger value="logs" className="data-[state=active]:bg-neutral-800" data-testid="tab-logs">
                <Clock className="w-4 h-4 mr-2" /> Logs
              </TabsTrigger>
              <TabsTrigger value="factory" className="data-[state=active]:bg-neutral-800" data-testid="tab-factory">
                <Factory className="w-4 h-4 mr-2" /> Account Creator
              </TabsTrigger>
            </TabsList>

            {/* Live Feed Tab */}
            <TabsContent value="feed" className="space-y-4">
              <Card className="bg-neutral-900 border-neutral-800">
                <CardHeader className="pb-3">
                  <div className="flex items-center justify-between">
                    <CardTitle className="text-white">Captured Leads</CardTitle>
                    <Badge variant="outline" className="text-green-400 border-green-500/50">
                      {leads.length} total
                    </Badge>
                  </div>
                  <CardDescription>Real-time feed of scraped leads matching your keywords</CardDescription>
                </CardHeader>
                <CardContent>
                  {leads.length === 0 ? (
                    <div className="text-center py-12 text-neutral-500">
                      <Search className="w-12 h-12 mx-auto mb-4 opacity-50" />
                      <p>No leads captured yet</p>
                      <p className="text-sm">Configure sources and bots to start scraping</p>
                    </div>
                  ) : (
                    <Table>
                      <TableHeader>
                        <TableRow className="border-neutral-800 hover:bg-transparent">
                          <TableHead className="text-neutral-400">Time</TableHead>
                          <TableHead className="text-neutral-400">Source</TableHead>
                          <TableHead className="text-neutral-400">Author</TableHead>
                          <TableHead className="text-neutral-400">Content</TableHead>
                          <TableHead className="text-neutral-400">Keywords</TableHead>
                          <TableHead className="text-neutral-400">Intent</TableHead>
                          <TableHead className="text-neutral-400">Status</TableHead>
                          <TableHead className="text-neutral-400">Actions</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {leads.slice(0, 20).map((lead) => (
                          <TableRow key={lead.id} className="border-neutral-800" data-testid={`lead-row-${lead.id}`}>
                            <TableCell className="text-neutral-300 text-sm font-mono">
                              {format(new Date(lead.capturedAt), "HH:mm")}
                            </TableCell>
                            <TableCell className="text-neutral-300">
                              {sources.find(s => s.id === lead.sourceId)?.name || "Unknown"}
                            </TableCell>
                            <TableCell className="text-neutral-300">
                              {lead.authorName || "Anonymous"}
                            </TableCell>
                            <TableCell className="text-neutral-300 max-w-xs truncate">
                              {lead.postContent.substring(0, 80)}...
                            </TableCell>
                            <TableCell>
                              <div className="flex gap-1 flex-wrap">
                                {lead.detectedKeywords?.slice(0, 2).map((kw, i) => (
                                  <Badge key={i} variant="outline" className="text-xs">{kw}</Badge>
                                ))}
                              </div>
                            </TableCell>
                            <TableCell>
                              <div className="flex items-center gap-2">
                                <div className="w-12 h-2 bg-neutral-800 rounded-full overflow-hidden">
                                  <div 
                                    className="h-full bg-gradient-to-r from-yellow-500 to-green-500" 
                                    style={{ width: `${lead.intentScore}%` }}
                                  />
                                </div>
                                <span className="text-xs text-neutral-400">{lead.intentScore}%</span>
                              </div>
                            </TableCell>
                            <TableCell>{getStatusBadge(lead.status)}</TableCell>
                            <TableCell>
                              <div className="flex items-center gap-1">
                                <Button variant="ghost" size="icon" className="h-8 w-8" data-testid={`view-lead-${lead.id}`}>
                                  <Eye className="w-4 h-4" />
                                </Button>
                              </div>
                            </TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  )}
                </CardContent>
              </Card>
            </TabsContent>

            {/* Bot Army Tab */}
            <TabsContent value="bots" className="space-y-4">
              <Card className="bg-neutral-900 border-neutral-800">
                <CardHeader className="pb-3">
                  <div className="flex items-center justify-between">
                    <div>
                      <CardTitle className="text-white">Bot Army</CardTitle>
                      <CardDescription>Manage your bot identities and proxy pairs</CardDescription>
                    </div>
                    <Dialog open={isBotDialogOpen} onOpenChange={setIsBotDialogOpen}>
                      <DialogTrigger asChild>
                        <Button className="gap-2" data-testid="button-deploy-bot">
                          <Plus className="w-4 h-4" /> Deploy New Identity
                        </Button>
                      </DialogTrigger>
                      <DialogContent className="bg-neutral-900 border-neutral-800">
                        <DialogHeader>
                          <DialogTitle className="text-white">Deploy New Bot Identity</DialogTitle>
                        </DialogHeader>
                        <div className="space-y-4 py-4">
                          <div className="space-y-2">
                            <Label className="text-neutral-300">Bot Name</Label>
                            <Input
                              placeholder="e.g., NextdoorBot_001"
                              value={newBot.name}
                              onChange={(e) => setNewBot(prev => ({ ...prev, name: e.target.value }))}
                              className="bg-neutral-800 border-neutral-700"
                              data-testid="input-bot-name"
                            />
                          </div>
                          <div className="space-y-2">
                            <Label className="text-neutral-300">Platform</Label>
                            <Select
                              value={newBot.platform}
                              onValueChange={(value) => setNewBot(prev => ({ ...prev, platform: value }))}
                            >
                              <SelectTrigger className="bg-neutral-800 border-neutral-700" data-testid="select-platform">
                                <SelectValue />
                              </SelectTrigger>
                              <SelectContent>
                                <SelectItem value="nextdoor">🏠 Nextdoor</SelectItem>
                                <SelectItem value="reddit">🔴 Reddit</SelectItem>
                              </SelectContent>
                            </Select>
                          </div>
                          <div className="space-y-2">
                            <Label className="text-neutral-300">Username</Label>
                            <Input
                              placeholder="Platform username"
                              value={newBot.username}
                              onChange={(e) => setNewBot(prev => ({ ...prev, username: e.target.value }))}
                              className="bg-neutral-800 border-neutral-700"
                              data-testid="input-bot-username"
                            />
                          </div>
                          <div className="space-y-2">
                            <Label className="text-neutral-300">Password</Label>
                            <Input
                              type="password"
                              placeholder="Platform password"
                              value={newBot.password}
                              onChange={(e) => setNewBot(prev => ({ ...prev, password: e.target.value }))}
                              className="bg-neutral-800 border-neutral-700"
                              data-testid="input-bot-password"
                            />
                          </div>
                          <div className="space-y-2">
                            <Label className="text-neutral-300">Proxy String</Label>
                            <Input
                              placeholder="http://user:pass@host:port"
                              value={newBot.proxyString}
                              onChange={(e) => setNewBot(prev => ({ ...prev, proxyString: e.target.value }))}
                              className="bg-neutral-800 border-neutral-700 font-mono text-sm"
                              data-testid="input-bot-proxy"
                            />
                            <p className="text-xs text-neutral-500">Webshare static residential format</p>
                          </div>
                        </div>
                        <DialogFooter>
                          <Button variant="outline" onClick={() => setIsBotDialogOpen(false)}>Cancel</Button>
                          <Button onClick={handleCreateBot} disabled={createBotMutation.isPending} data-testid="button-save-bot">
                            {createBotMutation.isPending ? "Deploying..." : "Deploy Bot"}
                          </Button>
                        </DialogFooter>
                      </DialogContent>
                    </Dialog>
                  </div>
                </CardHeader>
                <CardContent>
                  {bots.length === 0 ? (
                    <div className="text-center py-12 text-neutral-500">
                      <Bot className="w-12 h-12 mx-auto mb-4 opacity-50" />
                      <p>No bots deployed</p>
                      <p className="text-sm">Deploy your first bot identity to start scraping</p>
                    </div>
                  ) : (
                    <Table>
                      <TableHeader>
                        <TableRow className="border-neutral-800 hover:bg-transparent">
                          <TableHead className="text-neutral-400">Name</TableHead>
                          <TableHead className="text-neutral-400">Platform</TableHead>
                          <TableHead className="text-neutral-400">Username</TableHead>
                          <TableHead className="text-neutral-400">Proxy</TableHead>
                          <TableHead className="text-neutral-400">Status</TableHead>
                          <TableHead className="text-neutral-400">Last Active</TableHead>
                          <TableHead className="text-neutral-400">Actions</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {bots.map((bot) => (
                          <TableRow key={bot.id} className="border-neutral-800" data-testid={`bot-row-${bot.id}`}>
                            <TableCell className="text-white font-medium">{bot.name}</TableCell>
                            <TableCell>
                              <span className="text-lg">{platformEmoji(bot.platform)}</span>
                              <span className="ml-2 text-neutral-300 capitalize">{bot.platform}</span>
                            </TableCell>
                            <TableCell className="text-neutral-300 font-mono text-sm">{bot.username}</TableCell>
                            <TableCell className="text-neutral-500 font-mono text-xs max-w-32 truncate">
                              {bot.proxyString.replace(/\/\/.*?@/, "//*****@")}
                            </TableCell>
                            <TableCell>{getStatusBadge(bot.status)}</TableCell>
                            <TableCell className="text-neutral-400 text-sm">
                              {bot.lastActiveAt ? format(new Date(bot.lastActiveAt), "MMM d, HH:mm") : "Never"}
                            </TableCell>
                            <TableCell>
                              <div className="flex items-center gap-1">
                                <Button
                                  variant="ghost"
                                  size="icon"
                                  className="h-8 w-8 text-green-400 hover:text-green-300"
                                  onClick={() => {
                                    setLoggingInBotId(bot.id);
                                    loginBotMutation.mutate(bot.id);
                                  }}
                                  disabled={loggingInBotId === bot.id}
                                  title="Login to platform"
                                  data-testid={`login-bot-${bot.id}`}
                                >
                                  {loggingInBotId === bot.id ? (
                                    <Loader2 className="w-4 h-4 animate-spin" />
                                  ) : (
                                    <Play className="w-4 h-4" />
                                  )}
                                </Button>
                                <Button
                                  variant="ghost"
                                  size="icon"
                                  className="h-8 w-8"
                                  onClick={() => updateBotMutation.mutate({
                                    id: bot.id,
                                    updates: { status: bot.status === "active" ? "paused" : "active" }
                                  })}
                                  data-testid={`toggle-bot-${bot.id}`}
                                >
                                  {bot.status === "active" ? <Pause className="w-4 h-4" /> : <CheckCircle2 className="w-4 h-4" />}
                                </Button>
                                <Button
                                  variant="ghost"
                                  size="icon"
                                  className="h-8 w-8 text-red-400 hover:text-red-300"
                                  onClick={() => setBotToDelete(bot)}
                                  data-testid={`delete-bot-${bot.id}`}
                                >
                                  <Trash2 className="w-4 h-4" />
                                </Button>
                              </div>
                            </TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  )}
                </CardContent>
              </Card>
            </TabsContent>

            {/* Sources Tab */}
            <TabsContent value="sources" className="space-y-4">
              <Card className="bg-neutral-900 border-neutral-800">
                <CardHeader className="pb-3">
                  <div className="flex items-center justify-between">
                    <div>
                      <CardTitle className="text-white">Monitored Sources</CardTitle>
                      <CardDescription>URLs and feeds being scraped for leads</CardDescription>
                    </div>
                    <Dialog open={isSourceDialogOpen} onOpenChange={setIsSourceDialogOpen}>
                      <DialogTrigger asChild>
                        <Button className="gap-2" data-testid="button-add-source">
                          <Plus className="w-4 h-4" /> Add Source
                        </Button>
                      </DialogTrigger>
                      <DialogContent className="bg-neutral-900 border-neutral-800">
                        <DialogHeader>
                          <DialogTitle className="text-white">Add New Source</DialogTitle>
                        </DialogHeader>
                        <div className="space-y-4 py-4">
                          <div className="space-y-2">
                            <Label className="text-neutral-300">Source Name</Label>
                            <Input
                              placeholder="e.g., Denver Handyman Requests"
                              value={newSource.name}
                              onChange={(e) => setNewSource(prev => ({ ...prev, name: e.target.value }))}
                              className="bg-neutral-800 border-neutral-700"
                              data-testid="input-source-name"
                            />
                          </div>
                          <div className="grid grid-cols-2 gap-4">
                            <div className="space-y-2">
                              <Label className="text-neutral-300">Platform</Label>
                              <Select
                                value={newSource.platform}
                                onValueChange={(value) => setNewSource(prev => ({ ...prev, platform: value }))}
                              >
                                <SelectTrigger className="bg-neutral-800 border-neutral-700" data-testid="select-source-platform">
                                  <SelectValue />
                                </SelectTrigger>
                                <SelectContent>
                                  <SelectItem value="nextdoor">🏠 Nextdoor</SelectItem>
                                  <SelectItem value="reddit">🔴 Reddit</SelectItem>
                                </SelectContent>
                              </Select>
                            </div>
                            <div className="space-y-2">
                              <Label className="text-neutral-300">Source Type</Label>
                              <Select
                                value={newSource.sourceType}
                                onValueChange={(value) => setNewSource(prev => ({ ...prev, sourceType: value }))}
                              >
                                <SelectTrigger className="bg-neutral-800 border-neutral-700" data-testid="select-source-type">
                                  <SelectValue />
                                </SelectTrigger>
                                <SelectContent>
                                  <SelectItem value="feed">Feed</SelectItem>
                                  <SelectItem value="group">Group</SelectItem>
                                  <SelectItem value="subreddit">Subreddit</SelectItem>
                                </SelectContent>
                              </Select>
                            </div>
                          </div>
                          <div className="space-y-2">
                            <Label className="text-neutral-300">
                              {newSource.platform === 'reddit' ? 'Subreddit' : 'URL'}
                            </Label>
                            <Input
                              placeholder={newSource.platform === 'reddit' ? 'e.g., Miami or HomeImprovement' : 'https://nextdoor.com/neighborhood/...'}
                              value={newSource.url}
                              onChange={(e) => setNewSource(prev => ({ ...prev, url: e.target.value }))}
                              className="bg-neutral-800 border-neutral-700 font-mono text-sm"
                              data-testid="input-source-url"
                            />
                            {newSource.platform === 'reddit' && (
                              <p className="text-xs text-neutral-500">Enter subreddit name without r/ prefix</p>
                            )}
                          </div>
                          {newSource.platform !== 'reddit' && (
                            <div className="space-y-2">
                              <Label className="text-neutral-300">Assign Bot</Label>
                              <Select
                                value={newSource.botId || "unassigned"}
                                onValueChange={(value) => setNewSource(prev => ({ ...prev, botId: value === "unassigned" ? null : value }))}
                              >
                                <SelectTrigger className="bg-neutral-800 border-neutral-700" data-testid="select-source-bot">
                                  <SelectValue placeholder="Select a bot..." />
                                </SelectTrigger>
                                <SelectContent>
                                  <SelectItem value="unassigned">Unassigned</SelectItem>
                                  {bots.filter(b => b.status === "active").map(bot => (
                                    <SelectItem key={bot.id} value={bot.id}>
                                      {platformEmoji(bot.platform)} {bot.name}
                                    </SelectItem>
                                  ))}
                                </SelectContent>
                              </Select>
                            </div>
                          )}
                          <div className="space-y-2">
                            <Label className="text-neutral-300">Keywords (trigger words)</Label>
                            <div className="flex gap-2">
                              <Input
                                placeholder="Add keyword..."
                                value={keywordInput}
                                onChange={(e) => setKeywordInput(e.target.value)}
                                onKeyDown={(e) => e.key === "Enter" && (e.preventDefault(), handleAddKeyword())}
                                className="bg-neutral-800 border-neutral-700"
                                data-testid="input-keyword"
                              />
                              <Button type="button" variant="outline" onClick={handleAddKeyword} data-testid="button-add-keyword">
                                Add
                              </Button>
                            </div>
                            <div className="flex flex-wrap gap-2 mt-2">
                              {newSource.keywords?.map((keyword, i) => (
                                <Badge key={i} variant="secondary" className="bg-neutral-800 gap-1" data-testid={`keyword-chip-${i}`}>
                                  {keyword}
                                  <button onClick={() => handleRemoveKeyword(keyword)} className="hover:text-red-400">
                                    <X className="w-3 h-3" />
                                  </button>
                                </Badge>
                              ))}
                            </div>
                          </div>
                        </div>
                        <DialogFooter>
                          <Button variant="outline" onClick={() => setIsSourceDialogOpen(false)}>Cancel</Button>
                          <Button onClick={handleCreateSource} disabled={createSourceMutation.isPending} data-testid="button-save-source">
                            {createSourceMutation.isPending ? "Adding..." : "Add Source"}
                          </Button>
                        </DialogFooter>
                      </DialogContent>
                    </Dialog>
                  </div>
                </CardHeader>
                <CardContent>
                  {sources.length === 0 ? (
                    <div className="text-center py-12 text-neutral-500">
                      <Globe className="w-12 h-12 mx-auto mb-4 opacity-50" />
                      <p>No sources configured</p>
                      <p className="text-sm">Add sources to start monitoring for leads</p>
                    </div>
                  ) : (
                    <Table>
                      <TableHeader>
                        <TableRow className="border-neutral-800 hover:bg-transparent">
                          <TableHead className="text-neutral-400">Name</TableHead>
                          <TableHead className="text-neutral-400">Platform</TableHead>
                          <TableHead className="text-neutral-400">Type</TableHead>
                          <TableHead className="text-neutral-400">Keywords</TableHead>
                          <TableHead className="text-neutral-400">Assigned Bot</TableHead>
                          <TableHead className="text-neutral-400">Status</TableHead>
                          <TableHead className="text-neutral-400">Last Scraped</TableHead>
                          <TableHead className="text-neutral-400">Actions</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {sources.map((source) => (
                          <TableRow key={source.id} className="border-neutral-800" data-testid={`source-row-${source.id}`}>
                            <TableCell className="text-white font-medium">{source.name}</TableCell>
                            <TableCell>
                              <span className="text-lg">{platformEmoji(source.platform)}</span>
                              <span className="ml-2 text-neutral-300 capitalize">{source.platform}</span>
                            </TableCell>
                            <TableCell className="text-neutral-300 capitalize">{source.sourceType}</TableCell>
                            <TableCell>
                              <div className="flex gap-1 flex-wrap max-w-48">
                                {source.keywords?.slice(0, 3).map((kw, i) => (
                                  <Badge key={i} variant="outline" className="text-xs">{kw}</Badge>
                                ))}
                                {(source.keywords?.length || 0) > 3 && (
                                  <Badge variant="outline" className="text-xs">+{source.keywords!.length - 3}</Badge>
                                )}
                              </div>
                            </TableCell>
                            <TableCell className="text-neutral-300">{getBotName(source.botId)}</TableCell>
                            <TableCell>
                              {source.isActive 
                                ? <Badge className="bg-green-500/20 text-green-400 border-green-500/50">Active</Badge>
                                : <Badge variant="outline" className="text-neutral-500">Inactive</Badge>
                              }
                            </TableCell>
                            <TableCell className="text-neutral-400 text-sm">
                              {source.lastScrapedAt ? format(new Date(source.lastScrapedAt), "MMM d, HH:mm") : "Never"}
                            </TableCell>
                            <TableCell>
                              <div className="flex items-center gap-1">
                                <Button
                                  variant="ghost"
                                  size="icon"
                                  className="h-8 w-8 text-blue-400 hover:text-blue-300"
                                  onClick={() => {
                                    setScanningSourceId(source.id);
                                    scanSourceMutation.mutate(source.id);
                                  }}
                                  disabled={(source.platform !== 'reddit' && !source.botId) || scanningSourceId === source.id}
                                  title={source.platform === 'reddit' ? "Scan subreddit" : (source.botId ? "Scan now" : "Assign a bot first")}
                                  data-testid={`scan-source-${source.id}`}
                                >
                                  {scanningSourceId === source.id ? (
                                    <Loader2 className="w-4 h-4 animate-spin" />
                                  ) : (
                                    <Search className="w-4 h-4" />
                                  )}
                                </Button>
                                <Button
                                  variant="ghost"
                                  size="icon"
                                  className="h-8 w-8 text-red-400 hover:text-red-300"
                                  onClick={() => setSourceToDelete(source)}
                                  data-testid={`delete-source-${source.id}`}
                                >
                                  <Trash2 className="w-4 h-4" />
                                </Button>
                              </div>
                            </TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  )}
                </CardContent>
              </Card>
            </TabsContent>

            {/* Campaigns Tab */}
            <TabsContent value="campaigns" className="space-y-4">
              <Card className="bg-neutral-900 border-neutral-800">
                <CardHeader>
                  <CardTitle className="text-white">Response Campaigns</CardTitle>
                  <CardDescription>Automated message flows for engaging leads</CardDescription>
                </CardHeader>
                <CardContent>
                  <div className="text-center py-12 text-neutral-500">
                    <MessageSquare className="w-12 h-12 mx-auto mb-4 opacity-50" />
                    <p>Campaign builder coming in Phase 2</p>
                    <p className="text-sm">Define automated reply sequences with tone control</p>
                  </div>
                </CardContent>
              </Card>
            </TabsContent>

            {/* Logs Tab */}
            <TabsContent value="logs" className="space-y-4">
              <Card className="bg-neutral-900 border-neutral-800">
                <CardHeader>
                  <CardTitle className="text-white">Message Logs</CardTitle>
                  <CardDescription>Audit trail of all sent messages</CardDescription>
                </CardHeader>
                <CardContent>
                  {logs.length === 0 ? (
                    <div className="text-center py-12 text-neutral-500">
                      <Clock className="w-12 h-12 mx-auto mb-4 opacity-50" />
                      <p>No messages sent yet</p>
                    </div>
                  ) : (
                    <Table>
                      <TableHeader>
                        <TableRow className="border-neutral-800 hover:bg-transparent">
                          <TableHead className="text-neutral-400">Time</TableHead>
                          <TableHead className="text-neutral-400">Bot</TableHead>
                          <TableHead className="text-neutral-400">Message</TableHead>
                          <TableHead className="text-neutral-400">Status</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {logs.slice(0, 50).map((log) => (
                          <TableRow key={log.id} className="border-neutral-800" data-testid={`log-row-${log.id}`}>
                            <TableCell className="text-neutral-300 font-mono text-sm">
                              {format(new Date(log.sentAt), "MMM d, HH:mm:ss")}
                            </TableCell>
                            <TableCell className="text-neutral-300">
                              {bots.find(b => b.id === log.botId)?.name || "Unknown"}
                            </TableCell>
                            <TableCell className="text-neutral-300 max-w-md truncate">
                              {log.messageSent}
                            </TableCell>
                            <TableCell>{getStatusBadge(log.status)}</TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  )}
                </CardContent>
              </Card>
            </TabsContent>

            {/* Account Creator Tab */}
            <TabsContent value="factory" className="space-y-4">
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                {/* Factory Form */}
                <Card className="bg-neutral-900 border-neutral-800">
                  <CardHeader>
                    <CardTitle className="text-white flex items-center gap-2">
                      <Factory className="w-5 h-5 text-purple-400" />
                      Account Factory
                    </CardTitle>
                    <CardDescription>
                      Create verified Nextdoor accounts with TextVerified SMS verification
                    </CardDescription>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    {/* API Key and Base Email - Always visible */}
                    <div className="grid grid-cols-2 gap-3">
                      <div className="space-y-2">
                        <Label className="text-neutral-300">
                          TextVerified API Key
                          {factoryConfig?.hasApiKey && (
                            <Badge variant="outline" className="ml-2 text-xs text-green-400 border-green-600">
                              Saved
                            </Badge>
                          )}
                        </Label>
                        <Input
                          type="password"
                          placeholder={factoryConfig?.hasApiKey ? "Using saved key (leave blank)" : "Bearer your_api_key"}
                          value={factoryForm.textVerifiedApiKey}
                          onChange={(e) => setFactoryForm({ ...factoryForm, textVerifiedApiKey: e.target.value })}
                          className="bg-neutral-800 border-neutral-700"
                          data-testid="input-textverified-key"
                        />
                      </div>
                      <div className="space-y-2">
                        <Label className="text-neutral-300">Base Email (Gmail)</Label>
                        <Input
                          type="email"
                          placeholder="nextdoormember@gmail.com"
                          value={factoryForm.baseEmail}
                          onChange={(e) => setFactoryForm({ ...factoryForm, baseEmail: e.target.value })}
                          className="bg-neutral-800 border-neutral-700"
                          data-testid="input-base-email"
                        />
                      </div>
                    </div>

                    {/* Training Mode Toggle */}
                    <div className="flex items-center justify-between p-3 bg-neutral-800 rounded border border-neutral-700">
                      <div>
                        <div className="text-sm font-medium text-neutral-300">Training Mode</div>
                        <div className="text-xs text-neutral-500">Run browser visible in VNC with screenshots at each step</div>
                      </div>
                      <Button
                        variant={factoryForm.trainingMode ? "default" : "outline"}
                        size="sm"
                        onClick={() => setFactoryForm({ ...factoryForm, trainingMode: !factoryForm.trainingMode, learningMode: false })}
                        className={factoryForm.trainingMode ? "bg-yellow-600 hover:bg-yellow-700" : "border-neutral-600 text-neutral-400"}
                        data-testid="button-training-mode"
                      >
                        <Eye className="w-4 h-4 mr-1" />
                        {factoryForm.trainingMode ? "ON" : "OFF"}
                      </Button>
                    </div>
                    
                    {/* Learning Mode Toggle */}
                    <div className="flex items-center justify-between p-3 bg-neutral-800 rounded border border-blue-700">
                      <div>
                        <div className="text-sm font-medium text-blue-300">Learning Mode (Interactive)</div>
                        <div className="text-xs text-neutral-400">Opens browser in VNC - you fill out the form manually to teach it the correct fields</div>
                      </div>
                      <Button
                        variant={factoryForm.learningMode ? "default" : "outline"}
                        size="sm"
                        onClick={() => setFactoryForm({ ...factoryForm, learningMode: !factoryForm.learningMode, trainingMode: false })}
                        className={factoryForm.learningMode ? "bg-blue-600 hover:bg-blue-700" : "border-neutral-600 text-neutral-400"}
                        data-testid="button-learning-mode"
                      >
                        <GraduationCap className="w-4 h-4 mr-1" />
                        {factoryForm.learningMode ? "ON" : "OFF"}
                      </Button>
                    </div>

                    {/* Mode Toggle */}
                    <div className="flex gap-2 border-b border-neutral-700 pb-2">
                      <Button
                        variant={factoryMode === "single" ? "default" : "ghost"}
                        size="sm"
                        onClick={() => setFactoryMode("single")}
                        className={factoryMode === "single" ? "bg-purple-600" : "text-neutral-400"}
                      >
                        Single Bot
                      </Button>
                      <Button
                        variant={factoryMode === "bulk" ? "default" : "ghost"}
                        size="sm"
                        onClick={() => setFactoryMode("bulk")}
                        className={factoryMode === "bulk" ? "bg-purple-600" : "text-neutral-400"}
                      >
                        Bulk Import
                      </Button>
                    </div>

                    {factoryMode === "single" ? (
                      <>
                        {/* Single Bot Creation */}
                        <div className="grid grid-cols-2 gap-3">
                          <div className="space-y-2">
                            <Label className="text-neutral-300">First Name</Label>
                            <Input
                              placeholder="Jason"
                              value={factoryForm.firstName}
                              onChange={(e) => setFactoryForm({ ...factoryForm, firstName: e.target.value })}
                              className="bg-neutral-800 border-neutral-700"
                              data-testid="input-first-name"
                            />
                          </div>
                          <div className="space-y-2">
                            <Label className="text-neutral-300">Last Name</Label>
                            <Input
                              placeholder="Smith"
                              value={factoryForm.lastName}
                              onChange={(e) => setFactoryForm({ ...factoryForm, lastName: e.target.value })}
                              className="bg-neutral-800 border-neutral-700"
                              data-testid="input-last-name"
                            />
                          </div>
                        </div>

                        {/* Auto-generated email preview */}
                        {factoryForm.firstName && factoryForm.baseEmail && (
                          <div className="p-2 bg-neutral-800 rounded border border-neutral-700">
                            <p className="text-xs text-neutral-400">Generated Email:</p>
                            <p className="text-sm text-purple-400 font-mono">
                              {factoryForm.baseEmail.replace("@", `+${factoryForm.firstName.toLowerCase()}@`)}
                            </p>
                          </div>
                        )}

                        <div className="space-y-2">
                          <Label className="text-neutral-300">Address</Label>
                          <Input
                            placeholder="123 Main St"
                            value={factoryForm.address}
                            onChange={(e) => setFactoryForm({ ...factoryForm, address: e.target.value })}
                            className="bg-neutral-800 border-neutral-700"
                            data-testid="input-address"
                          />
                        </div>

                        <div className="grid grid-cols-3 gap-3">
                          <div className="space-y-2">
                            <Label className="text-neutral-300">City</Label>
                            <Input
                              placeholder="Los Angeles"
                              value={factoryForm.city}
                              onChange={(e) => setFactoryForm({ ...factoryForm, city: e.target.value })}
                              className="bg-neutral-800 border-neutral-700"
                              data-testid="input-city"
                            />
                          </div>
                          <div className="space-y-2">
                            <Label className="text-neutral-300">State</Label>
                            <Input
                              placeholder="CA"
                              value={factoryForm.state}
                              onChange={(e) => setFactoryForm({ ...factoryForm, state: e.target.value })}
                              className="bg-neutral-800 border-neutral-700"
                              data-testid="input-state"
                            />
                          </div>
                          <div className="space-y-2">
                            <Label className="text-neutral-300">ZIP</Label>
                            <Input
                              placeholder="90001"
                              value={factoryForm.zipCode}
                              onChange={(e) => setFactoryForm({ ...factoryForm, zipCode: e.target.value })}
                              className="bg-neutral-800 border-neutral-700"
                              data-testid="input-zip"
                            />
                          </div>
                        </div>

                        <div className="space-y-2">
                          <Label className="text-neutral-300">Proxy (Webshare format)</Label>
                          <Input
                            placeholder="http://user:pass@host:port"
                            value={factoryForm.proxy}
                            onChange={(e) => setFactoryForm({ ...factoryForm, proxy: e.target.value })}
                            className="bg-neutral-800 border-neutral-700 font-mono text-sm"
                            data-testid="input-proxy"
                          />
                        </div>

                        <div className="space-y-2">
                          <Label className="text-neutral-300">Password (optional - auto-generated if empty)</Label>
                          <Input
                            type="text"
                            placeholder="Leave empty for auto-generate"
                            value={factoryForm.password}
                            onChange={(e) => setFactoryForm({ ...factoryForm, password: e.target.value })}
                            className="bg-neutral-800 border-neutral-700"
                            data-testid="input-password"
                          />
                        </div>

                        <Button
                          onClick={() => startFactoryMutation.mutate({
                            mode: "single",
                            textVerifiedApiKey: factoryForm.textVerifiedApiKey,
                            baseEmail: factoryForm.baseEmail,
                            bots: [{
                              firstName: factoryForm.firstName,
                              lastName: factoryForm.lastName,
                              proxy: factoryForm.proxy,
                              password: factoryForm.password,
                              address: factoryForm.address,
                              city: factoryForm.city,
                              state: factoryForm.state,
                              zipCode: factoryForm.zipCode
                            }],
                            trainingMode: factoryForm.trainingMode,
                            learningMode: factoryForm.learningMode
                          })}
                          disabled={(!factoryForm.textVerifiedApiKey && !factoryConfig?.hasApiKey) || !factoryForm.baseEmail || !factoryForm.firstName || !factoryForm.lastName || !factoryForm.proxy || !factoryForm.address || startFactoryMutation.isPending}
                          className="w-full bg-purple-600 hover:bg-purple-700"
                          data-testid="button-create-bot"
                        >
                          {startFactoryMutation.isPending ? (
                            <>
                              <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                              Creating...
                            </>
                          ) : (
                            <>
                              <Play className="w-4 h-4 mr-2" />
                              Create Bot
                            </>
                          )}
                        </Button>
                      </>
                    ) : (
                      <>
                        {/* Bulk Import */}
                        <div className="space-y-2">
                          <Label className="text-neutral-300">Bulk Bot Data (CSV format)</Label>
                          <Textarea
                            placeholder="firstName,lastName,address,city,state,zip,proxy,password&#10;Jason,Smith,123 Main St,Los Angeles,CA,90001,http://user:pass@host:port,&#10;Sarah,Johnson,456 Oak Ave,San Diego,CA,92101,http://user:pass@host:port,"
                            value={factoryForm.bulkData}
                            onChange={(e) => setFactoryForm({ ...factoryForm, bulkData: e.target.value })}
                            className="bg-neutral-800 border-neutral-700 min-h-[200px] font-mono text-sm"
                            data-testid="textarea-bulk-data"
                          />
                          <p className="text-xs text-neutral-500">
                            Format: firstName,lastName,address,city,state,zip,proxy,password (password optional)
                          </p>
                        </div>

                        <Button
                          onClick={() => {
                            const lines = factoryForm.bulkData.split("\n").filter(l => l.trim() && !l.startsWith("firstName"));
                            const bots = lines.map(line => {
                              const [firstName, lastName, address, city, state, zipCode, proxy, password] = line.split(",").map(s => s.trim());
                              return { firstName, lastName, address, city, state, zipCode, proxy, password: password || "" };
                            }).filter(b => b.firstName && b.lastName && b.proxy);
                            
                            if (bots.length === 0) {
                              toast({ title: "Error", description: "No valid bot data found", variant: "destructive" });
                              return;
                            }
                            
                            startFactoryMutation.mutate({
                              mode: "bulk",
                              textVerifiedApiKey: factoryForm.textVerifiedApiKey,
                              baseEmail: factoryForm.baseEmail,
                              bots,
                              trainingMode: factoryForm.trainingMode,
                              learningMode: factoryForm.learningMode
                            });
                          }}
                          disabled={(!factoryForm.textVerifiedApiKey && !factoryConfig?.hasApiKey) || !factoryForm.baseEmail || !factoryForm.bulkData.trim() || startFactoryMutation.isPending}
                          className="w-full bg-purple-600 hover:bg-purple-700"
                          data-testid="button-bulk-import"
                        >
                          {startFactoryMutation.isPending ? (
                            <>
                              <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                              Importing...
                            </>
                          ) : (
                            <>
                              <Play className="w-4 h-4 mr-2" />
                              Import & Start Factory
                            </>
                          )}
                        </Button>
                      </>
                    )}
                  </CardContent>
                </Card>

                {/* Factory Jobs */}
                <Card className="bg-neutral-900 border-neutral-800">
                  <CardHeader>
                    <div className="flex items-center justify-between">
                      <CardTitle className="text-white">Job Queue</CardTitle>
                      <Badge variant="outline" className="text-purple-400 border-purple-500/50">
                        {factoryJobs.length} jobs
                      </Badge>
                    </div>
                    <CardDescription>Account creation status and progress</CardDescription>
                  </CardHeader>
                  <CardContent>
                    {factoryJobs.length === 0 ? (
                      <div className="text-center py-8 text-neutral-500">
                        <Factory className="w-12 h-12 mx-auto mb-3 opacity-50" />
                        <p>No jobs in queue</p>
                        <p className="text-sm">Start the factory to create accounts</p>
                      </div>
                    ) : (
                      <div className="space-y-3 max-h-[400px] overflow-y-auto">
                        {factoryJobs.map((job) => (
                          <div
                            key={job.id}
                            className="p-3 bg-neutral-800 rounded-lg border border-neutral-700"
                          >
                            <div className="flex items-center justify-between mb-2">
                              <div className="flex items-center gap-2">
                                <span className="font-medium text-white">
                                  {job.firstName} {job.lastName}
                                </span>
                                <Badge
                                  variant="outline"
                                  className={
                                    job.status === "completed" ? "text-green-400 border-green-500/50" :
                                    job.status === "failed" ? "text-red-400 border-red-500/50" :
                                    job.status === "in_progress" ? "text-blue-400 border-blue-500/50" :
                                    job.status === "verifying" ? "text-yellow-400 border-yellow-500/50" :
                                    "text-neutral-400 border-neutral-500/50"
                                  }
                                >
                                  {job.status}
                                </Badge>
                                {(job.status === "in_progress" || job.status === "verifying") && job.currentStep && (
                                  <Badge variant="outline" className="text-purple-400 border-purple-500/50">
                                    {job.currentStep === "launching" ? "🚀 Launching browser" :
                                     job.currentStep === "step1_email" ? "📧 Step 1: Email & Password" :
                                     job.currentStep === "step2_name" ? "👤 Step 2: Name" :
                                     job.currentStep === "step3_address" ? "🏠 Step 3: Address" :
                                     job.currentStep === "step4_phone" ? "📱 Step 4: Phone Verify" :
                                     job.currentStep}
                                  </Badge>
                                )}
                              </div>
                              <div className="flex items-center gap-1">
                                {job.status === "failed" && (
                                  <Button
                                    variant="ghost"
                                    size="sm"
                                    onClick={() => retryFactoryJobMutation.mutate(job.id)}
                                    disabled={retryFactoryJobMutation.isPending}
                                    className="text-neutral-400 hover:text-blue-400"
                                    title="Retry"
                                  >
                                    <RefreshCw className={`w-4 h-4 ${retryFactoryJobMutation.isPending ? 'animate-spin' : ''}`} />
                                  </Button>
                                )}
                                <Button
                                  variant="ghost"
                                  size="sm"
                                  onClick={() => deleteFactoryJobMutation.mutate(job.id)}
                                  className="text-neutral-400 hover:text-red-400"
                                  title="Delete"
                                >
                                  <Trash2 className="w-4 h-4" />
                                </Button>
                              </div>
                            </div>
                            <div className="text-xs text-neutral-500 space-y-1">
                              <div><span className="text-neutral-400">Email:</span> {job.generatedEmail}</div>
                              <div><span className="text-neutral-400">Proxy:</span> {job.proxyString.substring(0, 40)}...</div>
                              {job.phoneNumber && <div><span className="text-neutral-400">Phone:</span> {job.phoneNumber}</div>}
                              {job.errorMessage && <div className="text-red-400">{job.errorMessage}</div>}
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </CardContent>
                </Card>
              </div>
            </TabsContent>
          </Tabs>
        </div>
      </div>

      {/* Delete Bot Dialog */}
      <AlertDialog open={!!botToDelete} onOpenChange={() => setBotToDelete(null)}>
        <AlertDialogContent className="bg-neutral-900 border-neutral-800">
          <AlertDialogHeader>
            <AlertDialogTitle className="text-white">Delete Bot</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to delete "{botToDelete?.name}"? This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              className="bg-red-500 hover:bg-red-600"
              onClick={() => botToDelete && deleteBotMutation.mutate(botToDelete.id)}
              data-testid="confirm-delete-bot"
            >
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Delete Source Dialog */}
      <AlertDialog open={!!sourceToDelete} onOpenChange={() => setSourceToDelete(null)}>
        <AlertDialogContent className="bg-neutral-900 border-neutral-800">
          <AlertDialogHeader>
            <AlertDialogTitle className="text-white">Delete Source</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to delete "{sourceToDelete?.name}"? This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              className="bg-red-500 hover:bg-red-600"
              onClick={() => sourceToDelete && deleteSourceMutation.mutate(sourceToDelete.id)}
              data-testid="confirm-delete-source"
            >
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </DashboardLayout>
  );
}
