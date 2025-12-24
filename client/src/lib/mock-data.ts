import { format, subDays } from "date-fns";

export interface Lead {
  id: string;
  name: string;
  phone: string;
  zip: string;
  service: string;
  source: string;
  status: "unassigned" | "assigned" | "sold" | "disputed";
  clientId?: string;
  price: number;
  date: string;
}

export interface Client {
  id: string;
  name: string;
  company: string;
  email: string;
  token: string;
  totalLeads: number;
  disputedLeads: number;
  totalVolume: number;
  balance: number;
  status: "active" | "paused" | "inactive";
  adSpend: number;
}

export interface Form {
  id: string;
  name: string;
  slug: string;
  visits: number;
  submissions: number;
}

export const mockClients: Client[] = [
  {
    id: "1",
    name: "Alex Rivera",
    company: "Rivera Roofing",
    email: "alex@riveraroofing.com",
    token: "c7b3d8e2-1a4f-4b5c-9d0e-2f3a4b5c6d7e",
    totalLeads: 142,
    disputedLeads: 3,
    totalVolume: 7100,
    balance: 450,
    status: "active",
    adSpend: 2500,
  },
  {
    id: "2",
    name: "Sarah Chen",
    company: "Chen Solar",
    email: "sarah@chensolar.com",
    token: "f8a1b2c3-d4e5-4f6g-7h8i-9j0k1l2m3n4o",
    totalLeads: 89,
    disputedLeads: 1,
    totalVolume: 5340,
    balance: 0,
    status: "active",
    adSpend: 1800,
  },
  {
    id: "3",
    name: "Mike Johnson",
    company: "MJ HVAC Services",
    email: "mike@mjhvac.com",
    token: "x9y8z7w6-v5u4-t3s2-r1q0-p9o8n7m6l5k4",
    totalLeads: 215,
    disputedLeads: 12,
    totalVolume: 10750,
    balance: 1200,
    status: "active",
    adSpend: 3200,
  },
];

const services = ["Roofing", "Solar", "HVAC", "Plumbing", "Windows"];
const sources = ["Facebook", "Google Ads", "TikTok", "Organic"];
const statuses: Lead["status"][] = ["unassigned", "assigned", "sold", "disputed"];

export const mockLeads: Lead[] = Array.from({ length: 50 }).map((_, i) => {
  const isAssigned = Math.random() > 0.3;
  const status = isAssigned 
    ? (Math.random() > 0.9 ? "disputed" : "sold") 
    : "unassigned";
    
  return {
    id: `lead-${i + 1}`,
    name: `Lead Name ${i + 1}`,
    phone: `(555) ${Math.floor(100 + Math.random() * 900)}-${Math.floor(1000 + Math.random() * 9000)}`,
    zip: `${Math.floor(10000 + Math.random() * 90000)}`,
    service: services[Math.floor(Math.random() * services.length)],
    source: sources[Math.floor(Math.random() * sources.length)],
    status,
    clientId: isAssigned ? mockClients[Math.floor(Math.random() * mockClients.length)].id : undefined,
    price: 50,
    date: subDays(new Date(), Math.floor(Math.random() * 30)).toISOString(),
  };
});

export const mockForms: Form[] = [
  {
    id: "1",
    name: "Roofing Quote - Spring Special",
    slug: "roofing-spring-25",
    visits: 1240,
    submissions: 85,
  },
  {
    id: "2",
    name: "Solar Qualification Quiz",
    slug: "solar-quiz-v2",
    visits: 3500,
    submissions: 142,
  },
  {
    id: "3",
    name: "Emergency HVAC Request",
    slug: "hvac-emergency",
    visits: 420,
    submissions: 28,
  },
  {
    id: "4",
    name: "Client Onboarding",
    slug: "client-onboarding",
    visits: 520,
    submissions: 18,
  },
];
