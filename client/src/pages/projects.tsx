import { useState } from "react";
import { useLocation } from "wouter";
import { useQuery, useMutation } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Plus, Film, Trash2, ArrowRight, Loader2 } from "lucide-react";
import { apiRequest, queryClient } from "@/lib/queryClient";
import type { Project } from "@shared/schema";

export default function ProjectsPage() {
  const [, navigate] = useLocation();
  const [newName, setNewName] = useState("");
  const [showCreate, setShowCreate] = useState(false);

  const { data: projects = [], isLoading } = useQuery<Project[]>({
    queryKey: ["/api/projects"],
  });

  const createMutation = useMutation({
    mutationFn: async (name: string) => {
      const res = await apiRequest("POST", "/api/projects", { name });
      return res.json() as Promise<Project>;
    },
    onSuccess: (project) => {
      queryClient.invalidateQueries({ queryKey: ["/api/projects"] });
      navigate(`/project/${project.id}`);
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: number) => {
      await apiRequest("DELETE", `/api/projects/${id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/projects"] });
    },
  });

  const handleCreate = () => {
    if (newName.trim()) {
      createMutation.mutate(newName.trim());
    }
  };

  return (
    <div className="max-w-3xl mx-auto px-4 py-12">
      <div className="mb-8">
        <h1 className="text-xl font-semibold mb-1" data-testid="page-title">Productions</h1>
        <p className="text-sm text-muted-foreground">
          Plan AI video productions. Parse scripts, build storyboards, track continuity, and estimate costs.
        </p>
      </div>

      {showCreate ? (
        <Card className="p-4 mb-6 border-dashed border-primary/30 bg-primary/5">
          <div className="flex gap-2">
            <Input
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              placeholder="Production name..."
              className="flex-1"
              autoFocus
              onKeyDown={(e) => e.key === "Enter" && handleCreate()}
              data-testid="input-project-name"
            />
            <Button onClick={handleCreate} size="sm" disabled={createMutation.isPending} data-testid="button-create">
              {createMutation.isPending ? <Loader2 className="w-4 h-4 animate-spin" /> : "Create"}
            </Button>
            <Button variant="ghost" size="sm" onClick={() => setShowCreate(false)} data-testid="button-cancel-create">
              Cancel
            </Button>
          </div>
        </Card>
      ) : (
        <Button
          onClick={() => setShowCreate(true)}
          variant="outline"
          className="mb-6 gap-2 border-dashed"
          data-testid="button-new-project"
        >
          <Plus className="w-4 h-4" />
          New Production
        </Button>
      )}

      {isLoading ? (
        <div className="flex justify-center py-12">
          <Loader2 className="w-6 h-6 animate-spin text-muted-foreground" />
        </div>
      ) : projects.length === 0 ? (
        <Card className="p-8 text-center border-dashed">
          <Film className="w-8 h-8 text-muted-foreground mx-auto mb-3" />
          <p className="text-sm text-muted-foreground mb-1">No productions yet</p>
          <p className="text-xs text-muted-foreground">Create a production to start planning your AI video project.</p>
        </Card>
      ) : (
        <div className="space-y-2">
          {projects.map((project) => (
            <Card
              key={project.id}
              className="p-3 flex items-center justify-between group hover:bg-accent/50 transition-colors cursor-pointer"
              onClick={() => navigate(`/project/${project.id}`)}
              data-testid={`card-project-${project.id}`}
            >
              <div className="flex items-center gap-3">
                <div className="w-8 h-8 rounded bg-primary/10 flex items-center justify-center">
                  <Film className="w-4 h-4 text-primary" />
                </div>
                <div>
                  <p className="text-sm font-medium">{project.name}</p>
                  <p className="text-xs text-muted-foreground capitalize">{project.status}</p>
                </div>
              </div>
              <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                <Button
                  variant="ghost"
                  size="sm"
                  className="h-7 w-7 p-0 text-muted-foreground hover:text-destructive"
                  onClick={(e) => {
                    e.stopPropagation();
                    deleteMutation.mutate(project.id);
                  }}
                  data-testid={`button-delete-${project.id}`}
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </Button>
                <ArrowRight className="w-4 h-4 text-muted-foreground" />
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
