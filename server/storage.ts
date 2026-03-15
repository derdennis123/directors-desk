import type {
  Project, InsertProject,
  Shot, InsertShot,
  Character, InsertCharacter,
  Location, InsertLocation,
  Prop, InsertProp,
  SafetyFlag, InsertSafetyFlag,
} from "@shared/schema";

export interface IStorage {
  // Projects
  getProjects(): Promise<Project[]>;
  getProject(id: number): Promise<Project | undefined>;
  createProject(data: InsertProject): Promise<Project>;
  updateProject(id: number, data: Partial<InsertProject>): Promise<Project | undefined>;
  deleteProject(id: number): Promise<boolean>;

  // Shots
  getShots(projectId: number): Promise<Shot[]>;
  getShot(id: number): Promise<Shot | undefined>;
  createShot(data: InsertShot): Promise<Shot>;
  updateShot(id: number, data: Partial<InsertShot>): Promise<Shot | undefined>;
  deleteShot(id: number): Promise<boolean>;
  reorderShots(projectId: number, shotIds: number[]): Promise<Shot[]>;

  // Characters
  getCharacters(projectId: number): Promise<Character[]>;
  createCharacter(data: InsertCharacter): Promise<Character>;
  updateCharacter(id: number, data: Partial<InsertCharacter>): Promise<Character | undefined>;
  deleteCharacter(id: number): Promise<boolean>;

  // Locations
  getLocations(projectId: number): Promise<Location[]>;
  createLocation(data: InsertLocation): Promise<Location>;
  updateLocation(id: number, data: Partial<InsertLocation>): Promise<Location | undefined>;
  deleteLocation(id: number): Promise<boolean>;

  // Props
  getProps(projectId: number): Promise<Prop[]>;
  createProp(data: InsertProp): Promise<Prop>;
  updateProp(id: number, data: Partial<InsertProp>): Promise<Prop | undefined>;
  deleteProp(id: number): Promise<boolean>;

  // Safety
  getSafetyFlags(projectId: number): Promise<SafetyFlag[]>;
  getSafetyFlagsForShot(shotId: number): Promise<SafetyFlag[]>;
  createSafetyFlag(data: InsertSafetyFlag): Promise<SafetyFlag>;
  updateSafetyFlag(id: number, data: Partial<InsertSafetyFlag>): Promise<SafetyFlag | undefined>;
  deleteSafetyFlag(id: number): Promise<boolean>;
}

export class MemStorage implements IStorage {
  private projectId = 1;
  private shotId = 1;
  private characterId = 1;
  private locationId = 1;
  private propId = 1;
  private safetyFlagId = 1;

  private projects: Map<number, Project> = new Map();
  private shots: Map<number, Shot> = new Map();
  private characters: Map<number, Character> = new Map();
  private locations: Map<number, Location> = new Map();
  private props: Map<number, Prop> = new Map();
  private safetyFlags: Map<number, SafetyFlag> = new Map();

  // Projects
  async getProjects() { return [...this.projects.values()]; }
  async getProject(id: number) { return this.projects.get(id); }
  async createProject(data: InsertProject) {
    const project: Project = { id: this.projectId++, name: data.name, script: data.script ?? "", globalStyle: data.globalStyle ?? "", status: data.status ?? "draft" };
    this.projects.set(project.id, project);
    return project;
  }
  async updateProject(id: number, data: Partial<InsertProject>) {
    const p = this.projects.get(id);
    if (!p) return undefined;
    const updated = { ...p, ...data };
    this.projects.set(id, updated);
    return updated;
  }
  async deleteProject(id: number) {
    // Cascade delete shots, characters, locations, props, safety flags
    for (const [sid, s] of this.shots) { if (s.projectId === id) this.shots.delete(sid); }
    for (const [cid, c] of this.characters) { if (c.projectId === id) this.characters.delete(cid); }
    for (const [lid, l] of this.locations) { if (l.projectId === id) this.locations.delete(lid); }
    for (const [pid, p] of this.props) { if (p.projectId === id) this.props.delete(pid); }
    for (const [fid, f] of this.safetyFlags) { if (f.projectId === id) this.safetyFlags.delete(fid); }
    return this.projects.delete(id);
  }

