import { useState } from "react";
import { useRoute } from "wouter";
import { useQuery } from "@tanstack/react-query";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { FileText, LayoutGrid, Users, ShieldAlert, DollarSign, Loader2 } from "lucide-react";
import { ScriptPanel } from "@/components/panels/ScriptPanel";
import { StoryboardPanel } from "@/components/panels/StoryboardPanel";
import { ContinuityPanel } from "@/components/panels/ContinuityPanel";
import { SafetyPanel } from "@/components/panels/SafetyPanel";
import { CostPanel } from "@/components/panels/CostPanel";
import type { Project, Shot, Character, Location, Prop, SafetyFlag } from "@shared/schema";

export default function ProjectWorkspace() {
  const [, params] = useRoute("/project/:id");
  const projectId = Number(params?.id);
  const [activeTab, setActiveTab] = useState("script");

  const { data: project, isLoading: projectLoading } = useQuery<Project>({
    queryKey: ["/api/projects", projectId],
  });

  const { data: shots = [] } = useQuery<Shot[]>({
    queryKey: ["/api/projects", projectId, "shots"],
    enabled: !!project,
  });

  const { data: characters = [] } = useQuery<Character[]>({
    queryKey: ["/api/projects", projectId, "characters"],
    enabled: !!project,
  });

  const { data: locations = [] } = useQuery<Location[]>({
    queryKey: ["/api/projects", projectId, "locations"],
    enabled: !!project,
  });

  const { data: props = [] } = useQuery<Prop[]>({
    queryKey: ["/api/projects", projectId, "props"],
    enabled: !!project,
  });

  const { data: safetyFlags = [] } = useQuery<SafetyFlag[]>({
    queryKey: ["/api/projects", projectId, "safety"],
    enabled: !!project,
  });

  if (projectLoading) {
    return (
      <div className="max-w-[1440px] mx-auto px-4 py-16 flex justify-center">
        <Loader2 className="w-6 h-6 animate-spin text-muted-foreground" />
      </div>
    );
  }

  if (!project) {
    return (
      <div className="max-w-[1440px] mx-auto px-4 py-16 text-center">
        <p className="text-muted-foreground">Production not found.</p>
      </div>
    );
  }

  const unresolvedFlags = safetyFlags.filter((f) => !f.resolved);
  const blockFlags = unresolvedFlags.filter((f) => f.severity === "block");

  return (
    <div className="max-w-[1440px] mx-auto px-4 py-4">
      <div className="mb-4 flex items-center justify-between">
        <div>
          <h1 className="text-lg font-semibold" data-testid="project-title">{project.name}</h1>
          <p className="text-xs text-muted-foreground">
            {shots.length} shot{shots.length !== 1 ? "s" : ""} &middot;{" "}
            {characters.length} character{characters.length !== 1 ? "s" : ""} &middot;{" "}
            {locations.length} location{locations.length !== 1 ? "s" : ""}
            {unresolvedFlags.length > 0 && (
              <span className={blockFlags.length > 0 ? "text-red-400" : "text-amber-400"}>
                {" "}&middot; {unresolvedFlags.length} safety flag{unresolvedFlags.length !== 1 ? "s" : ""}
              </span>
            )}
          </p>
        </div>
      </div>

      <Tabs value={activeTab} onValueChange={setActiveTab}>
        <TabsList className="mb-4 bg-muted/50" data-testid="workspace-tabs">
          <TabsTrigger value="script" className="gap-1.5 text-xs" data-testid="tab-script">
            <FileText className="w-3.5 h-3.5" />
            Script
          </TabsTrigger>
          <TabsTrigger value="storyboard" className="gap-1.5 text-xs" data-testid="tab-storyboard">
            <LayoutGrid className="w-3.5 h-3.5" />
            Storyboard
          </TabsTrigger>
          <TabsTrigger value="continuity" className="gap-1.5 text-xs" data-testid="tab-continuity">
            <Users className="w-3.5 h-3.5" />
            Continuity
          </TabsTrigger>
          <TabsTrigger value="safety" className="gap-1.5 text-xs" data-testid="tab-safety">
            <ShieldAlert className="w-3.5 h-3.5" />
            Safety
            {unresolvedFlags.length > 0 && (
              <span className={`ml-1 px-1.5 py-0.5 rounded-full text-[10px] font-medium ${
                blockFlags.length > 0
                  ? "bg-red-500/20 text-red-400"
                  : "bg-amber-500/20 text-amber-400"
              }`}>
                {unresolvedFlags.length}
              </span>
            )}
          </TabsTrigger>
          <TabsTrigger value="costs" className="gap-1.5 text-xs" data-testid="tab-costs">
            <DollarSign className="w-3.5 h-3.5" />
            Costs
          </TabsTrigger>
        </TabsList>

        <TabsContent value="script">
          <ScriptPanel projectId={projectId} project={project} />
        </TabsContent>
        <TabsContent value="storyboard">
          <StoryboardPanel projectId={projectId} shots={shots} safetyFlags={safetyFlags} />
        </TabsContent>
        <TabsContent value="continuity">
          <ContinuityPanel
            projectId={projectId}
            characters={characters}
            locations={locations}
            props={props}
            shots={shots}
          />
        </TabsContent>
        <TabsContent value="safety">
          <SafetyPanel projectId={projectId} safetyFlags={safetyFlags} shots={shots} />
        </TabsContent>
        <TabsContent value="costs">
          <CostPanel projectId={projectId} shots={shots} />
        </TabsContent>
      </Tabs>
    </div>
  );
}
