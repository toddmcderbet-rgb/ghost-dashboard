// DEMO MODE ONLY — all data is hardcoded and simulated.
// Nothing in this file reads from or writes to the database.

export interface DemoMetrics {
  totalRevenue: number;
  totalLeads: number;
  totalAdSpend: number;
  totalProfit: number;
  activeClients: number;
  avgLeadCost: number;
  vaPayroll: number;
  softwareStack: number;
}

export interface DemoClientStat {
  id: string;
  name: string;
  company: string;
  email: string;
  token: string;
  status: string;
  adSpend: string;
  balance: string;
  leadBudgetCents: number;
  showLeadBudget: boolean;
  lastCreativeLaunchDate: string | null;
  creativeCadenceUpdatedAt: Date | null;
  totalLeads: number;
  disputedLeads: number;
  totalVolume: number;
}

export interface DemoChartPoint {
  date: string;
  leads: number;
}

// ─── Metrics per month ──────────────────────────────────────────────────────
const DEMO_METRICS: Record<string, DemoMetrics> = {
  "2026-01": {
    totalRevenue: 10800,
    totalLeads: 210,
    totalAdSpend: 2700,
    vaPayroll: 3500,
    softwareStack: 800,
    activeClients: 6,
    avgLeadCost: 51.43,
    totalProfit: 10800 - 2700 - 3500 - 800,
  },
  "2026-02": {
    totalRevenue: 13200,
    totalLeads: 258,
    totalAdSpend: 3300,
    vaPayroll: 3500,
    softwareStack: 800,
    activeClients: 7,
    avgLeadCost: 51.16,
    totalProfit: 13200 - 3300 - 3500 - 800,
  },
  "2026-03": {
    totalRevenue: 15600,
    totalLeads: 302,
    totalAdSpend: 3900,
    vaPayroll: 3500,
    softwareStack: 800,
    activeClients: 7,
    avgLeadCost: 51.66,
    totalProfit: 15600 - 3900 - 3500 - 800,
  },
  "2026-04": {
    totalRevenue: 11400,
    totalLeads: 220,
    totalAdSpend: 2850,
    vaPayroll: 3500,
    softwareStack: 800,
    activeClients: 7,
    avgLeadCost: 51.82,
    totalProfit: 11400 - 2850 - 3500 - 800,
  },
};

const FALLBACK_METRICS = DEMO_METRICS["2026-04"];

export function getDemoMetrics(month: string): DemoMetrics {
  return DEMO_METRICS[month] ?? FALLBACK_METRICS;
}

// ─── Monthly ad spend per client ─────────────────────────────────────────────
// clientIndex 0–6 → [AZTree, TBLandscaping, Greenscape, Premier, SunState, DesertKings, Clearwater]
const DEMO_AD_SPEND: Record<string, number[]> = {
  "2026-01": [620, 760, 370, 580, 480, 450, 0],
  "2026-02": [750, 920, 460, 720, 600, 560, 290],
  "2026-03": [890, 1080, 540, 860, 720, 640, 370],
  "2026-04": [640, 790, 410, 660, 550, 490, 310],
};

const CLIENT_IDS = [
  "demo-cl-01", "demo-cl-02", "demo-cl-03",
  "demo-cl-04", "demo-cl-05", "demo-cl-06", "demo-cl-07",
];

export function getDemoMonthlyAdSpend(clientId: string, month: string): number {
  const idx = CLIENT_IDS.indexOf(clientId);
  if (idx === -1) return 0;
  const row = DEMO_AD_SPEND[month] ?? DEMO_AD_SPEND["2026-04"];
  return row[idx] ?? 0;
}

