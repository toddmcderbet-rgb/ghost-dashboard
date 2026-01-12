import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { DashboardLayout } from "@/components/layout/DashboardLayout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Trophy, Plus, Trash2, Copy, ExternalLink, Check } from "lucide-react";
import { format } from "date-fns";
import type { GamifyLeaderboard } from "@shared/schema";

export default function GamifyAdmin() {
  const queryClient = useQueryClient();
  const [createModalOpen, setCreateModalOpen] = useState(false);
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [selectedLeaderboard, setSelectedLeaderboard] = useState<GamifyLeaderboard | null>(null);
  const [newName, setNewName] = useState("");
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const { data: leaderboards = [], isLoading } = useQuery({
    queryKey: ["gamify-leaderboards"],
    queryFn: async () => {
      const res = await fetch("/api/gamify/admin/leaderboards");
      if (!res.ok) throw new Error("Failed to fetch leaderboards");
      return res.json() as Promise<GamifyLeaderboard[]>;
    },
  });

  const createMutation = useMutation({
    mutationFn: async (name: string) => {
      const res = await fetch("/api/gamify/admin/leaderboards", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name }),
      });
      if (!res.ok) throw new Error("Failed to create leaderboard");
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["gamify-leaderboards"] });
      setCreateModalOpen(false);
      setNewName("");
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      const res = await fetch(`/api/gamify/admin/leaderboards/${id}`, {
        method: "DELETE",
      });
      if (!res.ok) throw new Error("Failed to delete leaderboard");
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["gamify-leaderboards"] });
      setDeleteDialogOpen(false);
      setSelectedLeaderboard(null);
    },
  });

  const handleCopyUrl = (slug: string, id: string) => {
    const url = `${window.location.origin}/g/${slug}`;
    navigator.clipboard.writeText(url);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  const handleCreate = () => {
    if (newName.trim()) {
      createMutation.mutate(newName.trim());
    }
  };

  const handleDelete = (leaderboard: GamifyLeaderboard) => {
    setSelectedLeaderboard(leaderboard);
    setDeleteDialogOpen(true);
  };

  const confirmDelete = () => {
    if (selectedLeaderboard) {
      deleteMutation.mutate(selectedLeaderboard.id);
    }
  };

  return (
    <DashboardLayout>
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold flex items-center gap-2">
              <Trophy className="w-6 h-6 text-yellow-500" />
              Gamify Leaderboards
            </h1>
            <p className="text-muted-foreground mt-1">
              Create and manage public sales leaderboards
            </p>
          </div>
          <Button onClick={() => setCreateModalOpen(true)} data-testid="button-create-leaderboard">
            <Plus className="w-4 h-4 mr-2" />
            Create Leaderboard
          </Button>
        </div>

        <Card>
          <CardHeader>
            <CardTitle className="text-lg">Active Leaderboards</CardTitle>
          </CardHeader>
          <CardContent>
            {isLoading ? (
              <div className="text-center py-8 text-muted-foreground">Loading...</div>
            ) : leaderboards.length === 0 ? (
              <div className="text-center py-8 text-muted-foreground">
                No leaderboards yet. Create one to get started!
              </div>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Name</TableHead>
                    <TableHead>Slug</TableHead>
                    <TableHead>Created</TableHead>
                    <TableHead className="w-40">Public URL</TableHead>
                    <TableHead className="w-24 text-center">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {leaderboards.map((lb) => (
                    <TableRow key={lb.id} data-testid={`row-leaderboard-${lb.id}`}>
                      <TableCell className="font-medium">{lb.name}</TableCell>
                      <TableCell>
                        <Badge variant="outline" className="font-mono text-xs">
                          {lb.slug}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-muted-foreground text-sm">
                        {format(new Date(lb.createdAt), "MMM d, yyyy")}
                      </TableCell>
                      <TableCell>
                        <div className="flex items-center gap-2">
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => handleCopyUrl(lb.slug, lb.id)}
                            data-testid={`button-copy-url-${lb.id}`}
                          >
                            {copiedId === lb.id ? (
                              <Check className="w-4 h-4 text-green-500" />
                            ) : (
                              <Copy className="w-4 h-4" />
                            )}
                          </Button>
                          <a
                            href={`/g/${lb.slug}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-primary hover:text-primary/80"
                          >
                            <ExternalLink className="w-4 h-4" />
                          </a>
                        </div>
                      </TableCell>
                      <TableCell>
                        <div className="flex items-center justify-center">
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => handleDelete(lb)}
                            className="text-destructive hover:text-destructive"
                            data-testid={`button-delete-${lb.id}`}
                          >
                            <Trash2 className="w-4 h-4" />
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </CardContent>
        </Card>
      </div>

      <Dialog open={createModalOpen} onOpenChange={setCreateModalOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Create New Leaderboard</DialogTitle>
          </DialogHeader>
          <div className="py-4">
            <Input
              placeholder="Leaderboard name (e.g., Mosquito Guido)"
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && handleCreate()}
              data-testid="input-leaderboard-name"
            />
            <p className="text-xs text-muted-foreground mt-2">
              A URL-friendly slug will be auto-generated from this name.
            </p>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setCreateModalOpen(false)}>
              Cancel
            </Button>
            <Button
              onClick={handleCreate}
              disabled={!newName.trim() || createMutation.isPending}
              data-testid="button-confirm-create"
            >
              {createMutation.isPending ? "Creating..." : "Create"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <AlertDialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete Leaderboard</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to delete "{selectedLeaderboard?.name}"? This will hide the leaderboard from public view.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={confirmDelete}
              className="bg-red-600 hover:bg-red-700 text-white"
              disabled={deleteMutation.isPending}
            >
              {deleteMutation.isPending ? "Deleting..." : "Delete"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </DashboardLayout>
  );
}
