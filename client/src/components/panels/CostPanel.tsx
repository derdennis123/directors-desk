import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  DollarSign,
  Clock,
  Zap,
  Star,
  TrendingDown,
  Calculator,
  Film,
  Loader2,
} from "lucide-react";
import { apiRequest } from "@/lib/queryClient";
import type { Shot } from "@shared/schema";

interface CostPanelProps {
  projectId: number;
  shots: Shot[];
}

interface ModelEstimate {
  model: string;
  provider: string;
  quality: string;
  totalCost: number;
  totalRenderTime: number;
  totalDuration: number;
  shotCount: number;
  notes: string;
  maxDuration: number;
  supportedDurations: number[];
}

export function CostPanel({ projectId, shots }: CostPanelProps) {
  const [sortBy, setSortBy] = useState<"cost" | "quality" | "speed">("cost");

  const { data: estimates = [], isLoading } = useQuery<ModelEstimate[]>({
    queryKey: ["/api/estimate", projectId, shots.map(s => `${s.id}-${s.duration}`).join(",")],
    queryFn: async () => {
      if (shots.length === 0) return [];
      const res = await apiRequest("POST", "/api/estimate", {
        shots: shots.map(s => ({ duration: s.duration, shotType: s.shotType })),
      });
      return res.json();
    },
    enabled: shots.length > 0,
  });

  if (shots.length === 0) {
    return (
      <Card className="p-8 text-center border-dashed">
        <Calculator className="w-8 h-8 text-muted-foreground mx-auto mb-3" />
        <p className="text-sm text-muted-foreground mb-1">No shots to estimate</p>
        <p className="text-xs text-muted-foreground">Parse a script and create shots to see cost estimates.</p>
      </Card>
    );
  }

  if (isLoading) {
    return (
      <div className="flex justify-center py-12">
        <Loader2 className="w-6 h-6 animate-spin text-muted-foreground" />
      </div>
    );
  }

  const totalDuration = shots.reduce((sum, s) => sum + s.duration, 0);

  const sortedEstimates = [...estimates].sort((a, b) => {
    if (sortBy === "cost") return a.totalCost - b.totalCost;
    if (sortBy === "speed") return a.totalRenderTime - b.totalRenderTime;
    const qOrder: Record<string, number> = { Ultra: 4, High: 3, "Medium-High": 2, Medium: 1 };
    return (qOrder[b.quality] || 0) - (qOrder[a.quality] || 0);
  });

  const cheapest = estimates.length > 0 ? estimates.reduce((a, b) => a.totalCost < b.totalCost ? a : b) : null;
  const fastest = estimates.length > 0 ? estimates.reduce((a, b) => a.totalRenderTime < b.totalRenderTime ? a : b) : null;

  return (
    <div className="space-y-4">
      {/* Summary */}
      <div className="grid grid-cols-3 gap-2">
        <Card className="p-3">
          <div className="flex items-center gap-2 mb-1">
            <Film className="w-3.5 h-3.5 text-primary" />
            <span className="text-[10px] text-muted-foreground uppercase tracking-wider">Production</span>
          </div>
          <p className="text-lg font-semibold">{shots.length} shots</p>
          <p className="text-xs text-muted-foreground">{Math.floor(totalDuration / 60)}m {totalDuration % 60}s total</p>
        </Card>
        <Card className="p-3">
          <div className="flex items-center gap-2 mb-1">
            <TrendingDown className="w-3.5 h-3.5 text-emerald-400" />
            <span className="text-[10px] text-muted-foreground uppercase tracking-wider">Budget Option</span>
          </div>
          <p className="text-lg font-semibold text-emerald-400">${cheapest?.totalCost.toFixed(2) ?? "—"}</p>
          <p className="text-xs text-muted-foreground">{cheapest?.model ?? "—"}</p>
        </Card>
        <Card className="p-3">
          <div className="flex items-center gap-2 mb-1">
            <Zap className="w-3.5 h-3.5 text-amber-400" />
            <span className="text-[10px] text-muted-foreground uppercase tracking-wider">Fastest</span>
          </div>
          <p className="text-lg font-semibold text-amber-400">{fastest ? formatTime(fastest.totalRenderTime) : "—"}</p>
          <p className="text-xs text-muted-foreground">{fastest?.model ?? "—"}</p>
        </Card>
      </div>

      {/* Sort Controls */}
      <div className="flex items-center gap-1">
        <span className="text-xs text-muted-foreground mr-1">Sort by:</span>
        {(["cost", "quality", "speed"] as const).map((key) => (
          <Button
            key={key}
            variant={sortBy === key ? "secondary" : "ghost"}
            size="sm"
            className="text-xs h-7 capitalize"
            onClick={() => setSortBy(key)}
            data-testid={`sort-${key}`}
          >
            {key}
          </Button>
        ))}
      </div>

      {/* Model Cards */}
      <div className="space-y-2">
        {sortedEstimates.map((est, idx) => {
          const isCheapest = est.model === cheapest?.model;
          const isFastest = est.model === fastest?.model;
          const qualityStars = { Ultra: 4, High: 3, "Medium-High": 2, Medium: 1 }[est.quality] || 1;

          return (
            <Card
              key={est.model}
              className={`p-3 ${idx === 0 ? "border-primary/30 bg-primary/5" : ""}`}
              data-testid={`model-card-${est.model.replace(/\s+/g, "-").toLowerCase()}`}
            >
              <div className="flex items-start justify-between">
                <div className="flex-1">
                  <div className="flex items-center gap-2 mb-1">
                    <span className="text-sm font-semibold">{est.model}</span>
                    <Badge variant="secondary" className="text-[10px]">{est.provider}</Badge>
                    {isCheapest && <Badge className="text-[10px] bg-emerald-500/15 text-emerald-400 border-0">Cheapest</Badge>}
                    {isFastest && <Badge className="text-[10px] bg-amber-500/15 text-amber-400 border-0">Fastest</Badge>}
                  </div>
                  <p className="text-xs text-muted-foreground mb-2">{est.notes}</p>
                  <div className="flex items-center gap-3">
                    <div className="flex items-center gap-1">
                      <DollarSign className="w-3 h-3 text-muted-foreground" />
                      <span className="text-xs font-medium">${est.totalCost.toFixed(2)}</span>
                    </div>
                    <div className="flex items-center gap-1">
                      <Clock className="w-3 h-3 text-muted-foreground" />
                      <span className="text-xs font-medium">{formatTime(est.totalRenderTime)}</span>
                    </div>
                    <div className="flex items-center gap-0.5">
                      {Array.from({ length: 4 }).map((_, i) => (
                        <Star
                          key={i}
                          className={`w-3 h-3 ${
                            i < qualityStars ? "text-amber-400 fill-amber-400" : "text-muted-foreground/30"
                          }`}
                        />
                      ))}
                      <span className="text-[10px] text-muted-foreground ml-1">{est.quality}</span>
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5 mt-1.5">
                    <span className="text-[10px] text-muted-foreground">Max clip:</span>
                    <span className="text-[10px] font-mono">{est.maxDuration}s</span>
                    <span className="text-[10px] text-muted-foreground ml-2">Durations:</span>
                    {est.supportedDurations.map((d) => (
                      <Badge key={d} variant="outline" className="text-[9px] px-1 py-0 font-mono">{d}s</Badge>
                    ))}
                  </div>
                </div>
              </div>
            </Card>
          );
        })}
      </div>

      {/* Per-Shot Breakdown */}
      <div>
        <p className="text-xs font-medium text-muted-foreground mb-2">Per-shot duration breakdown</p>
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="border-b border-border/50">
                  <th className="text-left p-2 font-medium text-muted-foreground">#</th>
                  <th className="text-left p-2 font-medium text-muted-foreground">Scene</th>
                  <th className="text-left p-2 font-medium text-muted-foreground">Type</th>
                  <th className="text-right p-2 font-medium text-muted-foreground">Duration</th>
                </tr>
              </thead>
              <tbody>
                {shots.map((shot, idx) => (
                  <tr key={shot.id} className="border-b border-border/30 last:border-0">
                    <td className="p-2 font-mono text-muted-foreground">{idx + 1}</td>
                    <td className="p-2 truncate max-w-[200px]">{shot.sceneHeading || shot.action?.slice(0, 40)}</td>
                    <td className="p-2">
                      <Badge variant="secondary" className={`text-[10px] shot-${shot.shotType}`}>
                        {shot.shotType}
                      </Badge>
                    </td>
                    <td className="p-2 text-right font-mono">{shot.duration}s</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      </div>
    </div>
  );
}

function formatTime(seconds: number): string {
  if (seconds < 60) return `${seconds}s`;
  if (seconds < 3600) return `${Math.floor(seconds / 60)}m ${seconds % 60}s`;
  return `${Math.floor(seconds / 3600)}h ${Math.floor((seconds % 3600) / 60)}m`;
}
