import { Link, useLocation } from "wouter";
import { cn } from "@/lib/utils";
import { 
  LayoutDashboard, 
  PlusCircle, 
  Users, 
  LogOut, 
  Database,
  ShieldAlert,
  Trophy,
  FileText,
  Bot
} from "lucide-react";
import ghostLogo from "@assets/Local_Yard_Pros_(1)_1766534506860.png";

interface SidebarProps {
  className?: string;
}

export function Sidebar({ className }: SidebarProps) {
  const [location] = useLocation();

  const navItems = [
    { href: "/dashboard", label: "Overview", icon: LayoutDashboard },
    { href: "/dashboard/create", label: "Create & Build", icon: PlusCircle },
    { href: "/dashboard/grow", label: "Internal Leads", icon: Users },
    { href: "/dashboard/scraper", label: "Ghost Scraper", icon: Bot },
    { href: "/dashboard/gamify", label: "Gamify", icon: Trophy },
    { href: "/dashboard/proposals", label: "Send a Proposal", icon: FileText },
  ];

  return (
    <div className={cn("flex flex-col h-screen border-r border-border bg-sidebar text-sidebar-foreground w-64 fixed left-0 top-0", className)}>
      <div className="p-6 border-b border-sidebar-border">
        <h1 className="text-xl font-bold tracking-tight flex items-center gap-2">
          <img src={ghostLogo} alt="Ghost Leads" className="w-6 h-6 object-contain" />
          <span className="text-primary">GHOST</span> LEADS
        </h1>
        <p className="text-xs text-muted-foreground mt-1 tracking-widest uppercase">PPL Command Center</p>
      </div>

      <nav className="flex-1 p-4 space-y-2">
        {navItems.map((item) => {
          const isActive = location === item.href;
          return (
            <Link 
              key={item.href} 
              href={item.href}
              className={cn(
                "flex items-center gap-3 px-3 py-2.5 rounded-md text-sm font-medium transition-all duration-200",
                isActive 
                  ? "bg-sidebar-accent text-sidebar-accent-foreground shadow-sm border border-sidebar-border/50" 
                  : "text-muted-foreground hover:bg-sidebar-accent/50 hover:text-foreground"
              )}
            >
              <item.icon className="w-4 h-4" />
              {item.label}
            </Link>
          );
        })}
      </nav>

      <div className="p-4 border-t border-sidebar-border">
        <div className="bg-sidebar-accent/30 rounded-md p-3 mb-4 border border-sidebar-border/50">
          <div className="flex items-center gap-2 text-xs font-mono text-muted-foreground mb-2">
            <ShieldAlert className="w-3 h-3 text-amber-500" />
            <span>SYSTEM STATUS</span>
          </div>
          <div className="flex justify-between items-center text-xs">
            <span>API</span>
            <span className="text-green-500 font-bold">ONLINE</span>
          </div>
          <div className="flex justify-between items-center text-xs mt-1">
            <span>WEBHOOKS</span>
            <span className="text-green-500 font-bold">ACTIVE</span>
          </div>
        </div>

        <Link 
          href="/"
          className="flex items-center gap-2 text-sm text-muted-foreground hover:text-destructive transition-colors px-2 py-1"
        >
          <LogOut className="w-4 h-4" />
          Logout
        </Link>
      </div>
    </div>
  );
}

export function DashboardLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen bg-background text-foreground flex">
      <Sidebar />
      <main className="flex-1 ml-64 p-8 overflow-y-auto h-screen">
        <div className="max-w-6xl mx-auto space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-500">
          {children}
        </div>
      </main>
    </div>
  );
}
