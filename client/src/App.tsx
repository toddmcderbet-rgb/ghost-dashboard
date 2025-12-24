import { Switch, Route } from "wouter";
import { queryClient } from "./lib/queryClient";
import { QueryClientProvider } from "@tanstack/react-query";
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

function Router() {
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
      
      {/* Public Form Routes - handling wildcard manually in component or specifically here */}
      <Route path="/f/:slug" component={PublicForm} />
      <Route path="/f/:slug/thanks" component={PublicForm} />
      
      <Route component={NotFound} />
    </Switch>
  );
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
