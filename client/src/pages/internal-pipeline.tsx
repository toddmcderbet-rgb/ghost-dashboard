import { useState, useRef } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useLocation } from "wouter";
import { 
  ArrowLeft, 
  Phone, 
  Clock, 
  Play, 
  Pause, 
  Trash2, 
  MessageSquare, 
  Settings,
  GripVertical,
  ChevronRight,
  User,
  DollarSign,
  MapPin,
  Loader2,
  Plus,
  RefreshCw,
  AlertCircle
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/hooks/use-toast";
import { format, formatDistanceToNow } from "date-fns";

type InternalLead = {
  id: string;
  fullName: string;
  firstName: string | null;
  lastName: string | null;
  phone: string;
  revenueRange: string | null;
  serviceType: string | null;
  timezone: string | null;
  sourcePage: string | null;
  submissionId: string | null;
  stage: string;
  timerStatus: string;
  stageEnteredAt: string;
  nextFireAt: string | null;
  lastSentAt: string | null;
  lastSentStage: string | null;
  isSending: boolean;
  meetingScheduledAtET: string | null;
  meetingLink: string | null;
  meetingSetAt: string | null;
  meetingAutomationStatus: string | null;
  createdAt: string;
  updatedAt: string;
};

type MessageLog = {
  id: string;
  leadId: string;
  stage: string;
  messageBody: string;
  phone: string;
  status: string;
  webhookStatusCode: number | null;
  webhookResponse: string | null;
  errorMessage: string | null;
  createdAt: string;
};

type SmsTemplate = {
  id: string;
  stage: string;
  template: string;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
};

type PipelineSetting = {
  id: string;
  key: string;
  value: string;
  description: string | null;
  createdAt: string;
  updatedAt: string;
};

const MEETING_TEMPLATE_STAGES: Record<string, { label: string; color: string }> = {
  MEETING_CONFIRMATION: { label: "Meeting Confirmation", color: "bg-cyan-500" },
  MEETING_DAY_REMINDER: { label: "Meeting Day Reminder", color: "bg-cyan-400" },
  MEETING_ONE_HOUR: { label: "One Hour Reminder", color: "bg-cyan-400" },
  MEETING_FIVE_MIN: { label: "Five Minute Reminder", color: "bg-cyan-400" },
};

const STAGE_CONFIG: Record<string, { label: string; color: string; description: string; group: "sequence" | "pause" | "meeting" }> = {
  OPT_IN: { label: "Opt In", color: "bg-blue-500", description: "Just submitted", group: "sequence" },
  FOLLOW_UP_1: { label: "Follow Up 1", color: "bg-purple-500", description: "30s after opt-in", group: "sequence" },
  FOLLOW_UP_2: { label: "Follow Up 2", color: "bg-purple-400", description: "+25 hours", group: "sequence" },
  FOLLOW_UP_3: { label: "Follow Up 3", color: "bg-purple-300", description: "+47 hours", group: "sequence" },
  FOLLOW_UP_4: { label: "Follow Up 4", color: "bg-orange-400", description: "+23 hours", group: "sequence" },
  FOLLOW_UP_5: { label: "Follow Up 5", color: "bg-orange-500", description: "+24 hours", group: "sequence" },
  FINAL_FOLLOW_UP: { label: "Final Follow Up", color: "bg-red-400", description: "+30 days", group: "sequence" },
  COLD_LEAD: { label: "Cold Lead", color: "bg-gray-500", description: "Sequence complete", group: "sequence" },
  MANUAL_FOLLOW_UP: { label: "Manual Follow Up", color: "bg-yellow-500", description: "Paused - manual action", group: "pause" },
  PRIORITY_LEAD: { label: "Priority Lead", color: "bg-green-500", description: "Paused - high priority", group: "pause" },
  CLOSED: { label: "Closed", color: "bg-neutral-600", description: "Deal closed", group: "pause" },
  MEETING_SCHEDULED: { label: "Meeting Scheduled", color: "bg-cyan-500", description: "Awaiting confirmation SMS", group: "meeting" },
  MEETING_CONFIRMATION_SENT: { label: "Confirmation Sent", color: "bg-cyan-400", description: "Confirmation sent, awaiting day-of", group: "meeting" },
  MEETING_DAY_REMINDER_SENT: { label: "Day-Of Reminder", color: "bg-teal-400", description: "Day-of reminder sent", group: "meeting" },
  MEETING_1HR_REMINDER_SENT: { label: "1-Hour Reminder", color: "bg-teal-500", description: "1-hour reminder sent", group: "meeting" },
  MEETING_5MIN_REMINDER_SENT: { label: "5-Min Reminder", color: "bg-emerald-500", description: "5-min reminder sent", group: "meeting" },
  MEETING_COMPLETED: { label: "Meeting Completed", color: "bg-emerald-600", description: "Meeting time passed", group: "meeting" },
};

const SEQUENCE_STAGES = ["OPT_IN", "FOLLOW_UP_1", "FOLLOW_UP_2", "FOLLOW_UP_3", "FOLLOW_UP_4", "FOLLOW_UP_5", "FINAL_FOLLOW_UP", "COLD_LEAD"];
const PAUSE_STAGES = ["MANUAL_FOLLOW_UP", "PRIORITY_LEAD", "CLOSED"];
const MEETING_STAGES = ["MEETING_SCHEDULED", "MEETING_CONFIRMATION_SENT", "MEETING_DAY_REMINDER_SENT", "MEETING_1HR_REMINDER_SENT", "MEETING_5MIN_REMINDER_SENT", "MEETING_COMPLETED"];

function LeadCard({ 
  lead, 
  onMoveStage, 
  onDelete, 
  onViewMessages,
  onMeetingSet 
}: { 
  lead: InternalLead; 
  onMoveStage: (leadId: string, stage: string) => void;
  onDelete: (leadId: string) => void;
  onViewMessages: (lead: InternalLead) => void;
  onMeetingSet: (lead: InternalLead) => void;
}) {
  const [showMoveMenu, setShowMoveMenu] = useState(false);
  const [menuPosition, setMenuPosition] = useState({ top: 0, left: 0 });
  const moveButtonRef = useRef<HTMLButtonElement>(null);
  const stageConfig = STAGE_CONFIG[lead.stage] || { label: lead.stage, color: "bg-gray-500" };

  const handleMoveClick = () => {
    if (moveButtonRef.current) {
      const rect = moveButtonRef.current.getBoundingClientRect();
      setMenuPosition({
        top: rect.bottom + 4,
        left: rect.right - 150
      });
    }
    setShowMoveMenu(!showMoveMenu);
  };

  const timeUntilFire = lead.nextFireAt ? new Date(lead.nextFireAt).getTime() - Date.now() : null;
  const isOverdue = timeUntilFire !== null && timeUntilFire < 0;

  return (
    <div style={{ maxWidth: '260px', width: '100%', boxSizing: 'border-box' }}>
      <Card 
        className="bg-neutral-800 border-neutral-700 mb-2 hover:border-neutral-600 transition-colors cursor-pointer"
        style={{ width: '100%' }}
        data-testid={`lead-card-${lead.id}`}
      >
        <CardContent className="p-3">
          {/* Lead info - constrained height with overflow hidden */}
          <div style={{ maxHeight: '80px', overflow: 'hidden' }}>
            <div className="flex items-start justify-between gap-2">
              <div style={{ flex: '1 1 0', minWidth: 0, overflow: 'hidden' }}>
                <div className="flex items-center gap-2 mb-1">
                  <User className="w-3 h-3 text-neutral-400" style={{ flexShrink: 0 }} />
                  <span 
                    className="font-medium text-sm text-white"
                    style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', display: 'block' }}
                  >
                    {lead.fullName}
                  </span>
                </div>
                <div className="flex items-center gap-2 text-xs text-neutral-400 mb-1">
                  <Phone className="w-3 h-3" style={{ flexShrink: 0 }} />
                  <span 
                    className="font-mono"
                    style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', display: 'block' }}
                  >
                    {lead.phone}
                  </span>
                </div>
                {lead.serviceType && (
                  <div className="flex items-center gap-2 text-xs text-neutral-400">
                    <MapPin className="w-3 h-3" style={{ flexShrink: 0 }} />
                    <span 
                      style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', display: 'block' }}
                    >
                      {lead.serviceType}
                    </span>
                  </div>
                )}
              </div>
              <div className="flex flex-col items-end gap-1" style={{ flexShrink: 0 }}>
                {lead.timerStatus === "running" && lead.nextFireAt && (
                  <Badge variant="outline" className={`text-[10px] whitespace-nowrap ${isOverdue ? "border-red-500 text-red-400" : "border-blue-500 text-blue-400"}`}>
                    <Clock className="w-2 h-2 mr-1" />
                    {isOverdue ? "Overdue" : formatDistanceToNow(new Date(lead.nextFireAt), { addSuffix: true })}
                  </Badge>
                )}
                {lead.timerStatus === "paused" && !MEETING_STAGES.includes(lead.stage) && (
                  <Badge variant="outline" className="text-[10px] border-yellow-500 text-yellow-400 whitespace-nowrap">
                    <Pause className="w-2 h-2 mr-1" />
                    Paused
                  </Badge>
                )}
                {MEETING_STAGES.includes(lead.stage) && (
                  <Badge variant="outline" className="text-[10px] border-cyan-500 text-cyan-400 whitespace-nowrap">
                    <Clock className="w-2 h-2 mr-1" />
                    Meeting
                  </Badge>
                )}
                {lead.isSending && (
                  <Badge variant="outline" className="text-[10px] border-green-500 text-green-400 whitespace-nowrap">
                    <Loader2 className="w-2 h-2 mr-1 animate-spin" />
                    Sending
                  </Badge>
                )}
              </div>
            </div>
          </div>
          
          {/* Footer - always visible */}
          <div className="flex items-center justify-between mt-3 pt-2 border-t border-neutral-700">
            <div className="flex gap-1">
              <Button 
                variant="ghost" 
                size="sm" 
                className="h-6 px-2 text-xs"
                onClick={() => onViewMessages(lead)}
                data-testid={`view-messages-${lead.id}`}
              >
                <MessageSquare className="w-3 h-3 mr-1" />
                Logs
              </Button>
              <Button 
                variant="ghost" 
                size="sm" 
                className="h-6 px-2 text-xs text-red-400 hover:text-red-300"
                onClick={() => onDelete(lead.id)}
                data-testid={`delete-lead-${lead.id}`}
              >
                <Trash2 className="w-3 h-3" />
              </Button>
            </div>
            <div className="relative">
              <Button 
                ref={moveButtonRef}
                variant="outline" 
                size="sm" 
                className="h-6 px-2 text-xs"
                onClick={handleMoveClick}
                data-testid={`move-lead-${lead.id}`}
              >
                Move <ChevronRight className="w-3 h-3 ml-1" />
              </Button>
              {showMoveMenu && (
                <div 
                  className="bg-neutral-800 border border-neutral-700 rounded-md shadow-lg p-1 min-w-[150px]"
                  style={{ 
                    position: 'fixed', 
                    top: menuPosition.top, 
                    left: menuPosition.left, 
                    zIndex: 9999 
                  }}
                >
                  {Object.entries(STAGE_CONFIG)
                    .filter(([stage]) => stage !== lead.stage && !MEETING_STAGES.includes(stage))
                    .map(([stage, config]) => (
                      <button
                        key={stage}
                        className="w-full text-left px-2 py-1 text-xs hover:bg-neutral-700 rounded flex items-center gap-2"
                        onClick={() => {
                          onMoveStage(lead.id, stage);
                          setShowMoveMenu(false);
                        }}
                      >
                        <span className={`w-2 h-2 rounded-full ${config.color}`} />
                        {config.label}
                      </button>
                    ))}
                  <div className="border-t border-neutral-700 my-1" />
                  <button
                    className="w-full text-left px-2 py-1 text-xs hover:bg-neutral-700 rounded flex items-center gap-2 text-cyan-400"
                    onClick={() => {
                      onMeetingSet(lead);
                      setShowMoveMenu(false);
                    }}
                  >
                    <span className="w-2 h-2 rounded-full bg-cyan-500" />
                    Set Meeting
                  </button>
                </div>
              )}
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

function StageColumn({ 
  stage, 
  leads, 
  onMoveStage,
  onDelete,
  onViewMessages,
  onMeetingSet
}: { 
  stage: string; 
  leads: InternalLead[];
  onMoveStage: (leadId: string, stage: string) => void;
  onDelete: (leadId: string) => void;
  onViewMessages: (lead: InternalLead) => void;
  onMeetingSet: (lead: InternalLead) => void;
}) {
  const config = STAGE_CONFIG[stage] || { label: stage, color: "bg-gray-500", description: "", group: "sequence" as const };
  const stageLeads = leads.filter(l => l.stage === stage);

  return (
    <div 
      className="flex-shrink-0 w-[280px] bg-neutral-900 rounded-lg border border-neutral-800"
      data-testid={`stage-column-${stage}`}
    >
      <div className="p-3 border-b border-neutral-800">
        <div className="flex items-center gap-2 mb-1">
          <span className={`w-3 h-3 rounded-full ${config.color}`} />
          <h3 className="font-semibold text-sm text-white">{config.label}</h3>
          <Badge variant="secondary" className="text-[10px] h-4 px-1">
            {stageLeads.length}
          </Badge>
        </div>
        <p className="text-[10px] text-neutral-500">{config.description}</p>
      </div>
      <ScrollArea className="h-[calc(100vh-280px)]">
        <div className="p-2">
          {stageLeads.map(lead => (
            <LeadCard 
              key={lead.id} 
              lead={lead} 
              onMoveStage={onMoveStage}
              onDelete={onDelete}
              onViewMessages={onViewMessages}
              onMeetingSet={onMeetingSet}
            />
          ))}
          {stageLeads.length === 0 && (
            <div className="text-center py-8 text-neutral-600 text-xs">
              No leads
            </div>
          )}
        </div>
      </ScrollArea>
    </div>
  );
}

export default function InternalPipeline() {
  const [, navigate] = useLocation();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  
  const [activeTab, setActiveTab] = useState("pipeline");
  const [selectedLead, setSelectedLead] = useState<InternalLead | null>(null);
  const [showMessagesDialog, setShowMessagesDialog] = useState(false);
  const [showAddLeadDialog, setShowAddLeadDialog] = useState(false);
  const [newLeadData, setNewLeadData] = useState({ fullName: "", phone: "", serviceType: "" });
  const [showMeetingDialog, setShowMeetingDialog] = useState(false);
  const [meetingLead, setMeetingLead] = useState<InternalLead | null>(null);
  const [meetingDate, setMeetingDate] = useState("");
  const [meetingTime, setMeetingTime] = useState("");
  const [meetingLink, setMeetingLink] = useState("");

  const { data: leads = [], isLoading: leadsLoading, refetch: refetchLeads } = useQuery<InternalLead[]>({
    queryKey: ["internal-pipeline-leads"],
    queryFn: async () => {
      const response = await fetch("/api/internal-pipeline/leads");
      if (!response.ok) throw new Error("Failed to fetch leads");
      return response.json();
    },
    refetchInterval: 5000,
  });

  const { data: templates = [], isLoading: templatesLoading } = useQuery<SmsTemplate[]>({
    queryKey: ["internal-pipeline-templates"],
    queryFn: async () => {
      const response = await fetch("/api/internal-pipeline/templates");
      if (!response.ok) throw new Error("Failed to fetch templates");
      return response.json();
    },
  });

  const { data: settings = [], isLoading: settingsLoading } = useQuery<PipelineSetting[]>({
    queryKey: ["internal-pipeline-settings"],
    queryFn: async () => {
      const response = await fetch("/api/internal-pipeline/settings");
      if (!response.ok) throw new Error("Failed to fetch settings");
      return response.json();
    },
  });

  const { data: messageLogs = [] } = useQuery<MessageLog[]>({
    queryKey: ["internal-pipeline-messages", selectedLead?.id],
    queryFn: async () => {
      if (!selectedLead) return [];
      const response = await fetch(`/api/internal-pipeline/leads/${selectedLead.id}/messages`);
      if (!response.ok) throw new Error("Failed to fetch messages");
      return response.json();
    },
    enabled: !!selectedLead && showMessagesDialog,
  });

  const moveStageMutation = useMutation({
    mutationFn: async ({ leadId, stage }: { leadId: string; stage: string }) => {
      const response = await fetch(`/api/internal-pipeline/leads/${leadId}/stage`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ stage }),
      });
      if (!response.ok) throw new Error("Failed to update stage");
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["internal-pipeline-leads"] });
      toast({ title: "Lead moved successfully" });
    },
    onError: () => {
      toast({ title: "Failed to move lead", variant: "destructive" });
    },
  });

  const deleteLeadMutation = useMutation({
    mutationFn: async (leadId: string) => {
      const response = await fetch(`/api/internal-pipeline/leads/${leadId}`, {
        method: "DELETE",
      });
      if (!response.ok) throw new Error("Failed to delete lead");
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["internal-pipeline-leads"] });
      toast({ title: "Lead deleted" });
    },
    onError: () => {
      toast({ title: "Failed to delete lead", variant: "destructive" });
    },
  });

  const createLeadMutation = useMutation({
    mutationFn: async (data: { fullName: string; phone: string; serviceType?: string }) => {
      const response = await fetch("/api/internal-pipeline/leads", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      });
      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.error || "Failed to create lead");
      }
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["internal-pipeline-leads"] });
      toast({ title: "Lead created successfully" });
      setShowAddLeadDialog(false);
      setNewLeadData({ fullName: "", phone: "", serviceType: "" });
    },
    onError: (error: Error) => {
      toast({ title: error.message, variant: "destructive" });
    },
  });

  const meetingMutation = useMutation({
    mutationFn: async ({ leadId, meetingDateStr, meetingTimeStr, meetingLink }: { leadId: string; meetingDateStr: string; meetingTimeStr: string; meetingLink: string }) => {
      const response = await fetch(`/api/internal-pipeline/leads/${leadId}/meeting`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ meetingDateStr, meetingTimeStr, meetingLink }),
      });
      if (!response.ok) throw new Error("Failed to schedule meeting");
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["internal-pipeline-leads"] });
      toast({ title: "Meeting scheduled successfully" });
      setShowMeetingDialog(false);
      setMeetingLead(null);
      setMeetingDate("");
      setMeetingTime("");
      setMeetingLink("");
    },
    onError: () => {
      toast({ title: "Failed to schedule meeting", variant: "destructive" });
    },
  });

  const updateTemplateMutation = useMutation({
    mutationFn: async ({ stage, template, isActive }: { stage: string; template: string; isActive?: boolean }) => {
      const response = await fetch(`/api/internal-pipeline/templates/${stage}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ template, isActive }),
      });
      if (!response.ok) throw new Error("Failed to update template");
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["internal-pipeline-templates"] });
      toast({ title: "Template updated" });
    },
    onError: () => {
      toast({ title: "Failed to update template", variant: "destructive" });
    },
  });

  const updateSettingMutation = useMutation({
    mutationFn: async ({ key, value }: { key: string; value: string }) => {
      const response = await fetch(`/api/internal-pipeline/settings/${key}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ value }),
      });
      if (!response.ok) throw new Error("Failed to update setting");
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["internal-pipeline-settings"] });
      toast({ title: "Setting updated" });
    },
    onError: () => {
      toast({ title: "Failed to update setting", variant: "destructive" });
    },
  });

  const handleMoveStage = (leadId: string, stage: string) => {
    moveStageMutation.mutate({ leadId, stage });
  };

  const handleDelete = (leadId: string) => {
    if (confirm("Are you sure you want to delete this lead?")) {
      deleteLeadMutation.mutate(leadId);
    }
  };

  const handleViewMessages = (lead: InternalLead) => {
    setSelectedLead(lead);
    setShowMessagesDialog(true);
  };

  const handleMeetingSetOpen = (lead: InternalLead) => {
    setMeetingLead(lead);
    setMeetingDate("");
    setMeetingTime("");
    setMeetingLink(lead.meetingLink || "");
    setShowMeetingDialog(true);
  };

  const handleConfirmMeeting = () => {
    if (!meetingLead || !meetingDate || !meetingTime || !meetingLink) return;
    meetingMutation.mutate({
      leadId: meetingLead.id,
      meetingDateStr: meetingDate,
      meetingTimeStr: meetingTime,
      meetingLink,
    });
  };

  const webhookUrl = settings.find(s => s.key === "zapier_webhook_url")?.value || "";

  return (
    <div className="min-h-screen bg-neutral-950 text-white">
      <header className="bg-neutral-900 border-b border-neutral-800 sticky top-0 z-40">
        <div className="max-w-[1800px] mx-auto px-4 py-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-4">
              <Button 
                variant="ghost" 
                size="sm" 
                onClick={() => navigate("/dashboard/create")}
                data-testid="back-button"
              >
                <ArrowLeft className="w-4 h-4 mr-2" />
                Back
              </Button>
              <div>
                <h1 className="text-xl font-bold">Internal Leads Pipeline</h1>
                <p className="text-xs text-neutral-400">Automated SMS follow-up sequences</p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <Button 
                variant="outline" 
                size="sm"
                onClick={() => refetchLeads()}
                data-testid="refresh-button"
              >
                <RefreshCw className="w-4 h-4 mr-2" />
                Refresh
              </Button>
              <Button 
                size="sm"
                onClick={() => setShowAddLeadDialog(true)}
                data-testid="add-lead-button"
              >
                <Plus className="w-4 h-4 mr-2" />
                Add Lead
              </Button>
            </div>
          </div>
        </div>
      </header>

      <div className="max-w-[1800px] mx-auto px-4 py-4">
        <Tabs value={activeTab} onValueChange={setActiveTab}>
          <TabsList className="mb-4">
            <TabsTrigger value="pipeline" data-testid="tab-pipeline">Pipeline</TabsTrigger>
            <TabsTrigger value="templates" data-testid="tab-templates">SMS Templates</TabsTrigger>
            <TabsTrigger value="settings" data-testid="tab-settings">Settings</TabsTrigger>
          </TabsList>

          <TabsContent value="pipeline" className="mt-0">
            {!webhookUrl && (
              <div className="bg-yellow-500/10 border border-yellow-500/30 rounded-lg p-3 mb-4 flex items-center gap-2">
                <AlertCircle className="w-4 h-4 text-yellow-500" />
                <span className="text-sm text-yellow-400">
                  Zapier webhook URL not configured. Go to Settings to add it.
                </span>
              </div>
            )}
            
            {leadsLoading ? (
              <div className="flex items-center justify-center py-20">
                <Loader2 className="w-8 h-8 animate-spin text-primary" />
              </div>
            ) : (
              <div className="overflow-x-auto pb-4">
                <div className="flex gap-3">
                  <div className="flex gap-3 pr-4 border-r border-neutral-800">
                    <div className="text-xs text-neutral-500 writing-mode-vertical transform rotate-180 flex items-center justify-center px-2">
                      SEQUENCE STAGES
                    </div>
                    {SEQUENCE_STAGES.map(stage => (
                      <StageColumn 
                        key={stage} 
                        stage={stage} 
                        leads={leads}
                        onMoveStage={handleMoveStage}
                        onDelete={handleDelete}
                        onViewMessages={handleViewMessages}
                        onMeetingSet={handleMeetingSetOpen}
                      />
                    ))}
                  </div>
                  <div className="flex gap-3 pr-4 border-r border-neutral-800">
                    <div className="text-xs text-neutral-500 writing-mode-vertical transform rotate-180 flex items-center justify-center px-2">
                      PAUSE STAGES
                    </div>
                    {PAUSE_STAGES.map(stage => (
                      <StageColumn 
                        key={stage} 
                        stage={stage} 
                        leads={leads}
                        onMoveStage={handleMoveStage}
                        onDelete={handleDelete}
                        onViewMessages={handleViewMessages}
                        onMeetingSet={handleMeetingSetOpen}
                      />
                    ))}
                  </div>
                  <div className="flex gap-3">
                    <div className="text-xs text-cyan-500 writing-mode-vertical transform rotate-180 flex items-center justify-center px-2">
                      MEETINGS
                    </div>
                    {MEETING_STAGES.map(stage => (
                      <StageColumn 
                        key={stage} 
                        stage={stage} 
                        leads={leads}
                        onMoveStage={handleMoveStage}
                        onDelete={handleDelete}
                        onViewMessages={handleViewMessages}
                        onMeetingSet={handleMeetingSetOpen}
                      />
                    ))}
                  </div>
                </div>
              </div>
            )}
          </TabsContent>

          <TabsContent value="templates" className="mt-0">
            <div className="grid gap-4 max-w-3xl">
              <div className="bg-neutral-900 rounded-lg p-4 border border-neutral-800">
                <h3 className="font-semibold mb-2">Available Tokens</h3>
                <p className="text-sm text-neutral-400 mb-2">Use these tokens in your templates:</p>
                <div className="flex gap-2 flex-wrap">
                  <Badge variant="secondary">{"{{first_name}}"}</Badge>
                  <Badge variant="secondary">{"{{full_name}}"}</Badge>
                  <Badge variant="secondary">{"{{service_type}}"}</Badge>
                  <Badge variant="secondary">{"{{phone}}"}</Badge>
                </div>
              </div>
              
              {templatesLoading ? (
                <div className="flex items-center justify-center py-10">
                  <Loader2 className="w-6 h-6 animate-spin text-primary" />
                </div>
              ) : (
                templates.map(template => {
                  const config = STAGE_CONFIG[template.stage] || MEETING_TEMPLATE_STAGES[template.stage];
                  return (
                    <Card key={template.id} className="bg-neutral-900 border-neutral-800">
                      <CardHeader className="pb-2">
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-2">
                            <span className={`w-3 h-3 rounded-full ${config?.color || "bg-gray-500"}`} />
                            <CardTitle className="text-base">{config?.label || template.stage}</CardTitle>
                          </div>
                          <Button
                            variant={template.isActive ? "default" : "outline"}
                            size="sm"
                            onClick={() => updateTemplateMutation.mutate({ 
                              stage: template.stage, 
                              template: template.template, 
                              isActive: !template.isActive 
                            })}
                            data-testid={`toggle-template-${template.stage}`}
                          >
                            {template.isActive ? "Active" : "Inactive"}
                          </Button>
                        </div>
                      </CardHeader>
                      <CardContent>
                        <Textarea
                          className="bg-neutral-800 border-neutral-700 min-h-[80px]"
                          value={template.template}
                          onChange={(e) => {
                            const newTemplates = templates.map(t => 
                              t.stage === template.stage ? { ...t, template: e.target.value } : t
                            );
                            queryClient.setQueryData(["internal-pipeline-templates"], newTemplates);
                          }}
                          onBlur={() => updateTemplateMutation.mutate({ 
                            stage: template.stage, 
                            template: template.template 
                          })}
                          data-testid={`template-input-${template.stage}`}
                        />
                      </CardContent>
                    </Card>
                  );
                })
              )}
            </div>
          </TabsContent>

          <TabsContent value="settings" className="mt-0">
            <div className="max-w-xl space-y-4">
              <Card className="bg-neutral-900 border-neutral-800">
                <CardHeader>
                  <CardTitle className="text-base">Zapier Webhook URL</CardTitle>
                </CardHeader>
                <CardContent>
                  <Input
                    placeholder="https://hooks.zapier.com/hooks/catch/..."
                    className="bg-neutral-800 border-neutral-700"
                    value={webhookUrl}
                    onChange={(e) => {
                      const newSettings = settings.map(s => 
                        s.key === "zapier_webhook_url" ? { ...s, value: e.target.value } : s
                      );
                      queryClient.setQueryData(["internal-pipeline-settings"], newSettings);
                    }}
                    onBlur={(e) => updateSettingMutation.mutate({ 
                      key: "zapier_webhook_url", 
                      value: e.target.value 
                    })}
                    data-testid="webhook-url-input"
                  />
                  <p className="text-xs text-neutral-500 mt-2">
                    The webhook will receive: {"{ phone: \"+1234567890\", body: \"SMS message\" }"}
                  </p>
                </CardContent>
              </Card>
            </div>
          </TabsContent>
        </Tabs>
      </div>

      <Dialog open={showMessagesDialog} onOpenChange={setShowMessagesDialog}>
        <DialogContent className="bg-neutral-900 border-neutral-800 max-w-lg">
          <DialogHeader>
            <DialogTitle>Message History - {selectedLead?.fullName}</DialogTitle>
          </DialogHeader>
          <ScrollArea className="max-h-[400px]">
            {messageLogs.length === 0 ? (
              <p className="text-neutral-500 text-center py-8">No messages sent yet</p>
            ) : (
              <div className="space-y-3">
                {messageLogs.map(log => (
                  <div key={log.id} className="bg-neutral-800 rounded-lg p-3">
                    <div className="flex items-center justify-between mb-2">
                      <Badge variant="outline" className="text-xs">
                        {STAGE_CONFIG[log.stage]?.label || log.stage}
                      </Badge>
                      <span className="text-xs text-neutral-500">
                        {format(new Date(log.createdAt), "MMM d, h:mm a")}
                      </span>
                    </div>
                    <p className="text-sm text-neutral-300 mb-2">{log.messageBody}</p>
                    <div className="flex items-center gap-2">
                      <Badge 
                        variant={log.status === "sent" ? "default" : log.status === "failed" ? "destructive" : "secondary"}
                        className="text-xs"
                      >
                        {log.status}
                      </Badge>
                      {log.webhookStatusCode && (
                        <span className="text-xs text-neutral-500">HTTP {log.webhookStatusCode}</span>
                      )}
                    </div>
                    {log.errorMessage && (
                      <p className="text-xs text-red-400 mt-2">{log.errorMessage}</p>
                    )}
                  </div>
                ))}
              </div>
            )}
          </ScrollArea>
        </DialogContent>
      </Dialog>

      <Dialog open={showAddLeadDialog} onOpenChange={setShowAddLeadDialog}>
        <DialogContent className="bg-neutral-900 border-neutral-800">
          <DialogHeader>
            <DialogTitle>Add New Lead</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div>
              <Label>Full Name *</Label>
              <Input
                className="bg-neutral-800 border-neutral-700 mt-1"
                value={newLeadData.fullName}
                onChange={(e) => setNewLeadData(d => ({ ...d, fullName: e.target.value }))}
                placeholder="John Smith"
                data-testid="new-lead-name"
              />
            </div>
            <div>
              <Label>Phone *</Label>
              <Input
                className="bg-neutral-800 border-neutral-700 mt-1"
                value={newLeadData.phone}
                onChange={(e) => setNewLeadData(d => ({ ...d, phone: e.target.value }))}
                placeholder="(555) 123-4567"
                data-testid="new-lead-phone"
              />
            </div>
            <div>
              <Label>Service Type</Label>
              <Input
                className="bg-neutral-800 border-neutral-700 mt-1"
                value={newLeadData.serviceType}
                onChange={(e) => setNewLeadData(d => ({ ...d, serviceType: e.target.value }))}
                placeholder="Hardscaping"
                data-testid="new-lead-service"
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowAddLeadDialog(false)}>
              Cancel
            </Button>
            <Button 
              onClick={() => createLeadMutation.mutate(newLeadData)}
              disabled={!newLeadData.fullName || !newLeadData.phone || createLeadMutation.isPending}
              data-testid="submit-new-lead"
            >
              {createLeadMutation.isPending && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
              Add Lead
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={showMeetingDialog} onOpenChange={setShowMeetingDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Schedule Meeting — {meetingLead?.fullName}</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div>
              <Label>Meeting Date & Time (Eastern Time)</Label>
              <div className="grid grid-cols-2 gap-2 mt-1">
                <Input
                  type="date"
                  value={meetingDate}
                  onChange={(e) => setMeetingDate(e.target.value)}
                  data-testid="meeting-date"
                />
                <Input
                  type="time"
                  value={meetingTime}
                  onChange={(e) => setMeetingTime(e.target.value)}
                  data-testid="meeting-time"
                />
              </div>
              <p className="text-xs text-neutral-500 mt-1">Time is interpreted as Eastern Time</p>
            </div>
            <div>
              <Label>Meeting Link *</Label>
              <Input
                value={meetingLink}
                onChange={(e) => setMeetingLink(e.target.value)}
                placeholder="https://meet.google.com/..."
                data-testid="meeting-link"
              />
            </div>
            {meetingLead?.timezone && (
              <div className="bg-neutral-900 rounded-lg p-3 border border-neutral-800">
                <p className="text-xs text-neutral-400">
                  Lead timezone: <span className="text-white">{meetingLead.timezone}</span>
                </p>
                <p className="text-xs text-neutral-500 mt-1">Local time will be included in the SMS reminders.</p>
              </div>
            )}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowMeetingDialog(false)}>Cancel</Button>
            <Button
              onClick={handleConfirmMeeting}
              disabled={!meetingDate || !meetingTime || !meetingLink || meetingMutation.isPending}
              data-testid="confirm-meeting"
            >
              {meetingMutation.isPending && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
              Confirm Meeting
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