  // Shots
  async getShots(projectId: number) {
    return [...this.shots.values()].filter(s => s.projectId === projectId).sort((a, b) => a.order - b.order);
  }
  async getShot(id: number) { return this.shots.get(id); }
  async createShot(data: InsertShot) {
    const shot: Shot = {
      id: this.shotId++,
      projectId: data.projectId,
      order: data.order ?? 0,
      sceneHeading: data.sceneHeading ?? "",
      action: data.action ?? "",
      dialogue: data.dialogue ?? "",
      shotType: data.shotType ?? "medium",
      duration: data.duration ?? 8,
      prompt: data.prompt ?? "",
      promptVariants: (data.promptVariants as string[]) ?? [],
      style: data.style ?? "",
      cameraMovement: data.cameraMovement ?? "static",
      transition: data.transition ?? "cut",
      notes: data.notes ?? "",
      videoUrl: data.videoUrl ?? "",
      videoStatus: data.videoStatus ?? "none",
      videoModel: data.videoModel ?? "",
      videoError: data.videoError ?? "",
    };
    this.shots.set(shot.id, shot);
    return shot;
  }
  async updateShot(id: number, data: Partial<InsertShot>) {
    const s = this.shots.get(id);
    if (!s) return undefined;
    const updated = { ...s, ...data };
    this.shots.set(id, updated as Shot);
    return updated as Shot;
  }
  async deleteShot(id: number) {
    // Remove safety flags for this shot
    for (const [fid, f] of this.safetyFlags) { if (f.shotId === id) this.safetyFlags.delete(fid); }
    return this.shots.delete(id);
  }
  async reorderShots(projectId: number, shotIds: number[]) {
    shotIds.forEach((id, idx) => {
      const s = this.shots.get(id);
      if (s && s.projectId === projectId) {
        this.shots.set(id, { ...s, order: idx });
      }
    });
    return this.getShots(projectId);
  }

  // Characters
  async getCharacters(projectId: number) {
    return [...this.characters.values()].filter(c => c.projectId === projectId);
  }
  async createCharacter(data: InsertCharacter) {
    const character: Character = {
      id: this.characterId++,
      projectId: data.projectId,
      name: data.name,
      description: data.description ?? "",
      appearance: data.appearance ?? "",
      costumeNotes: data.costumeNotes ?? "",
      shotIds: (data.shotIds as number[]) ?? [],
    };
    this.characters.set(character.id, character);
    return character;
  }
  async updateCharacter(id: number, data: Partial<InsertCharacter>) {
    const c = this.characters.get(id);
    if (!c) return undefined;
    const updated = { ...c, ...data };
    this.characters.set(id, updated as Character);
    return updated as Character;
  }
  async deleteCharacter(id: number) { return this.characters.delete(id); }

  // Locations
  async getLocations(projectId: number) {
    return [...this.locations.values()].filter(l => l.projectId === projectId);
  }
  async createLocation(data: InsertLocation) {
    const location: Location = {
      id: this.locationId++,
      projectId: data.projectId,
      name: data.name,
      description: data.description ?? "",
      timeOfDay: data.timeOfDay ?? "day",
      weather: data.weather ?? "clear",
      shotIds: (data.shotIds as number[]) ?? [],
    };
    this.locations.set(location.id, location);
    return location;
  }
  async updateLocation(id: number, data: Partial<InsertLocation>) {
    const l = this.locations.get(id);
    if (!l) return undefined;
    const updated = { ...l, ...data };
    this.locations.set(id, updated as Location);
    return updated as Location;
  }
  async deleteLocation(id: number) { return this.locations.delete(id); }

  // Props
  async getProps(projectId: number) {
    return [...this.props.values()].filter(p => p.projectId === projectId);
  }
  async createProp(data: InsertProp) {
    const prop: Prop = {
      id: this.propId++,
      projectId: data.projectId,
      name: data.name,
      description: data.description ?? "",
      significance: data.significance ?? "background",
      shotIds: (data.shotIds as number[]) ?? [],
    };
    this.props.set(prop.id, prop);
    return prop;
  }
  async updateProp(id: number, data: Partial<InsertProp>) {
    const p = this.props.get(id);
    if (!p) return undefined;
    const updated = { ...p, ...data };
    this.props.set(id, updated as Prop);
    return updated as Prop;
  }
  async deleteProp(id: number) { return this.props.delete(id); }

  // Safety Flags
  async getSafetyFlags(projectId: number) {
    return [...this.safetyFlags.values()].filter(f => f.projectId === projectId);
  }
  async getSafetyFlagsForShot(shotId: number) {
    return [...this.safetyFlags.values()].filter(f => f.shotId === shotId);
  }
  async createSafetyFlag(data: InsertSafetyFlag) {
    const flag: SafetyFlag = {
      id: this.safetyFlagId++,
      shotId: data.shotId,
      projectId: data.projectId,
      category: data.category,
      severity: data.severity ?? "warning",
      description: data.description,
      suggestedRewrite: data.suggestedRewrite ?? "",
      resolved: data.resolved ?? false,
    };
    this.safetyFlags.set(flag.id, flag);
    return flag;
  }
  async updateSafetyFlag(id: number, data: Partial<InsertSafetyFlag>) {
    const f = this.safetyFlags.get(id);
    if (!f) return undefined;
    const updated = { ...f, ...data };
    this.safetyFlags.set(id, updated as SafetyFlag);
    return updated as SafetyFlag;
  }
  async deleteSafetyFlag(id: number) { return this.safetyFlags.delete(id); }
}

export const storage = new MemStorage();
