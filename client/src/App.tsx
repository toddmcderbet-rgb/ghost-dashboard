import { Switch, Route, Redirect, useLocation } from "wouter";
import { queryClient } from "./lib/queryClient";
import { QueryClientProvider, useQuery } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import NotFound from "@/pages/not-found";

import AuthPage from "@/pages/auth";
import DashboardView from "@/pages/dashboard-view";
import DashboardCreate from "@/pages/dashboard-create";
import DashboardGrow from "@/pages/dashboard-grow";
import GamifyAdmin from "@/pages/gamify-admin";
import GamifyPublic from "@/pages/gamify-public";
import ProposalsAdmin from "@/pages/proposals-admin";
import ProposalPublic from "@/pages/proposal-public";
import ClientView from "@/pages/client-view";
import PublicForm from "@/pages/public-form";
import ClientOnboarding from "@/pages/client-onboarding";
import BookDemo from "@/pages/book-demo";
import FormBuilder from "@/pages/form-builder";
import PublicLanding from "@/pages/public-landing";
import InternalLandingPublic from "@/pages/internal-landing-public";
import LandingPageEditor from "@/pages/landing-page-editor";
import InternalPipeline from "@/pages/internal-pipeline";
import DashboardScraper from "@/pages/dashboard-scraper";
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

function useAuth() {
  const { data, isLoading } = useQuery({
    queryKey: ["authCheck"],
    queryFn: async () => {
      const response = await fetch("/api/auth/check", {
        credentials: "include",
      });
      if (!response.ok) return { authenticated: false };
      return response.json();
    },
    staleTime: 30000, // Check every 30 seconds
  });
  return { isAuthenticated: data?.authenticated ?? false, isLoading };
}

function ProtectedRoute({ component: Component }: { component: React.ComponentType }) {
  const { isAuthenticated, isLoading } = useAuth();
  
  if (isLoading) {
    return (
      <div className="min-h-screen bg-neutral-950 flex items-center justify-center">
        <Loader2 className="w-8 h-8 animate-spin text-primary" />
      </div>
    );
  }
  
  if (!isAuthenticated) {
    return <Redirect to="/" />;
  }
  
  return <Component />;
}

function PublicDomainRouter() {
  return (
    <Switch>
      <Route path="/" component={PublicLanding} />
      <Route path="/f/:slug" component={PublicForm} />
      <Route path="/f/:slug/thanks" component={PublicForm} />
      <Route path="/thanks/:slug" component={PublicForm} />
      <Route path="/p/:slug" component={ProposalPublic} />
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
      
      {/* Protected Dashboard Routes */}
      <Route path="/dashboard">
        {() => <ProtectedRoute component={DashboardView} />}
      </Route>
      <Route path="/dashboard/create">
        {() => <ProtectedRoute component={DashboardCreate} />}
      </Route>
      <Route path="/dashboard/create/form/:id">
        {() => <ProtectedRoute component={FormBuilder} />}
      </Route>
      <Route path="/dashboard/grow">
        {() => <ProtectedRoute component={DashboardGrow} />}
      </Route>
      <Route path="/dashboard/gamify">
        {() => <ProtectedRoute component={GamifyAdmin} />}
      </Route>
      <Route path="/dashboard/proposals">
        {() => <ProtectedRoute component={ProposalsAdmin} />}
      </Route>
      <Route path="/dashboard/internal-pipeline">
        {() => <ProtectedRoute component={InternalPipeline} />}
      </Route>
      <Route path="/dashboard/scraper">
        {() => <ProtectedRoute component={DashboardScraper} />}
      </Route>
      
      {/* Gamify Public Route (no auth) */}
      <Route path="/g/:slug" component={GamifyPublic} />
      
      {/* Proposal Public Route (no auth) */}
      <Route path="/p/:slug" component={ProposalPublic} />
      
      {/* Internal Landing Pages (public) */}
      <Route path="/takeoff" component={InternalLandingPublic} />
      <Route path="/takeoff/:slug" component={InternalLandingPublic} />
      
      {/* Landing Page Editor (admin) */}
      <Route path="/dashboard/landing-pages/:id">
        {() => <ProtectedRoute component={LandingPageEditor} />}
      </Route>
      
      {/* External Client Route (token-based, no auth needed) */}
      <Route path="/c/:token" component={ClientView} />
      
      {/* Client Onboarding Form (public) */}
      <Route path="/f/client-onboarding" component={ClientOnboarding} />
      
      {/* Book a Demo Form (public) */}
      <Route path="/f/book-demo" component={BookDemo} />
      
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
