import { useState, useMemo } from "react";
import { useLocation } from "wouter";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Lock, AlertCircle } from "lucide-react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import ghostLogo from "@assets/Logo_1766539092102.png";

function FloatingGhost({ style, delay, duration, size }: { style: React.CSSProperties; delay: number; duration: number; size: number }) {
  return (
    <img 
      src={ghostLogo} 
      alt="" 
      className="absolute opacity-10 pointer-events-none"
      style={{
        ...style,
        width: size,
        height: size,
        animation: `float ${duration}s ease-in-out ${delay}s infinite`,
      }}
    />
  );
}

export default function AuthPage() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [, setLocation] = useLocation();
  const queryClient = useQueryClient();

  const ghosts = useMemo(() => {
    const positions = [
      { top: '5%', left: '10%' },
      { top: '15%', right: '15%' },
      { top: '35%', left: '5%' },
      { top: '60%', right: '8%' },
      { top: '75%', left: '12%' },
      { top: '85%', right: '20%' },
      { top: '25%', left: '80%' },
      { top: '45%', right: '85%' },
      { top: '70%', left: '75%' },
      { top: '10%', left: '45%' },
      { top: '90%', left: '50%' },
      { top: '50%', left: '3%' },
    ];
    
    return positions.map((pos, i) => ({
      style: pos,
      delay: i * 0.5,
      duration: 4 + (i % 3),
      size: 30 + (i % 4) * 15,
    }));
  }, []);

  const loginMutation = useMutation({
    mutationFn: async (credentials: { email: string; password: string }) => {
      const response = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(credentials),
        credentials: "include",
      });
      if (!response.ok) {
        throw new Error("Invalid credentials");
      }
      return response.json();
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["authCheck"] });
      window.location.href = "/dashboard";
    },
    onError: () => {
      setError("Invalid email or password");
    },
  });

  const handleLogin = (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    loginMutation.mutate({ email, password });
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-background p-4 relative overflow-hidden">
      <style>{`
        @keyframes float {
          0%, 100% { transform: translateY(0) rotate(0deg); }
          25% { transform: translateY(-15px) rotate(5deg); }
          50% { transform: translateY(-25px) rotate(0deg); }
          75% { transform: translateY(-10px) rotate(-5deg); }
        }
      `}</style>
      
      <div className="absolute top-0 left-0 w-full h-full bg-[radial-gradient(ellipse_at_top,_var(--tw-gradient-stops))] from-neutral-900 via-background to-background z-0" />
      
      {ghosts.map((ghost, i) => (
        <FloatingGhost key={i} {...ghost} />
      ))}
      
      <div className="w-full max-w-md relative z-10">
        <div className="text-center mb-8">
          <h1 className="text-4xl font-bold tracking-tighter mb-2">
            <span className="text-primary">GHOST</span> LEADS
          </h1>
          <p className="text-muted-foreground text-sm tracking-widest uppercase">
            Internal Access Only
          </p>
        </div>

        <Card className="border-border shadow-lg bg-card/50 backdrop-blur-sm">
          <CardHeader>
            <CardTitle className="text-xl">Command Center Login</CardTitle>
            <CardDescription>Enter your credentials to access the hub.</CardDescription>
          </CardHeader>
          <form onSubmit={handleLogin}>
            <CardContent className="space-y-4">
              {error && (
                <div className="flex items-center gap-2 text-destructive text-sm p-3 bg-destructive/10 rounded-md" data-testid="error-message">
                  <AlertCircle className="w-4 h-4" />
                  {error}
                </div>
              )}
              <div className="space-y-2">
                <Label htmlFor="email">Email</Label>
                <Input 
                  id="email" 
                  type="email" 
                  placeholder="admin@ghostmedia.online" 
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="bg-background/50"
                  required
                  data-testid="input-email"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="password">Password</Label>
                <Input 
                  id="password" 
                  type="password" 
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="bg-background/50"
                  required
                  data-testid="input-password"
                />
              </div>
            </CardContent>
            <CardFooter>
              <Button type="submit" className="w-full" disabled={loginMutation.isPending} data-testid="button-login">
                {loginMutation.isPending ? "Authenticating..." : "Enter System"}
              </Button>
            </CardFooter>
          </form>
        </Card>
        
        <div className="mt-8 text-center text-xs text-muted-foreground font-mono flex items-center justify-center gap-2">
          <Lock className="w-3 h-3" />
          SECURE CONNECTION ENCRYPTED
        </div>
      </div>
    </div>
  );
}