// ─── Clients ──────────────────────────────────────────────────────────────────
// All-time leads & volume span January–April 2026.
const DEMO_CLIENTS: DemoClientStat[] = [
  {
    id: "demo-cl-01",
    name: "Mike Thornton",
    company: "Arizona Tree Pros",
    email: "mike@aztreepros.com",
    token: "demo-token-01",
    status: "active",
    adSpend: "0",
    balance: "0",
    leadBudgetCents: 95000,
    showLeadBudget: true,
    lastCreativeLaunchDate: "2026-03-22",
    creativeCadenceUpdatedAt: null,
    totalLeads: 179,
    disputedLeads: 4,
    totalVolume: 9218,
  },
  {
    id: "demo-cl-02",
    name: "Sarah Delgado",
    company: "Tampa Bay Landscaping Co.",
    email: "sarah@tblco.com",
    token: "demo-token-02",
    status: "active",
    adSpend: "0",
    balance: "0",
    leadBudgetCents: 118000,
    showLeadBudget: true,
    lastCreativeLaunchDate: "2026-03-28",
    creativeCadenceUpdatedAt: null,
    totalLeads: 218,
    disputedLeads: 6,
    totalVolume: 11227,
  },
  {
    id: "demo-cl-03",
    name: "James Holloway",
    company: "Greenscape Solutions",
    email: "james@greenscapesol.com",
    token: "demo-token-03",
    status: "active",
    adSpend: "0",
    balance: "0",
    leadBudgetCents: 52000,
    showLeadBudget: true,
    lastCreativeLaunchDate: "2026-03-15",
    creativeCadenceUpdatedAt: null,
    totalLeads: 106,
    disputedLeads: 2,
    totalVolume: 5459,
  },
  {
    id: "demo-cl-04",
    name: "Dana Russo",
    company: "Premier Tree Service",
    email: "dana@premiertree.com",
    token: "demo-token-04",
    status: "active",
    adSpend: "0",
    balance: "0",
    leadBudgetCents: 78000,
    showLeadBudget: true,
    lastCreativeLaunchDate: "2026-03-20",
    creativeCadenceUpdatedAt: null,
    totalLeads: 161,
    disputedLeads: 3,
    totalVolume: 8291,
  },
  {
    id: "demo-cl-05",
    name: "Carlos Vega",
    company: "SunState Lawn Care",
    email: "carlos@sunstatelawn.com",
    token: "demo-token-05",
    status: "active",
    adSpend: "0",
    balance: "0",
    leadBudgetCents: 65000,
    showLeadBudget: false,
    lastCreativeLaunchDate: "2026-02-14",
    creativeCadenceUpdatedAt: null,
    totalLeads: 137,
    disputedLeads: 3,
    totalVolume: 7057,
  },
  {
    id: "demo-cl-06",
    name: "Rachel Kim",
    company: "Desert Kings Landscaping",
    email: "rachel@desertkings.com",
    token: "demo-token-06",
    status: "active",
    adSpend: "0",
    balance: "0",
    leadBudgetCents: 58000,
    showLeadBudget: true,
    lastCreativeLaunchDate: "2026-03-10",
    creativeCadenceUpdatedAt: null,
    totalLeads: 126,
    disputedLeads: 2,
    totalVolume: 6489,
  },
  {
    id: "demo-cl-07",
    name: "Tom Briggs",
    company: "Clearwater Outdoor Services",
    email: "tom@clearwateroutdoor.com",
    token: "demo-token-07",
    status: "paused",
    adSpend: "0",
    balance: "0",
    leadBudgetCents: 28000,
    showLeadBudget: true,
    lastCreativeLaunchDate: null,
    creativeCadenceUpdatedAt: null,
    totalLeads: 63,
    disputedLeads: 1,
    totalVolume: 3244,
  },
];

export function getDemoClients(): DemoClientStat[] {
  return DEMO_CLIENTS;
}

// ─── Chart data (daily leads per month) ───────────────────────────────────────
// Values designed to look like a realistic growth curve with weekly variance.

