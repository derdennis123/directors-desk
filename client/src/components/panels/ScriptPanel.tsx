import { useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import { Card } from "@/components/ui/card";
import { useToast } from "@/hooks/use-toast";
import { Wand2, Info, Loader2 } from "lucide-react";
import { apiRequest, queryClient } from "@/lib/queryClient";
import type { Project } from "@shared/schema";

const EXAMPLE_SCRIPT = `INT. DETECTIVE'S OFFICE - NIGHT

SARAH sits at a cluttered desk, papers everywhere. A single lamp casts harsh shadows. She holds an old photograph, studying it.

SARAH
(whispering)
I know you're still out there.

She stands, grabs her coat. The photograph falls to the floor, revealing a second photo underneath — a warehouse by the docks.

EXT. DOCKSIDE WAREHOUSE - NIGHT

Rain hammers the pavement. SARAH approaches the rusted metal door, hand on her holstered weapon. Lightning illuminates the building for a brief moment.

She pushes the door open. It creaks loudly.

INT. WAREHOUSE - CONTINUOUS

Vast, dark space. Rows of shipping containers. SARAH's flashlight cuts through the darkness.

A FIGURE stands at the far end, back turned. Smoke rises from a cigarette.

FIGURE
You took your time, detective.

SARAH
Turn around. Slowly.

The FIGURE turns. It's MARCUS, her former partner. He looks older, weathered.

MARCUS
Before you do anything rash — you need to see what's in container seven.

He gestures toward a container with a broken padlock. SARAH approaches, flashlight trembling.

She opens the container. Light floods out. Her eyes widen.

SARAH
My God...

CUT TO:

EXT. CITY SKYLINE - DAWN

The sun rises over the city. A new day begins. Sirens wail in the distance.`;

interface ScriptPanelProps {
  projectId: number;
  project: Project;
}

export function ScriptPanel({ projectId, project }: ScriptPanelProps) {
  const [script, setScript] = useState(project.script || "");
  const [globalStyle, setGlobalStyle] = useState(project.globalStyle || "");
  const { toast } = useToast();

  const parseMutation = useMutation({
    mutationFn: async () => {
      const res = await apiRequest("POST", `/api/projects/${projectId}/parse-script`, { script, globalStyle });
      return res.json();
    },
    onSuccess: (result: { shots: unknown[]; characters: unknown[]; locations: unknown[]; safetyFlags: unknown[] }) => {
      queryClient.invalidateQueries({ queryKey: ["/api/projects", projectId] });
      toast({
        title: "Script parsed",
        description: `Created ${result.shots.length} shots, found ${result.characters.length} characters, ${result.locations.length} locations, ${result.safetyFlags.length} safety flags.`,
      });
    },
    onError: (err: Error) => {
      toast({ title: "Parse failed", description: err.message, variant: "destructive" });
    },
  });

  return (
    <div className="space-y-4">
      <Card className="p-4 bg-accent/30 border-accent/50">
        <div className="flex items-start gap-2 text-xs text-accent-foreground">
          <Info className="w-3.5 h-3.5 mt-0.5 shrink-0" />
          <div>
            <p className="font-medium mb-1">Screenplay format supported</p>
            <p className="text-muted-foreground">
              Paste your script using standard screenplay formatting: scene headings (INT./EXT.), 
              character names in CAPS before dialogue, transitions (CUT TO:, DISSOLVE TO:). 
              The parser auto-detects shot types, camera movements, and duration from your descriptions.
            </p>
          </div>
        </div>
      </Card>

      <div>
        <label className="text-xs font-medium text-muted-foreground mb-1.5 block">
          Global Style Reference
        </label>
        <Input
          value={globalStyle}
          onChange={(e) => setGlobalStyle(e.target.value)}
          placeholder="e.g., Neo-noir, high contrast, anamorphic lens, 2.39:1 aspect ratio, film grain..."
          className="text-sm"
          data-testid="input-global-style"
        />
      </div>

      <div>
        <div className="flex items-center justify-between mb-1.5">
          <label className="text-xs font-medium text-muted-foreground">Script</label>
          <Button
            variant="ghost"
            size="sm"
            className="text-xs h-6 px-2 text-muted-foreground"
            onClick={() => {
              setScript(EXAMPLE_SCRIPT);
              setGlobalStyle("Neo-noir thriller, high contrast, anamorphic lens, film grain, moody shadows");
            }}
            data-testid="button-load-example"
          >
            Load example
          </Button>
        </div>
        <Textarea
          value={script}
          onChange={(e) => setScript(e.target.value)}
          placeholder="Paste your script here..."
          className="min-h-[400px] font-mono text-sm leading-relaxed resize-y"
          data-testid="textarea-script"
        />
      </div>

      <div className="flex items-center justify-between">
        <p className="text-xs text-muted-foreground">
          {script.split("\n").filter(Boolean).length} lines
        </p>
        <Button
          onClick={() => parseMutation.mutate()}
          disabled={!script.trim() || parseMutation.isPending}
          className="gap-2"
          data-testid="button-parse-script"
        >
          {parseMutation.isPending ? (
            <Loader2 className="w-4 h-4 animate-spin" />
          ) : (
            <Wand2 className="w-4 h-4" />
          )}
          Break into Shots
        </Button>
      </div>
    </div>
  );
}
