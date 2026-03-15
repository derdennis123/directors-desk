import { useMutation } from "@tanstack/react-query";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  ShieldAlert,
  ShieldCheck,
  ShieldX,
  AlertTriangle,
  CheckCircle2,
} from "lucide-react";
import { apiRequest, queryClient } from "@/lib/queryClient";
import type { SafetyFlag, Shot } from "@shared/schema";

interface SafetyPanelProps {
  projectId: number;
  safetyFlags: SafetyFlag[];
  shots: Shot[];
}

const CATEGORY_ICONS: Record<string, typeof ShieldAlert> = {
  likeness: ShieldX,
  copyright: AlertTriangle,
  violence: AlertTriangle,
  nsfw: ShieldX,
  deepfake: ShieldX,
  policy: ShieldAlert,
  trademark: AlertTriangle,
};

const CATEGORY_COLORS: Record<string, string> = {
  likeness: "text-red-400",
  copyright: "text-amber-400",
  violence: "text-orange-400",
  nsfw: "text-red-400",
  deepfake: "text-red-400",
  policy: "text-red-400",
  trademark: "text-amber-400",
};

export function SafetyPanel({ projectId, safetyFlags, shots }: SafetyPanelProps) {
  const updateFlagMutation = useMutation({
    mutationFn: async ({ id, data }: { id: number; data: Partial<SafetyFlag> }) => {
      const res = await apiRequest("PATCH", `/api/safety/${id}`, data);
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/projects", projectId, "safety"] });
    },
  });

  const unresolved = safetyFlags.filter((f) => !f.resolved);
  const resolved = safetyFlags.filter((f) => f.resolved);
  const blocks = unresolved.filter((f) => f.severity === "block");
  const warnings = unresolved.filter((f) => f.severity === "warning");

  if (safetyFlags.length === 0) {
    return (
      <Card className="p-8 text-center border-dashed">
        <ShieldCheck className="w-8 h-8 text-emerald-500 mx-auto mb-3" />
        <p className="text-sm text-muted-foreground mb-1">No safety flags</p>
        <p className="text-xs text-muted-foreground">Parse a script to run the safety scanner. It checks for likeness, copyright, policy, and content risks.</p>
      </Card>
    );
  }

  return (
    <div className="space-y-4">
      {/* Summary */}
      <div className="grid grid-cols-4 gap-2">
        <Card className="p-3 text-center">
          <p className="text-lg font-semibold">{safetyFlags.length}</p>
          <p className="text-[10px] text-muted-foreground uppercase tracking-wider">Total</p>
        </Card>
        <Card className={`p-3 text-center ${blocks.length > 0 ? "border-red-500/30 bg-red-500/5" : ""}`}>
          <p className={`text-lg font-semibold ${blocks.length > 0 ? "text-red-400" : ""}`}>{blocks.length}</p>
          <p className="text-[10px] text-muted-foreground uppercase tracking-wider">Blocking</p>
        </Card>
        <Card className={`p-3 text-center ${warnings.length > 0 ? "border-amber-500/20 bg-amber-500/5" : ""}`}>
          <p className={`text-lg font-semibold ${warnings.length > 0 ? "text-amber-400" : ""}`}>{warnings.length}</p>
          <p className="text-[10px] text-muted-foreground uppercase tracking-wider">Warnings</p>
        </Card>
        <Card className={`p-3 text-center ${resolved.length > 0 ? "border-emerald-500/20 bg-emerald-500/5" : ""}`}>
          <p className={`text-lg font-semibold ${resolved.length > 0 ? "text-emerald-400" : ""}`}>{resolved.length}</p>
          <p className="text-[10px] text-muted-foreground uppercase tracking-wider">Resolved</p>
        </Card>
      </div>

      {blocks.length > 0 && (
        <Card className="p-3 bg-red-500/5 border-red-500/20">
          <div className="flex items-start gap-2">
            <ShieldX className="w-4 h-4 text-red-400 mt-0.5 shrink-0" />
            <div className="text-xs">
              <p className="font-medium text-red-400 mb-0.5">Blocking issues must be resolved</p>
              <p className="text-muted-foreground">
                {blocks.length} shot{blocks.length !== 1 ? "s have" : " has"} content that will be rejected by AI video models. 
                Review the suggested rewrites below to make your production compliant.
              </p>
            </div>
          </div>
        </Card>
      )}

      {/* Flag List */}
      <div className="space-y-2">
        {unresolved.map((flag) => {
          const shot = shots.find((s) => s.id === flag.shotId);
          const shotIdx = shot ? shots.indexOf(shot) + 1 : 0;
          const Icon = CATEGORY_ICONS[flag.category] || ShieldAlert;
          const color = CATEGORY_COLORS[flag.category] || "text-muted-foreground";

          return (
            <Card
              key={flag.id}
              className={`p-3 ${
                flag.severity === "block"
                  ? "border-red-500/25 bg-red-500/5"
                  : flag.severity === "warning"
                  ? "border-amber-500/15 bg-amber-500/5"
                  : ""
              }`}
              data-testid={`safety-flag-${flag.id}`}
            >
              <div className="flex items-start gap-2.5">
                <Icon className={`w-4 h-4 mt-0.5 shrink-0 ${color}`} />
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-1.5 mb-1">
                    <Badge
                      variant="secondary"
                      className={`text-[10px] uppercase ${
                        flag.severity === "block"
                          ? "bg-red-500/15 text-red-400"
                          : flag.severity === "warning"
                          ? "bg-amber-500/15 text-amber-400"
                          : "bg-blue-500/15 text-blue-400"
                      }`}
                    >
                      {flag.severity}
                    </Badge>
                    <Badge variant="outline" className="text-[10px] capitalize">
                      {flag.category}
                    </Badge>
                    {shotIdx > 0 && (
                      <Badge variant="outline" className="text-[10px] font-mono">
                        Shot #{shotIdx}
                      </Badge>
                    )}
                  </div>
                  <p className="text-xs mb-2">{flag.description}</p>
                  {flag.suggestedRewrite && (
                    <div className="p-2 rounded bg-emerald-500/5 border border-emerald-500/15 text-xs">
                      <div className="flex items-start gap-1.5">
                        <CheckCircle2 className="w-3 h-3 text-emerald-400 mt-0.5 shrink-0" />
                        <div>
                          <p className="font-medium text-emerald-400 mb-0.5">Suggested rewrite</p>
                          <p className="text-muted-foreground">{flag.suggestedRewrite}</p>
                        </div>
                      </div>
                    </div>
                  )}
                  <div className="flex items-center gap-2 mt-2">
                    <Button
                      variant="outline"
                      size="sm"
                      className="text-xs h-7 gap-1"
                      onClick={() => updateFlagMutation.mutate({ id: flag.id, data: { resolved: true } })}
                      data-testid={`resolve-flag-${flag.id}`}
                    >
                      <CheckCircle2 className="w-3 h-3" />
                      Mark resolved
                    </Button>
                  </div>
                </div>
              </div>
            </Card>
          );
        })}
      </div>

      {/* Resolved Section */}
      {resolved.length > 0 && (
        <div>
          <p className="text-xs font-medium text-muted-foreground mb-2">
            Resolved ({resolved.length})
          </p>
          <div className="space-y-1">
            {resolved.map((flag) => {
              const shotIdx = shots.findIndex((s) => s.id === flag.shotId) + 1;
              return (
                <Card key={flag.id} className="p-2 flex items-center justify-between opacity-50">
                  <div className="flex items-center gap-2">
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" />
                    <span className="text-xs">{flag.category} - Shot #{shotIdx}</span>
                  </div>
                  <Button
                    variant="ghost"
                    size="sm"
                    className="text-[10px] h-6"
                    onClick={() => updateFlagMutation.mutate({ id: flag.id, data: { resolved: false } })}
                  >
                    Reopen
                  </Button>
                </Card>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