const DEMO_CHART: Record<string, DemoChartPoint[]> = {
  "2026-01": [
    // Jan 1–31 (Thu–Sat end)
    { date: "Jan 1",  leads: 5 }, { date: "Jan 2",  leads: 7 }, { date: "Jan 3",  leads: 4 },
    { date: "Jan 4",  leads: 2 }, { date: "Jan 5",  leads: 8 }, { date: "Jan 6",  leads: 9 },
    { date: "Jan 7",  leads: 7 }, { date: "Jan 8",  leads: 6 }, { date: "Jan 9",  leads: 8 },
    { date: "Jan 10", leads: 5 }, { date: "Jan 11", leads: 3 }, { date: "Jan 12", leads: 9 },
    { date: "Jan 13", leads: 10 },{ date: "Jan 14", leads: 8 }, { date: "Jan 15", leads: 7 },
    { date: "Jan 16", leads: 6 }, { date: "Jan 17", leads: 4 }, { date: "Jan 18", leads: 2 },
    { date: "Jan 19", leads: 8 }, { date: "Jan 20", leads: 9 }, { date: "Jan 21", leads: 7 },
    { date: "Jan 22", leads: 6 }, { date: "Jan 23", leads: 8 }, { date: "Jan 24", leads: 5 },
    { date: "Jan 25", leads: 3 }, { date: "Jan 26", leads: 10 },{ date: "Jan 27", leads: 11 },
    { date: "Jan 28", leads: 8 }, { date: "Jan 29", leads: 7 }, { date: "Jan 30", leads: 6 },
    { date: "Jan 31", leads: 5 },
  ],
  "2026-02": [
    { date: "Feb 1",  leads: 8 }, { date: "Feb 2",  leads: 5 }, { date: "Feb 3",  leads: 9 },
    { date: "Feb 4",  leads: 10 },{ date: "Feb 5",  leads: 8 }, { date: "Feb 6",  leads: 7 },
    { date: "Feb 7",  leads: 6 }, { date: "Feb 8",  leads: 4 }, { date: "Feb 9",  leads: 10 },
    { date: "Feb 10", leads: 11 },{ date: "Feb 11", leads: 9 }, { date: "Feb 12", leads: 8 },
    { date: "Feb 13", leads: 7 }, { date: "Feb 14", leads: 5 }, { date: "Feb 15", leads: 3 },
    { date: "Feb 16", leads: 11 },{ date: "Feb 17", leads: 12 },{ date: "Feb 18", leads: 10 },
    { date: "Feb 19", leads: 9 }, { date: "Feb 20", leads: 8 }, { date: "Feb 21", leads: 6 },
    { date: "Feb 22", leads: 4 }, { date: "Feb 23", leads: 12 },{ date: "Feb 24", leads: 13 },
    { date: "Feb 25", leads: 10 },{ date: "Feb 26", leads: 9 }, { date: "Feb 27", leads: 8 },
    { date: "Feb 28", leads: 9 },
  ],
  "2026-03": [
    { date: "Mar 1",  leads: 10 },{ date: "Mar 2",  leads: 8 }, { date: "Mar 3",  leads: 6 },
    { date: "Mar 4",  leads: 4 }, { date: "Mar 5",  leads: 12 },{ date: "Mar 6",  leads: 13 },
    { date: "Mar 7",  leads: 11 },{ date: "Mar 8",  leads: 10 },{ date: "Mar 9",  leads: 9 },
    { date: "Mar 10", leads: 7 }, { date: "Mar 11", leads: 5 }, { date: "Mar 12", leads: 13 },
    { date: "Mar 13", leads: 14 },{ date: "Mar 14", leads: 12 },{ date: "Mar 15", leads: 11 },
    { date: "Mar 16", leads: 10 },{ date: "Mar 17", leads: 8 }, { date: "Mar 18", leads: 5 },
    { date: "Mar 19", leads: 14 },{ date: "Mar 20", leads: 15 },{ date: "Mar 21", leads: 12 },
    { date: "Mar 22", leads: 11 },{ date: "Mar 23", leads: 10 },{ date: "Mar 24", leads: 7 },
    { date: "Mar 25", leads: 5 }, { date: "Mar 26", leads: 14 },{ date: "Mar 27", leads: 16 },
    { date: "Mar 28", leads: 13 },{ date: "Mar 29", leads: 12 },{ date: "Mar 30", leads: 10 },
    { date: "Mar 31", leads: 8 },
  ],
  "2026-04": [
    { date: "Apr 1",  leads: 11 },{ date: "Apr 2",  leads: 9 }, { date: "Apr 3",  leads: 7 },
    { date: "Apr 4",  leads: 5 }, { date: "Apr 5",  leads: 13 },{ date: "Apr 6",  leads: 14 },
    { date: "Apr 7",  leads: 11 },{ date: "Apr 8",  leads: 10 },{ date: "Apr 9",  leads: 9 },
    { date: "Apr 10", leads: 7 }, { date: "Apr 11", leads: 5 }, { date: "Apr 12", leads: 13 },
    { date: "Apr 13", leads: 14 },{ date: "Apr 14", leads: 12 },{ date: "Apr 15", leads: 11 },
    { date: "Apr 16", leads: 9 }, { date: "Apr 17", leads: 6 }, { date: "Apr 18", leads: 4 },
    { date: "Apr 19", leads: 13 },{ date: "Apr 20", leads: 14 },{ date: "Apr 21", leads: 12 },
    { date: "Apr 22", leads: 10 },{ date: "Apr 23", leads: 9 }, { date: "Apr 24", leads: 6 },
    { date: "Apr 25", leads: 4 }, { date: "Apr 26", leads: 12 },{ date: "Apr 27", leads: 13 },
    { date: "Apr 28", leads: 11 },{ date: "Apr 29", leads: 10 },{ date: "Apr 30", leads: 8 },
  ],
};

const FALLBACK_CHART = DEMO_CHART["2026-04"];

export function getDemoChartData(month: string): DemoChartPoint[] {
  return DEMO_CHART[month] ?? FALLBACK_CHART;
}
