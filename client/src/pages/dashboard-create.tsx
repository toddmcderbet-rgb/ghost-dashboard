import { DashboardLayout } from "@/components/layout/DashboardLayout";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { mockForms } from "@/lib/mock-data";
import { Plus, Copy, Settings, ArrowRight } from "lucide-react";
import { Link } from "wouter";

export default function DashboardCreate() {
  return (
    <DashboardLayout>
      <div className="flex flex-col gap-6">
        <div>
          <h2 className="text-3xl font-bold tracking-tight">Create & Build</h2>
          <p className="text-muted-foreground mt-1">Manage clients and lead capture forms.</p>
        </div>

        <Tabs defaultValue="clients" className="space-y-4">
          <TabsList>
            <TabsTrigger value="clients">Client Onboarding</TabsTrigger>
            <TabsTrigger value="forms">Form Builder</TabsTrigger>
          </TabsList>

          <TabsContent value="clients" className="space-y-4">
            <Card>
              <CardHeader>
                <CardTitle>Add New Client</CardTitle>
                <CardDescription>Create a new client profile and generate their secure dashboard token.</CardDescription>
              </CardHeader>
              <CardContent>
                <form className="space-y-4 max-w-lg">
                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label htmlFor="firstName">First name</Label>
                      <Input id="firstName" placeholder="Alex" />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="lastName">Last name</Label>
                      <Input id="lastName" placeholder="Doe" />
                    </div>
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="company">Company Name</Label>
                    <Input id="company" placeholder="Acme Roofing Co." />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="email">Email</Label>
                    <Input id="email" type="email" placeholder="alex@example.com" />
                  </div>
                  <Button className="w-full">
                    <Plus className="mr-2 h-4 w-4" /> Create Client Profile
                  </Button>
                </form>
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="forms" className="space-y-4">
            <div className="flex justify-between items-center mb-4">
               <h3 className="text-lg font-semibold">Active Forms</h3>
               <Button>
                 <Plus className="mr-2 h-4 w-4" /> New Form
               </Button>
            </div>
            
            <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
              {mockForms.map((form) => (
                <Card key={form.id} className="border-border hover:border-primary/50 transition-colors cursor-pointer group">
                  <CardHeader className="pb-3">
                    <CardTitle className="text-base flex justify-between items-start">
                      {form.name}
                      <Link href={`/f/${form.slug}`}>
                        <a target="_blank" className="text-muted-foreground hover:text-primary">
                          <ExternalLinkIcon className="h-4 w-4" />
                        </a>
                      </Link>
                    </CardTitle>
                    <CardDescription className="font-mono text-xs text-primary/80">
                      /f/{form.slug}
                    </CardDescription>
                  </CardHeader>
                  <CardContent>
                    <div className="flex justify-between text-sm mb-4">
                      <div className="text-muted-foreground">
                        <span className="font-bold text-foreground">{form.visits}</span> visits
                      </div>
                      <div className="text-muted-foreground">
                         <span className="font-bold text-foreground">{form.submissions}</span> leads
                      </div>
                    </div>
                    <div className="flex gap-2">
                      <Button variant="secondary" size="sm" className="w-full">
                        <Settings className="w-3 h-3 mr-2" /> Edit
                      </Button>
                      <Button variant="outline" size="sm" className="w-full">
                        <Copy className="w-3 h-3 mr-2" /> Link
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              ))}
              
              <Card className="border-dashed border-border flex items-center justify-center p-6 hover:bg-accent/50 transition-colors cursor-pointer min-h-[180px]">
                <div className="text-center">
                  <div className="bg-primary/10 rounded-full w-10 h-10 flex items-center justify-center mx-auto mb-3">
                    <Plus className="w-5 h-5 text-primary" />
                  </div>
                  <h4 className="font-medium">Create Blank Form</h4>
                  <p className="text-xs text-muted-foreground mt-1">Start from scratch</p>
                </div>
              </Card>
            </div>
          </TabsContent>
        </Tabs>
      </div>
    </DashboardLayout>
  );
}

function ExternalLinkIcon({ className }: { className?: string }) {
  return (
    <svg 
      xmlns="http://www.w3.org/2000/svg" 
      width="24" 
      height="24" 
      viewBox="0 0 24 24" 
      fill="none" 
      stroke="currentColor" 
      strokeWidth="2" 
      strokeLinecap="round" 
      strokeLinejoin="round" 
      className={className}
    >
      <path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"></path>
      <polyline points="15 3 21 3 21 9"></polyline>
      <line x1="10" y1="14" x2="21" y2="3"></line>
    </svg>
  );
}
