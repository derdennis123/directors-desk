import { useState } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import {
  ChevronDown,
  ChevronUp,
  Copy,
  Trash2,
  ShieldAlert,
  Camera,
  Clock,
  ArrowRight,
  LayoutGrid,
  Video,
  Loader2,
  Play,
  AlertCircle,
  RefreshCw,
} from "lucide-react";
import { apiRequest, queryClient } from "@/lib/queryClient";
import type { Shot, SafetyFlag } from "@shared/schema";

interface StoryboardPanelProps {
  projectId: number;
  shots: Shot[];
  safetyFlags: SafetyFlag[];
}

const SHOT_LABELS: Record<string, string> = {
  wide: "Wide",
  medium: "Medium",
  close: "Close-up",
  extreme_close: "Extreme CU",
  aerial: "Aerial",
  tracking: "Tracking",
};

const CAMERA_LABELS: Record<string, string> = {
  static: "Static",
  pan: "Pan",
  tilt: "Tilt",
  dolly: "Dolly",
  crane: "Crane",
  handheld: "Handheld",
  orbit: "Orbit",
};

const TRANSITION_LABELS: Record<string, string> = {
  cut: "Cut",
  dissolve: "Dissolve",
  fade: "Fade",
  wipe: "Wipe",
};

export function StoryboardPanel({ projectId, shots, safetyFlags }: StoryboardPanelProps) {
  const [expandedShot, setExpandedShot] = useState<number | null>(null);
  const [showVariants, setShowVariants] = useState<number | null>(null);
  const [selectedModel, setSelectedModel] = useState("minimax-video");

  const { data: videoModels = [] } = useQuery<{ id: string; name: string }[]>({
    queryKey: ["/api/video-models"],
  });

  const updateShotMutation = useMutation({
    mutationFn: async ({ id, data }: { id: number; data: Record<string, unknown> }) => {
      const res = await apiRequest("PATCH", `/api/shots/${id}`, data);
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/projects", projectId, "shots"] });
    },
  });

  const deleteShotMutation = useMutation({
    mutationFn: async (id: number) => {
      await apiRequest("DELETE", `/api/shots/${id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/projects", projectId] });
    },
  });

  const rescanMutation = useMutation({
    mutationFn: async (id: number) => {
      const res = await apiRequest("POST", `/api/shots/${id}/scan`);
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/projects", projectId, "safety"] });
    },
  });

  const generateVideoMutation = useMutation({
    mutationFn: async ({ shotId, model }: { shotId: number; model: string }) => {
      const res = await apiRequest("POST", `/api/shots/${shotId}/generate-video`, { model });
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/projects", projectId, "shots"] });
    },
  });

  if (shots.length === 0) {
    return (
      <Card className="p-8 text-center border-dashed">
        <LayoutGrid className="w-8 h-8 text-muted-foreground mx-auto mb-3" />
        <p className="text-sm text-muted-foreground mb-1">No shots yet</p>
        <p className="text-xs text-muted-foreground">Parse a script in the Script tab to generate your storyboard.</p>
      </Card>
    );
  }

  const totalDuration = shots.reduce((sum, s) => sum + s.duration, 0);

  return (
    <div className="space-y-3">
      {/* Header with model selector */}
      <div className="flex items-center justify-between mb-2">
        <p className="text-xs text-muted-foreground">
          {shots.length} shots &middot; {Math.floor(totalDuration / 60)}m {totalDuration % 60}s total
        </p>
        <div className="flex items-center gap-2">
          <label className="text-[10px] font-medium text-muted-foreground uppercase tracking-wider">Model:</label>
          <Select value={selectedModel} onValueChange={setSelectedModel}>
            <SelectTrigger className="text-xs h-7 w-[160px]">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {videoModels.length > 0 ? (
                videoModels.map((m) => (
                  <SelectItem key={m.id} value={m.id} className="text-xs">{m.name}</SelectItem>
                ))
              ) : (
                <>
                  <SelectItem value="minimax-video" className="text-xs">Minimax Video</SelectItem>
                  <SelectItem value="kling-2.1" className="text-xs">Kling 2.1</SelectItem>
                  <SelectItem value="hunyuan-video" className="text-xs">Hunyuan Video</SelectItem>
                </>
              )}
            </SelectContent>
          </Select>
        </div>
      </div>

      {shots.map((shot, idx) => {
        const shotFlags = safetyFlags.filter((f) => f.shotId === shot.id && !f.resolved);
        const isExpanded = expandedShot === shot.id;
        const isVariantsOpen = showVariants === shot.id;
        const isGenerating = shot.videoStatus === "generating" || 
          (generateVideoMutation.isPending && generateVideoMutation.variables?.shotId === shot.id);

        return (
          <div key={shot.id}>
            <Card
              className={`overflow-hidden transition-all ${
                shotFlags.some((f) => f.severity === "block")
                  ? "border-red-500/30"
                  : shotFlags.length > 0
                  ? "border-amber-500/20"
                  : ""
              }`}
              data-testid={`shot-card-${shot.id}`}
            >
              {/* Shot Header */}
              <div
                className="p-3 flex items-center gap-3 cursor-pointer hover:bg-accent/30 transition-colors"
                onClick={() => setExpandedShot(isExpanded ? null : shot.id)}
              >
                <div className="w-8 h-8 rounded bg-muted flex items-center justify-center text-xs font-mono font-medium text-muted-foreground shrink-0">
                  {idx + 1}
                </div>

                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 mb-0.5">
                    {shot.sceneHeading && (
                      <span className="text-xs font-mono font-medium text-primary truncate">
                        {shot.sceneHeading}
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-muted-foreground truncate">
                    {shot.action || shot.dialogue || shot.prompt}
                  </p>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  {shot.videoStatus === "done" && (
                    <Badge className="text-[10px] gap-1 bg-emerald-500/15 text-emerald-400 border-0">
                      <Play className="w-2.5 h-2.5" />
                      Video
                    </Badge>
                  )}
                  {shot.videoStatus === "generating" && (
                    <Badge className="text-[10px] gap-1 bg-blue-500/15 text-blue-400 border-0">
                      <Loader2 className="w-2.5 h-2.5 animate-spin" />
                      Rendering
                    </Badge>
                  )}
                  {shot.videoStatus === "error" && (
                    <Badge className="text-[10px] gap-1 bg-red-500/15 text-red-400 border-0">
                      <AlertCircle className="w-2.5 h-2.5" />
                      Error
                    </Badge>
                  )}
                  <Badge variant="secondary" className={`text-[10px] shot-${shot.shotType}`}>
                    {SHOT_LABELS[shot.shotType] || shot.shotType}
                  </Badge>
                  <Badge variant="secondary" className="text-[10px] gap-1">
                    <Camera className="w-2.5 h-2.5" />
                    {CAMERA_LABELS[shot.cameraMovement] || shot.cameraMovement}
                  </Badge>
                  <Badge variant="secondary" className="text-[10px] gap-1">
                    <Clock className="w-2.5 h-2.5" />
                    {shot.duration}s
                  </Badge>
                  {shotFlags.length > 0 && (
                    <Badge variant="secondary" className={`text-[10px] gap-1 ${
                      shotFlags.some((f) => f.severity === "block")
                        ? "bg-red-500/15 text-red-400"
                        : "bg-amber-500/15 text-amber-400"
                    }`}>
                      <ShieldAlert className="w-2.5 h-2.5" />
                      {shotFlags.length}
                    </Badge>
                  )}
                  {isExpanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                </div>
              </div>

              {/* Expanded Shot Details */}
              {isExpanded && (
                <div className="border-t border-border/50 p-3 space-y-3 bg-card/50">
                  {/* Video Preview */}
                  {shot.videoStatus === "done" && shot.videoUrl && (
                    <div>
                      <label className="text-[10px] font-medium text-muted-foreground uppercase tracking-wider mb-1 block">
                        Generated Video
                      </label>
                      <div className="rounded overflow-hidden border border-border/50 bg-black">
                        <video
                          src={shot.videoUrl}
                          controls
                          className="w-full max-h-[300px]"
                          data-testid={`video-player-${shot.id}`}
                        />
                      </div>
                      <p className="text-[10px] text-muted-foreground mt-1">
                        Model: {shot.videoModel || "unknown"}
                      </p>
                    </div>
                  )}

                  {/* Video Error */}
                  {shot.videoStatus === "error" && shot.videoError && (
                    <Card className="p-2 bg-red-500/5 border-red-500/20">
                      <div className="flex items-start gap-2 text-xs">
                        <AlertCircle className="w-3.5 h-3.5 text-red-400 mt-0.5 shrink-0" />
                        <div>
                          <p className="font-medium text-red-400 mb-0.5">Generation failed</p>
                          <p className="text-muted-foreground">{shot.videoError}</p>
                        </div>
                      </div>
                    </Card>
                  )}

                  {/* Prompt */}
                  <div>
                    <label className="text-[10px] font-medium text-muted-foreground uppercase tracking-wider mb-1 block">
                      Generation Prompt
                    </label>
                    <Textarea
                      value={shot.prompt}
                      onChange={(e) => updateShotMutation.mutate({ id: shot.id, data: { prompt: e.target.value } })}
                      className="text-xs min-h-[80px] font-mono"
                      data-testid={`prompt-${shot.id}`}
                    />
                  </div>

                  {/* Controls Row */}
                  <div className="grid grid-cols-4 gap-2">
                    <div>
                      <label className="text-[10px] font-medium text-muted-foreground uppercase tracking-wider mb-1 block">
                        Shot Type
                      </label>
                      <Select
                        value={shot.shotType}
                        onValueChange={(v) => updateShotMutation.mutate({ id: shot.id, data: { shotType: v } })}
                      >
                        <SelectTrigger className="text-xs h-8">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {Object.entries(SHOT_LABELS).map(([k, v]) => (
                            <SelectItem key={k} value={k} className="text-xs">{v}</SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                    <div>
                      <label className="text-[10px] font-medium text-muted-foreground uppercase tracking-wider mb-1 block">
                        Camera
                      </label>
                      <Select
                        value={shot.cameraMovement}
                        onValueChange={(v) => updateShotMutation.mutate({ id: shot.id, data: { cameraMovement: v } })}
                      >
                        <SelectTrigger className="text-xs h-8">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {Object.entries(CAMERA_LABELS).map(([k, v]) => (
                            <SelectItem key={k} value={k} className="text-xs">{v}</SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                    <div>
                      <label className="text-[10px] font-medium text-muted-foreground uppercase tracking-wider mb-1 block">
                        Duration
                      </label>
                      <Select
                        value={String(shot.duration)}
                        onValueChange={(v) => updateShotMutation.mutate({ id: shot.id, data: { duration: Number(v) } })}
                      >
                        <SelectTrigger className="text-xs h-8">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {[4, 6, 8, 10, 12, 16, 20].map((d) => (
                            <SelectItem key={d} value={String(d)} className="text-xs">{d}s</SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                    <div>
                      <label className="text-[10px] font-medium text-muted-foreground uppercase tracking-wider mb-1 block">
                        Transition
                      </label>
                      <Select
                        value={shot.transition}
                        onValueChange={(v) => updateShotMutation.mutate({ id: shot.id, data: { transition: v } })}
                      >
                        <SelectTrigger className="text-xs h-8">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {Object.entries(TRANSITION_LABELS).map(([k, v]) => (
                            <SelectItem key={k} value={k} className="text-xs">{v}</SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                  </div>

                  {/* Prompt Variants */}
                  <div>
                    <button
                      className="text-[10px] font-medium text-primary hover:underline mb-1 flex items-center gap-1"
                      onClick={() => setShowVariants(isVariantsOpen ? null : shot.id)}
                      data-testid={`toggle-variants-${shot.id}`}
                    >
                      {isVariantsOpen ? "Hide" : "Show"} prompt variants ({(shot.promptVariants as string[])?.length || 0})
                    </button>
                    {isVariantsOpen && (
                      <div className="space-y-2 mt-2">
                        {((shot.promptVariants as string[]) || []).map((variant, vi) => (
                          <div key={vi} className="flex gap-2 items-start">
                            <div className="flex-1 p-2 rounded bg-muted/50 text-xs font-mono">
                              {variant}
                            </div>
                            <Button
                              variant="ghost"
                              size="sm"
                              className="h-7 w-7 p-0 shrink-0"
                              onClick={() => updateShotMutation.mutate({ id: shot.id, data: { prompt: variant } })}
                              title="Use this variant"
                            >
                              <Copy className="w-3 h-3" />
                            </Button>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Safety Flags for this shot */}
                  {shotFlags.length > 0 && (
                    <div className="space-y-2">
                      <label className="text-[10px] font-medium text-muted-foreground uppercase tracking-wider block">
                        Safety Flags
                      </label>
                      {shotFlags.map((flag) => (
                        <div
                          key={flag.id}
                          className={`p-2 rounded border text-xs ${
                            flag.severity === "block" ? "severity-block" : "severity-warning"
                          }`}
                        >
                          <div className="flex items-center gap-1.5 mb-1">
                            <ShieldAlert className="w-3 h-3" />
                            <span className="font-medium uppercase text-[10px]">{flag.category}</span>
                            <Badge variant="secondary" className="text-[9px] px-1 py-0">
                              {flag.severity}
                            </Badge>
                          </div>
                          <p className="mb-1">{flag.description}</p>
                          {flag.suggestedRewrite && (
                            <p className="text-muted-foreground italic">Suggestion: {flag.suggestedRewrite}</p>
                          )}
                        </div>
                      ))}
                    </div>
                  )}

                  {/* Action Buttons */}
                  <div className="flex items-center gap-2 pt-1">
                    <Button
                      variant="default"
                      size="sm"
                      className="text-xs gap-1.5 h-7"
                      onClick={() => generateVideoMutation.mutate({ shotId: shot.id, model: selectedModel })}
                      disabled={isGenerating}
                      data-testid={`generate-video-${shot.id}`}
                    >
                      {isGenerating ? (
                        <Loader2 className="w-3 h-3 animate-spin" />
                      ) : shot.videoStatus === "done" ? (
                        <RefreshCw className="w-3 h-3" />
                      ) : (
                        <Video className="w-3 h-3" />
                      )}
                      {isGenerating ? "Generating..." : shot.videoStatus === "done" ? "Regenerate" : "Generate Video"}
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      className="text-xs gap-1 h-7"
                      onClick={() => rescanMutation.mutate(shot.id)}
                      data-testid={`rescan-${shot.id}`}
                    >
                      <ShieldAlert className="w-3 h-3" />
                      Re-scan
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      className="text-xs gap-1 h-7 text-destructive hover:text-destructive"
                      onClick={() => deleteShotMutation.mutate(shot.id)}
                      data-testid={`delete-shot-${shot.id}`}
                    >
                      <Trash2 className="w-3 h-3" />
                      Remove
                    </Button>
                  </div>
                </div>
              )}
            </Card>

            {/* Transition indicator */}
            {idx < shots.length - 1 && shot.transition !== "cut" && (
              <div className="flex items-center justify-center py-1">
                <Badge variant="outline" className="text-[10px] gap-1 border-dashed">
                  <ArrowRight className="w-2.5 h-2.5" />
                  {TRANSITION_LABELS[shot.transition] || shot.transition}
                </Badge>
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}
