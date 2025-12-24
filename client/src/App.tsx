import { Switch, Route } from "wouter";
import { queryClient } from "./lib/queryClient";
import { QueryClientProvider, useQuery } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import NotFound from "@/pages/not-found";

import AuthPage from "@/pages/auth";
import DashboardView from "@/pages/dashboard-view";
import DashboardCreate from "@/pages/dashboard-create";
import DashboardGrow from "@/pages/dashboard-grow";
import ClientView from "@/pages/client-view";
import PublicForm from "@/pages/public-form";
import ClientOnboarding from "@/pages/client-onboarding";
import FormBuilder from "@/pages/form-builder";
import PublicLanding from "@/pages/public-landing";
import { Loader2 } from "lucide-react";

function useIsPublicDomain() {
  const { data, isLoading } = useQuery({
    queryKey: ["domainConfig"],
    queryFn: async () => {
      const response = await fetch("/api/config/domain");
      if (!response.ok) return { isPublicDomain: false };
      return response.json();
    },
    staleTime: Infinity,
  });
  return { isPublicDomain: data?.isPublicDomain ?? false, isLoading };
}

function PublicDomainRouter() {
  return (
    <Switch>
      <Route path="/" component={PublicLanding} />
      <Route path="/f/:slug" component={PublicForm} />
      <Route path="/f/:slug/thanks" component={PublicForm} />
      <Route path="/thanks/:slug" component={PublicForm} />
      <Route>
        {() => {
          window.location.href = "/";
          return null;
        }}
      </Route>
    </Switch>
  );
}

function AdminRouter() {
  return (
    <Switch>
      <Route path="/" component={AuthPage} />
      
      {/* Internal Dashboard Routes */}
      <Route path="/dashboard" component={DashboardView} />
      <Route path="/dashboard/create" component={DashboardCreate} />
      <Route path="/dashboard/create/form/:id" component={FormBuilder} />
      <Route path="/dashboard/grow" component={DashboardGrow} />
      
      {/* External Client Route */}
      <Route path="/c/:token" component={ClientView} />
      
      {/* Client Onboarding Form */}
      <Route path="/f/client-onboarding" component={ClientOnboarding} />
      
      {/* Public Form Routes */}
      <Route path="/f/:slug" component={PublicForm} />
      <Route path="/f/:slug/thanks" component={PublicForm} />
      
      <Route component={NotFound} />
    </Switch>
  );
}

function Router() {
  const { isPublicDomain, isLoading } = useIsPublicDomain();

  if (isLoading) {
    return (
      <div className="min-h-screen bg-neutral-950 flex items-center justify-center">
        <Loader2 className="w-8 h-8 animate-spin text-primary" />
      </div>
    );
  }

  return isPublicDomain ? <PublicDomainRouter /> : <AdminRouter />;
}

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <TooltipProvider>
        <Toaster />
        <Router />
      </TooltipProvider>
    </QueryClientProvider>
  );
}

export default App;
