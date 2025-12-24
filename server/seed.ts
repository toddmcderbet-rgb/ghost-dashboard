import { db } from "./db";
import { clients, leads, forms } from "@shared/schema";
import { sql } from "drizzle-orm";

async function seed() {
  console.log("Seeding database...");

  // Clear existing data
  await db.delete(leads);
  await db.delete(clients);
  await db.delete(forms);

  // Seed clients
  const clientData = [
    {
      name: "Alex Rivera",
      company: "Rivera Roofing",
      email: "alex@riveraroofing.com",
      token: "c7b3d8e2-1a4f-4b5c-9d0e-2f3a4b5c6d7e",
      status: "active",
      adSpend: "2500",
      balance: "450",
    },
    {
      name: "Sarah Chen",
      company: "Chen Solar",
      email: "sarah@chensolar.com",
      token: "f8a1b2c3-d4e5-4f6g-7h8i-9j0k1l2m3n4o",
      status: "active",
      adSpend: "1800",
      balance: "0",
    },
    {
      name: "Mike Johnson",
      company: "MJ HVAC Services",
      email: "mike@mjhvac.com",
      token: "x9y8z7w6-v5u4-t3s2-r1q0-p9o8n7m6l5k4",
      status: "active",
      adSpend: "3200",
      balance: "1200",
    },
  ];

  const createdClients = await db.insert(clients).values(clientData).returning();
  console.log(`Created ${createdClients.length} clients`);

  // Seed forms
  const formData = [
    {
      name: "Roofing Quote - Spring Special",
      slug: "roofing-spring-25",
      visits: 1240,
      submissions: 85,
    },
    {
      name: "Solar Qualification Quiz",
      slug: "solar-quiz-v2",
      visits: 3500,
      submissions: 142,
    },
    {
      name: "Emergency HVAC Request",
      slug: "hvac-emergency",
      visits: 420,
      submissions: 28,
    },
    {
      name: "Client Onboarding",
      slug: "client-onboarding",
      visits: 520,
      submissions: 18,
    },
  ];

  const createdForms = await db.insert(forms).values(formData).returning();
  console.log(`Created ${createdForms.length} forms`);

  // Seed leads
  const services = ["Roofing", "Solar", "HVAC", "Plumbing", "Windows"];
  const sources = ["Facebook", "Google Ads", "TikTok", "Organic"];

  const leadData = [];
  for (let i = 0; i < 50; i++) {
    const isAssigned = Math.random() > 0.3;
    const status = isAssigned 
      ? (Math.random() > 0.9 ? "disputed" : "sold") 
      : "unassigned";
    
    const daysAgo = Math.floor(Math.random() * 30);
    const date = new Date();
    date.setDate(date.getDate() - daysAgo);

    leadData.push({
      name: `Lead Name ${i + 1}`,
      phone: `(555) ${Math.floor(100 + Math.random() * 900)}-${Math.floor(1000 + Math.random() * 9000)}`,
      zip: `${Math.floor(10000 + Math.random() * 90000)}`,
      service: services[Math.floor(Math.random() * services.length)],
      source: sources[Math.floor(Math.random() * sources.length)],
      status,
      clientId: isAssigned ? createdClients[Math.floor(Math.random() * createdClients.length)].id : null,
      price: "50",
      date,
    });
  }

  const createdLeads = await db.insert(leads).values(leadData).returning();
  console.log(`Created ${createdLeads.length} leads`);

  console.log("Database seeded successfully!");
}

seed()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error("Error seeding database:", error);
    process.exit(1);
  });
