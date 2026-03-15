import { useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { User, MapPin, Package, Save, Trash2, Users } from "lucide-react";
import { apiRequest, queryClient } from "@/lib/queryClient";
import type { Character, Location as LocationType, Prop, Shot } from "@shared/schema";

interface ContinuityPanelProps {
  projectId: number;
  characters: Character[];
  locations: LocationType[];
  props: Prop[];
  shots: Shot[];
}

export function ContinuityPanel({ projectId, characters, locations, props, shots }: ContinuityPanelProps) {
  const [subTab, setSubTab] = useState("characters");

  if (characters.length === 0 && locations.length === 0 && props.length === 0) {
    return (
      <Card className="p-8 text-center border-dashed">
        <Users className="w-8 h-8 text-muted-foreground mx-auto mb-3" />
        <p className="text-sm text-muted-foreground mb-1">No continuity data yet</p>
        <p className="text-xs text-muted-foreground">Characters, locations, and props are extracted when you parse a script.</p>
      </Card>
    );
  }

  return (
    <Tabs value={subTab} onValueChange={setSubTab}>
      <TabsList className="mb-4 bg-muted/50">
        <TabsTrigger value="characters" className="gap-1.5 text-xs">
          <User className="w-3 h-3" />
          Characters ({characters.length})
        </TabsTrigger>
        <TabsTrigger value="locations" className="gap-1.5 text-xs">
          <MapPin className="w-3 h-3" />
          Locations ({locations.length})
        </TabsTrigger>
        <TabsTrigger value="props" className="gap-1.5 text-xs">
          <Package className="w-3 h-3" />
          Props ({props.length})
        </TabsTrigger>
      </TabsList>

      <TabsContent value="characters">
        <CharactersList projectId={projectId} characters={characters} shots={shots} />
      </TabsContent>
      <TabsContent value="locations">
        <LocationsList projectId={projectId} locations={locations} shots={shots} />
      </TabsContent>
      <TabsContent value="props">
        <PropsList projectId={projectId} props={props} shots={shots} />
      </TabsContent>
    </Tabs>
  );
}

function CharactersList({ projectId, characters, shots }: { projectId: number; characters: Character[]; shots: Shot[] }) {
  const [editingId, setEditingId] = useState<number | null>(null);
  const [editData, setEditData] = useState<Partial<Character>>({});

  const updateMutation = useMutation({
    mutationFn: async ({ id, data }: { id: number; data: Partial<Character> }) => {
      const res = await apiRequest("PATCH", `/api/characters/${id}`, data);
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/projects", projectId, "characters"] });
      setEditingId(null);
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: number) => { await apiRequest("DELETE", `/api/characters/${id}`); },
    onSuccess: () => { queryClient.invalidateQueries({ queryKey: ["/api/projects", projectId, "characters"] }); },
  });

  return (
    <div className="space-y-2">
      {characters.map((char) => {
        const isEditing = editingId === char.id;
        const shotCount = (char.shotIds as number[] || []).length;
        const charShots = shots.filter(s => (char.shotIds as number[] || []).includes(s.id));

        return (
          <Card key={char.id} className="p-3" data-testid={`character-card-${char.id}`}>
            {isEditing ? (
              <div className="space-y-2">
                <Input value={editData.name ?? char.name} onChange={(e) => setEditData({ ...editData, name: e.target.value })} className="text-sm font-medium" placeholder="Name" />
                <Textarea value={editData.appearance ?? char.appearance ?? ""} onChange={(e) => setEditData({ ...editData, appearance: e.target.value })} className="text-xs" placeholder="Visual appearance (for prompt consistency)..." rows={2} />
                <Textarea value={editData.costumeNotes ?? char.costumeNotes ?? ""} onChange={(e) => setEditData({ ...editData, costumeNotes: e.target.value })} className="text-xs" placeholder="Costume / wardrobe notes..." rows={2} />
                <div className="flex gap-2">
                  <Button size="sm" className="text-xs h-7 gap-1" onClick={() => updateMutation.mutate({ id: char.id, data: editData })}>
                    <Save className="w-3 h-3" /> Save
                  </Button>
                  <Button variant="ghost" size="sm" className="text-xs h-7" onClick={() => setEditingId(null)}>Cancel</Button>
                </div>
              </div>
            ) : (
              <div className="flex items-start justify-between">
                <div className="flex items-start gap-2.5">
                  <div className="w-7 h-7 rounded-full bg-primary/10 flex items-center justify-center shrink-0 mt-0.5">
                    <User className="w-3.5 h-3.5 text-primary" />
                  </div>
                  <div>
                    <p className="text-sm font-medium">{char.name}</p>
                    {char.appearance && <p className="text-xs text-muted-foreground mt-0.5">{char.appearance}</p>}
                    {char.costumeNotes && <p className="text-xs text-muted-foreground italic mt-0.5">{char.costumeNotes}</p>}
                    <div className="flex items-center gap-1 mt-1.5 flex-wrap">
                      <Badge variant="secondary" className="text-[10px]">{shotCount} shot{shotCount !== 1 ? "s" : ""}</Badge>
                      {charShots.slice(0, 3).map((s) => (
                        <Badge key={s.id} variant="outline" className="text-[10px] font-mono">#{shots.indexOf(s) + 1}</Badge>
                      ))}
                      {charShots.length > 3 && <Badge variant="outline" className="text-[10px]">+{charShots.length - 3}</Badge>}
                    </div>
                  </div>
                </div>
                <div className="flex gap-1">
                  <Button variant="ghost" size="sm" className="h-7 w-7 p-0" onClick={() => { setEditingId(char.id); setEditData({}); }}>
                    <Save className="w-3 h-3" />
                  </Button>
                  <Button variant="ghost" size="sm" className="h-7 w-7 p-0 text-destructive" onClick={() => deleteMutation.mutate(char.id)}>
                    <Trash2 className="w-3 h-3" />
                  </Button>
                </div>
              </div>
            )}
          </Card>
        );
      })}
    </div>
  );
}

function LocationsList({ projectId, locations, shots }: { projectId: number; locations: LocationType[]; shots: Shot[] }) {
  const [editingId, setEditingId] = useState<number | null>(null);
  const [editData, setEditData] = useState<Partial<LocationType>>({});

  const updateMutation = useMutation({
    mutationFn: async ({ id, data }: { id: number; data: Partial<LocationType> }) => {
      const res = await apiRequest("PATCH", `/api/locations/${id}`, data);
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/projects", projectId, "locations"] });
      setEditingId(null);
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: number) => { await apiRequest("DELETE", `/api/locations/${id}`); },
    onSuccess: () => { queryClient.invalidateQueries({ queryKey: ["/api/projects", projectId, "locations"] }); },
  });

  return (
    <div className="space-y-2">
      {locations.map((loc) => {
        const isEditing = editingId === loc.id;
        const shotCount = (loc.shotIds as number[] || []).length;
        const locShots = shots.filter(s => (loc.shotIds as number[] || []).includes(s.id));

        return (
          <Card key={loc.id} className="p-3" data-testid={`location-card-${loc.id}`}>
            {isEditing ? (
              <div className="space-y-2">
                <Input value={editData.name ?? loc.name} onChange={(e) => setEditData({ ...editData, name: e.target.value })} className="text-sm" placeholder="Name" />
                <Textarea value={editData.description ?? loc.description ?? ""} onChange={(e) => setEditData({ ...editData, description: e.target.value })} className="text-xs" placeholder="Visual description..." rows={2} />
                <div className="flex gap-2">
                  <Button size="sm" className="text-xs h-7 gap-1" onClick={() => updateMutation.mutate({ id: loc.id, data: editData })}>
                    <Save className="w-3 h-3" /> Save
                  </Button>
                  <Button variant="ghost" size="sm" className="text-xs h-7" onClick={() => setEditingId(null)}>Cancel</Button>
                </div>
              </div>
            ) : (
              <div className="flex items-start justify-between">
                <div className="flex items-start gap-2.5">
                  <div className="w-7 h-7 rounded bg-emerald-500/10 flex items-center justify-center shrink-0 mt-0.5">
                    <MapPin className="w-3.5 h-3.5 text-emerald-500" />
                  </div>
                  <div>
                    <p className="text-sm font-medium">{loc.name}</p>
                    <div className="flex items-center gap-1.5 mt-0.5">
                      <Badge variant="secondary" className="text-[10px]">{loc.timeOfDay}</Badge>
                      <Badge variant="secondary" className="text-[10px]">{loc.weather}</Badge>
                    </div>
                    {loc.description && loc.description !== loc.name && (
                      <p className="text-xs text-muted-foreground mt-0.5">{loc.description}</p>
                    )}
                    <div className="flex items-center gap-1 mt-1.5 flex-wrap">
                      <Badge variant="secondary" className="text-[10px]">{shotCount} shot{shotCount !== 1 ? "s" : ""}</Badge>
                      {locShots.slice(0, 3).map((s) => (
                        <Badge key={s.id} variant="outline" className="text-[10px] font-mono">#{shots.indexOf(s) + 1}</Badge>
                      ))}
                    </div>
                  </div>
                </div>
                <div className="flex gap-1">
                  <Button variant="ghost" size="sm" className="h-7 w-7 p-0" onClick={() => { setEditingId(loc.id); setEditData({}); }}>
                    <Save className="w-3 h-3" />
                  </Button>
                  <Button variant="ghost" size="sm" className="h-7 w-7 p-0 text-destructive" onClick={() => deleteMutation.mutate(loc.id)}>
                    <Trash2 className="w-3 h-3" />
                  </Button>
                </div>
              </div>
            )}
          </Card>
        );
      })}
    </div>
  );
}

function PropsList({ projectId, props, shots }: { projectId: number; props: Prop[]; shots: Shot[] }) {
  const deleteMutation = useMutation({
    mutationFn: async (id: number) => { await apiRequest("DELETE", `/api/props/${id}`); },
    onSuccess: () => { queryClient.invalidateQueries({ queryKey: ["/api/projects", projectId, "props"] }); },
  });

  return (
    <div className="space-y-2">
      {props.map((prop) => {
        const shotCount = (prop.shotIds as number[] || []).length;
        const propShots = shots.filter(s => (prop.shotIds as number[] || []).includes(s.id));

        return (
          <Card key={prop.id} className="p-3" data-testid={`prop-card-${prop.id}`}>
            <div className="flex items-start justify-between">
              <div className="flex items-start gap-2.5">
                <div className="w-7 h-7 rounded bg-amber-500/10 flex items-center justify-center shrink-0 mt-0.5">
                  <Package className="w-3.5 h-3.5 text-amber-500" />
                </div>
                <div>
                  <div className="flex items-center gap-1.5">
                    <p className="text-sm font-medium">{prop.name}</p>
                    <Badge variant="secondary" className="text-[10px] capitalize">{prop.significance}</Badge>
                  </div>
                  {prop.description && prop.description !== prop.name && (
                    <p className="text-xs text-muted-foreground mt-0.5">{prop.description}</p>
                  )}
                  <div className="flex items-center gap-1 mt-1.5 flex-wrap">
                    <Badge variant="secondary" className="text-[10px]">{shotCount} shot{shotCount !== 1 ? "s" : ""}</Badge>
                    {propShots.slice(0, 3).map((s) => (
                      <Badge key={s.id} variant="outline" className="text-[10px] font-mono">#{shots.indexOf(s) + 1}</Badge>
                    ))}
                  </div>
                </div>
              </div>
              <Button variant="ghost" size="sm" className="h-7 w-7 p-0 text-destructive" onClick={() => deleteMutation.mutate(prop.id)}>
                <Trash2 className="w-3 h-3" />
              </Button>
            </div>
          </Card>
        );
      })}
    </div>
  );
}
