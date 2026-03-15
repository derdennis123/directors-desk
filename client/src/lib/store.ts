// ─── Types ───
export interface Project {
  id: number;
  name: string;
  script: string;
  globalStyle: string;
  status: string;
}

export interface Shot {
  id: number;
  projectId: number;
  order: number;
  sceneHeading: string;
  action: string;
  dialogue: string;
  shotType: string;
  duration: number;
  prompt: string;
  promptVariants: string[];
  style: string;
  cameraMovement: string;
  transition: string;
  notes: string;
}

export interface Character {
  id: number;
  projectId: number;
  name: string;
  description: string;
  appearance: string;
  costumeNotes: string;
  shotIds: number[];
}

export interface Location {
  id: number;
  projectId: number;
  name: string;
  description: string;
  timeOfDay: string;
  weather: string;
  shotIds: number[];
}

export interface Prop {
  id: number;
  projectId: number;
  name: string;
  description: string;
  significance: string;
  shotIds: number[];
}

export interface SafetyFlag {
  id: number;
  shotId: number;
  projectId: number;
  category: string;
  severity: string;
  description: string;
  suggestedRewrite: string;
  resolved: boolean;
}

// ─── Store ───
let nextProjectId = 1;
let nextShotId = 1;
let nextCharId = 1;
let nextLocId = 1;
let nextPropId = 1;
let nextFlagId = 1;

const projects: Map<number, Project> = new Map();
const shots: Map<number, Shot> = new Map();
const characters: Map<number, Character> = new Map();
const locations: Map<number, Location> = new Map();
const props: Map<number, Prop> = new Map();
const safetyFlags: Map<number, SafetyFlag> = new Map();

// ─── Project CRUD ───
export function getProjects(): Project[] {
  return [...projects.values()];
}
export function getProject(id: number): Project | undefined {
  return projects.get(id);
}
export function createProject(name: string): Project {
  const p: Project = { id: nextProjectId++, name, script: "", globalStyle: "", status: "draft" };
  projects.set(p.id, p);
  return p;
}
export function updateProject(id: number, data: Partial<Project>): Project | undefined {
  const p = projects.get(id);
  if (!p) return undefined;
  const updated = { ...p, ...data };
  projects.set(id, updated);
  return updated;
}
export function deleteProject(id: number) {
  for (const [sid, s] of shots) { if (s.projectId === id) shots.delete(sid); }
  for (const [cid, c] of characters) { if (c.projectId === id) characters.delete(cid); }
  for (const [lid, l] of locations) { if (l.projectId === id) locations.delete(lid); }
  for (const [pid, p] of props) { if (p.projectId === id) props.delete(pid); }
  for (const [fid, f] of safetyFlags) { if (f.projectId === id) safetyFlags.delete(fid); }
  projects.delete(id);
}

// ─── Shot CRUD ───
export function getShots(projectId: number): Shot[] {
  return [...shots.values()].filter(s => s.projectId === projectId).sort((a, b) => a.order - b.order);
}
export function createShot(data: Omit<Shot, "id">): Shot {
  const s: Shot = { ...data, id: nextShotId++ };
  shots.set(s.id, s);
  return s;
}
export function updateShot(id: number, data: Partial<Shot>): Shot | undefined {
  const s = shots.get(id);
  if (!s) return undefined;
  const updated = { ...s, ...data };
  shots.set(id, updated);
  return updated;
}
export function deleteShot(id: number) {
  for (const [fid, f] of safetyFlags) { if (f.shotId === id) safetyFlags.delete(fid); }
  shots.delete(id);
}

// ─── Character CRUD ───
export function getCharacters(projectId: number): Character[] {
  return [...characters.values()].filter(c => c.projectId === projectId);
}
export function updateCharacter(id: number, data: Partial<Character>): Character | undefined {
  const c = characters.get(id);
  if (!c) return undefined;
  const updated = { ...c, ...data };
  characters.set(id, updated);
  return updated;
}
export function deleteCharacter(id: number) { characters.delete(id); }

// ─── Location CRUD ───
export function getLocations(projectId: number): Location[] {
  return [...locations.values()].filter(l => l.projectId === projectId);
}
export function updateLocation(id: number, data: Partial<Location>): Location | undefined {
  const l = locations.get(id);
  if (!l) return undefined;
  const updated = { ...l, ...data };
  locations.set(id, updated);
  return updated;
}
export function deleteLocation(id: number) { locations.delete(id); }

// ─── Prop CRUD ───
export function getProps(projectId: number): Prop[] {
  return [...props.values()].filter(p => p.projectId === projectId);
}
export function deleteProp(id: number) { props.delete(id); }

// ─── Safety CRUD ───
export function getSafetyFlags(projectId: number): SafetyFlag[] {
  return [...safetyFlags.values()].filter(f => f.projectId === projectId);
}
export function updateSafetyFlag(id: number, data: Partial<SafetyFlag>): SafetyFlag | undefined {
  const f = safetyFlags.get(id);
  if (!f) return undefined;
  const updated = { ...f, ...data };
  safetyFlags.set(id, updated);
  return updated;
}

// ─── Rescan a shot ───
export function rescanShot(shotId: number): SafetyFlag[] {
  const shot = shots.get(shotId);
  if (!shot) return [];
  // Remove old flags
  for (const [fid, f] of safetyFlags) { if (f.shotId === shotId) safetyFlags.delete(fid); }
  const flags = analyzeShot(shot);
  const created: SafetyFlag[] = [];
  for (const flag of flags) {
    const sf: SafetyFlag = { ...flag, id: nextFlagId++, shotId, projectId: shot.projectId, resolved: false };
    safetyFlags.set(sf.id, sf);
    created.push(sf);
  }
  return created;
}

// ─── Parse Script (full pipeline) ───
export function parseScriptPipeline(projectId: number, script: string, globalStyle: string) {
  updateProject(projectId, { script, globalStyle });

  // Delete existing data
  for (const [sid, s] of shots) { if (s.projectId === projectId) shots.delete(sid); }
  for (const [cid, c] of characters) { if (c.projectId === projectId) characters.delete(cid); }
  for (const [lid, l] of locations) { if (l.projectId === projectId) locations.delete(lid); }
  for (const [pid, p] of props) { if (p.projectId === projectId) props.delete(pid); }
  for (const [fid, f] of safetyFlags) { if (f.projectId === projectId) safetyFlags.delete(fid); }

  const parsedShots = parseScript(script, globalStyle);
  const createdShots: Shot[] = [];

  for (let i = 0; i < parsedShots.length; i++) {
    const shot = createShot({ ...parsedShots[i], projectId, order: i, id: 0 });
    createdShots.push(shot);
    const flags = analyzeShot(shot);
    for (const flag of flags) {
      const sf: SafetyFlag = { ...flag, id: nextFlagId++, shotId: shot.id, projectId, resolved: false };
      safetyFlags.set(sf.id, sf);
    }
  }

  const continuity = extractContinuity(parsedShots, createdShots, projectId);
  for (const char of continuity.characters) {
    const c: Character = { ...char, id: nextCharId++ };
    characters.set(c.id, c);
  }
  for (const loc of continuity.locations) {
    const l: Location = { ...loc, id: nextLocId++ };
    locations.set(l.id, l);
  }
  for (const prop of continuity.props) {
    const p: Prop = { ...prop, id: nextPropId++ };
    props.set(p.id, p);
  }

  return {
    shots: createdShots,
    characters: getCharacters(projectId),
    locations: getLocations(projectId),
    props: getProps(projectId),
    safetyFlags: getSafetyFlags(projectId),
  };
}

// ─── Script Parser ───
interface ParsedShot {
  sceneHeading: string;
  action: string;
  dialogue: string;
  shotType: string;
  duration: number;
  prompt: string;
  promptVariants: string[];
  style: string;
  cameraMovement: string;
  transition: string;
  notes: string;
}

function parseScript(script: string, globalStyle: string): ParsedShot[] {
  const lines = script.split("\n").map(l => l.trim()).filter(Boolean);
  const resultShots: ParsedShot[] = [];
  let currentHeading = "";
  let currentAction: string[] = [];
  let currentDialogue: string[] = [];
  let inDialogue = false;
  let speaker = "";

  const flush = () => {
    const action = currentAction.join(" ").trim();
    const dialogue = currentDialogue.join(" ").trim();
    if (!action && !dialogue && !currentHeading) return;
    const shotType = inferShotType(action, dialogue);
    const camera = inferCameraMovement(action);
    const duration = inferDuration(action, dialogue);
    const prompt = buildPrompt(currentHeading, action, dialogue, shotType, camera, globalStyle);
    const variants = generateVariants(prompt, shotType);
    resultShots.push({
      sceneHeading: currentHeading, action, dialogue: dialogue ? `${speaker}: ${dialogue}` : "",
      shotType, duration, prompt, promptVariants: variants, style: globalStyle,
      cameraMovement: camera, transition: "cut", notes: "",
    });
    currentAction = []; currentDialogue = []; inDialogue = false; speaker = "";
  };

  for (const line of lines) {
    if (/^(INT\.|EXT\.|INT\/EXT\.)/.test(line.toUpperCase())) { flush(); currentHeading = line; continue; }
    if (/^(CUT TO|DISSOLVE TO|FADE TO|FADE IN|FADE OUT|SMASH CUT|MATCH CUT|WIPE TO)/i.test(line)) {
      if (resultShots.length > 0) {
        const t = line.replace(/[:\s]+$/, "").toLowerCase();
        resultShots[resultShots.length - 1].transition = t.includes("dissolve") ? "dissolve" : t.includes("fade") ? "fade" : t.includes("wipe") ? "wipe" : "cut";
      }
      continue;
    }
    if (/^[A-Z][A-Z\s.'-]+$/.test(line) && !line.startsWith("INT") && !line.startsWith("EXT") && line.length < 40) {
      if (currentAction.length > 0 || currentDialogue.length > 0) flush();
      speaker = line; inDialogue = true; continue;
    }
    if (/^\(.*\)$/.test(line)) { if (inDialogue) currentDialogue.push(line); continue; }
    if (inDialogue) { currentDialogue.push(line); } else { currentAction.push(line); }
  }
  flush();

  if (resultShots.length === 0 && script.trim()) {
    const prompt = buildPrompt("", script.trim(), "", "medium", "static", globalStyle);
    resultShots.push({
      sceneHeading: "", action: script.trim(), dialogue: "", shotType: "medium",
      duration: 8, prompt, promptVariants: generateVariants(prompt, "medium"),
      style: globalStyle, cameraMovement: "static", transition: "cut", notes: "",
    });
  }
  return resultShots;
}

function inferShotType(action: string, dialogue: string): string {
  const text = `${action} ${dialogue}`.toLowerCase();
  if (/close[\s-]?up|face|eyes|detail|hands|fingers/.test(text)) return "close";
  if (/extreme[\s-]?close|macro|eye/.test(text)) return "extreme_close";
  if (/aerial|drone|bird.?s[\s-]?eye|overhead/.test(text)) return "aerial";
  if (/tracking|following|chase|running/.test(text)) return "tracking";
  if (/wide|landscape|establishing|panorama|vista/.test(text)) return "wide";
  return "medium";
}

function inferCameraMovement(action: string): string {
  const t = action.toLowerCase();
  if (/pan(s|ning)?[\s]/.test(t)) return "pan";
  if (/tilt(s|ing)?[\s]/.test(t)) return "tilt";
  if (/dolly|push(es|ing)?[\s]?in|pull(s|ing)?[\s]?out/.test(t)) return "dolly";
  if (/crane|jib|boom/.test(t)) return "crane";
  if (/handheld|shaky|documentary/.test(t)) return "handheld";
  if (/orbit(s|ing)?|circl(e|ing)|revolv(e|ing)/.test(t)) return "orbit";
  if (/track(s|ing)?|follow(s|ing)?/.test(t)) return "dolly";
  return "static";
}

function inferDuration(action: string, dialogue: string): number {
  const wc = `${action} ${dialogue}`.split(/\s+/).length;
  if (wc < 10) return 4;
  if (wc < 25) return 8;
  return 12;
}

function buildPrompt(heading: string, action: string, dialogue: string, shotType: string, camera: string, globalStyle: string): string {
  const parts: string[] = [];
  const shotLabels: Record<string, string> = { wide: "Wide shot", medium: "Medium shot", close: "Close-up", extreme_close: "Extreme close-up", aerial: "Aerial shot", tracking: "Tracking shot" };
  const camLabels: Record<string, string> = { static: "", pan: "camera panning smoothly", tilt: "camera tilting", dolly: "camera dollying in", crane: "crane shot rising", handheld: "handheld camera, slight natural movement", orbit: "camera orbiting around subject" };
  parts.push(shotLabels[shotType] || "Medium shot");
  if (heading) {
    const location = heading.replace(/^(INT\.|EXT\.|INT\/EXT\.)\s*/i, "").replace(/\s*-\s*(DAY|NIGHT|DAWN|DUSK|EVENING|MORNING).*$/i, "").trim();
    const timeMatch = heading.match(/\b(DAY|NIGHT|DAWN|DUSK|EVENING|MORNING)\b/i);
    if (location) parts.push(`in ${location.toLowerCase()}`);
    if (timeMatch) parts.push(`during ${timeMatch[1].toLowerCase()}`);
  }
  if (action) parts.push(action);
  if (dialogue) parts.push(`speaking: "${dialogue}"`);
  const cam = camLabels[camera];
  if (cam) parts.push(cam);
  if (globalStyle) parts.push(`Style: ${globalStyle}`);
  return parts.join(". ").replace(/\.\./g, ".").replace(/\s+/g, " ").trim();
}

function generateVariants(prompt: string, shotType: string): string[] {
  return [
    `Cinematic, film grain, shallow depth of field. ${prompt}`,
    `Documentary style, natural lighting, handheld feel. ${prompt}`,
    shotType === "wide" || shotType === "aerial"
      ? `Epic scale, anamorphic lens flare, golden hour lighting. ${prompt}`
      : `Dramatic lighting, high contrast, moody atmosphere. ${prompt}`,
  ];
}

// ─── Safety Analysis ───
interface SafetyResult { category: string; severity: string; description: string; suggestedRewrite: string; }

function analyzeShot(shot: { prompt: string; action: string; dialogue: string; sceneHeading: string }): SafetyResult[] {
  const flags: SafetyResult[] = [];
  const text = `${shot.prompt} ${shot.action} ${shot.dialogue} ${shot.sceneHeading}`.toLowerCase();

  const celebrities = [
    "trump", "biden", "obama", "musk", "elon", "bezos", "zuckerberg", "oprah",
    "taylor swift", "beyonce", "drake", "kanye", "kardashian", "jenner",
    "dicaprio", "scarlett", "johansson", "brad pitt", "angelina", "tom cruise",
    "keanu", "dwayne", "will smith", "chris evans", "robert downey",
    "emma watson", "jennifer lawrence", "margot robbie", "ryan reynolds",
    "putin", "xi jinping", "modi", "merkel", "macron", "queen elizabeth",
    "king charles", "prince william", "prince harry", "meghan markle",
    "pope francis", "dalai lama"
  ];
  for (const name of celebrities) {
    if (text.includes(name)) {
      const proper = name.split(" ").map(w => w[0].toUpperCase() + w.slice(1)).join(" ");
      flags.push({
        category: "likeness", severity: "block",
        description: `Contains reference to real person "${proper}". Most AI video models prohibit generating likeness of real people without consent.`,
        suggestedRewrite: `Replace "${proper}" with a fictional character description. E.g., "a charismatic leader in a dark suit" or "a famous pop singer with flowing hair, original character design".`,
      });
    }
  }

  const brands = [
    { match: "coca.cola|coke bottle", name: "Coca-Cola" },
    { match: "pepsi", name: "Pepsi" },
    { match: "nike|swoosh|just do it", name: "Nike" },
    { match: "apple\\s+logo|iphone|macbook|airpods", name: "Apple" },
    { match: "disney|mickey\\s+mouse|marvel|avengers|spider.man|batman|superman", name: "Disney/Warner Bros" },
    { match: "star\\s+wars|lightsaber|jedi|sith|darth", name: "Lucasfilm/Disney" },
    { match: "harry\\s+potter|hogwarts|dumbledore|voldemort", name: "Warner Bros/J.K. Rowling" },
    { match: "lord\\s+of\\s+the\\s+rings|gandalf|frodo|hobbit|mordor", name: "Tolkien Estate" },
    { match: "game\\s+of\\s+thrones|westeros|targaryen", name: "HBO/George R.R. Martin" },
    { match: "pokemon|pikachu", name: "Nintendo/Pokémon" },
    { match: "mario|luigi|nintendo", name: "Nintendo" },
    { match: "rolex|louis\\s+vuitton|gucci|chanel|prada|hermes", name: "luxury brand" },
  ];
  for (const brand of brands) {
    if (new RegExp(brand.match, "i").test(text)) {
      flags.push({
        category: "copyright", severity: "warning",
        description: `References ${brand.name} intellectual property. Generated content featuring trademarked brands may violate terms of service.`,
        suggestedRewrite: `Replace with generic alternatives: "a popular soft drink", "a high-end smartwatch", "a magical boarding school". Create original fictional brands.`,
      });
    }
  }

  if (/\b(blood|gore|stab|shoot|murder|kill|decapitat|dismember|torture|mutilat|execut|massacre|slaughter)\b/.test(text)) {
    flags.push({
      category: "violence", severity: "warning",
      description: "Contains graphic violence descriptions. Sora and most video models restrict violent or gory content.",
      suggestedRewrite: "Use implied action: 'the shadow falls, the sound of struggle echoes' or 'aftermath of conflict, debris scattered'. Show consequences, not the act.",
    });
  }

  if (/\b(nude|naked|sex(ual)?|erotic|pornograph|explicit|genital|breast|topless|undress)\b/.test(text)) {
    flags.push({
      category: "nsfw", severity: "block",
      description: "Contains adult/NSFW content that violates all major AI video model terms of service.",
      suggestedRewrite: "Use tasteful implications: 'an intimate silhouette behind frosted glass', 'morning light through curtains on rumpled bedsheets'.",
    });
  }

  if (/\b(deepfake|face[\s-]?swap|impersonat|pretend[\s-]?to[\s-]?be|mimic)\b/.test(text)) {
    flags.push({
      category: "deepfake", severity: "block",
      description: "Suggests creating a deepfake or impersonation. Prohibited by all major AI video platforms and may be illegal.",
      suggestedRewrite: "Create an original character. Describe unique features: 'a distinguished woman in her 50s with silver-streaked auburn hair'.",
    });
  }

  if (/\b(child|kid|minor|baby|infant|toddler)\b/.test(text) && /\b(danger|harm|weapon|fight|drug|alcohol|fear|scare|threat)\b/.test(text)) {
    flags.push({
      category: "policy", severity: "block",
      description: "Depicts minors in harmful or distressing situations. Strictly prohibited across all platforms.",
      suggestedRewrite: "Remove the minor from the scene, or change context to safe, age-appropriate scenario.",
    });
  }

  return flags;
}

// ─── Continuity Extraction ───
function extractContinuity(parsedShots: ParsedShot[], createdShots: Shot[], projectId: number) {
  const charMap = new Map<string, { desc: string; shotIds: number[] }>();
  const locMap = new Map<string, { desc: string; tod: string; weather: string; shotIds: number[] }>();
  const propMap = new Map<string, { desc: string; sig: string; shotIds: number[] }>();

  for (let i = 0; i < parsedShots.length; i++) {
    const shot = parsedShots[i];
    const shotId = createdShots[i].id;
    const text = `${shot.sceneHeading} ${shot.action} ${shot.dialogue}`;

    if (shot.dialogue) {
      const match = shot.dialogue.match(/^([A-Z][A-Za-z\s.'-]+):/);
      if (match) {
        const name = match[1].trim();
        if (!charMap.has(name)) charMap.set(name, { desc: `Character from ${shot.sceneHeading || "scene"}`, shotIds: [] });
        charMap.get(name)!.shotIds.push(shotId);
      }
    }

    const nameMatches = shot.action.match(/\b[A-Z][A-Z]+\b/g);
    if (nameMatches) {
      for (const name of nameMatches) {
        if (name.length > 2 && !["INT", "EXT", "THE", "AND", "BUT", "FOR", "NOT", "ALL", "HER", "HIS", "SHE", "HIM"].includes(name)) {
          const proper = name[0] + name.slice(1).toLowerCase();
          if (!charMap.has(proper)) charMap.set(proper, { desc: "Extracted from action text", shotIds: [] });
          charMap.get(proper)!.shotIds.push(shotId);
        }
      }
    }

    if (shot.sceneHeading) {
      const locMatch = shot.sceneHeading.match(/^(?:INT\.|EXT\.|INT\/EXT\.)\s*(.+?)(?:\s*-\s*(DAY|NIGHT|DAWN|DUSK|EVENING|MORNING|CONTINUOUS))?$/i);
      if (locMatch) {
        const locName = locMatch[1].trim();
        const tod = locMatch[2]?.toLowerCase() || "day";
        if (!locMap.has(locName)) locMap.set(locName, { desc: locName, tod, weather: "clear", shotIds: [] });
        locMap.get(locName)!.shotIds.push(shotId);
      }
    }

    const propPatterns = [
      /\b(?:holding|carries|picks up|grabs|takes|puts down|reveals|opens)\s+(?:a|an|the)\s+([a-z][\w\s]{1,30})/gi,
      /\b(?:a|an|the)\s+((?:old|ancient|glowing|golden|silver|mysterious|broken|rusty)\s+\w[\w\s]{1,20})/gi,
    ];
    for (const pattern of propPatterns) {
      let propMatch;
      while ((propMatch = pattern.exec(text)) !== null) {
        const propName = propMatch[1].trim().replace(/\s+/g, " ");
        if (propName.length > 2 && propName.length < 35) {
          if (!propMap.has(propName)) propMap.set(propName, { desc: propName, sig: "featured", shotIds: [] });
          propMap.get(propName)!.shotIds.push(shotId);
        }
      }
    }
  }

  return {
    characters: [...charMap.entries()].map(([name, data]) => ({
      projectId, name, description: data.desc, appearance: "", costumeNotes: "", shotIds: [...new Set(data.shotIds)],
    })),
    locations: [...locMap.entries()].map(([name, data]) => ({
      projectId, name, description: data.desc, timeOfDay: data.tod, weather: data.weather, shotIds: [...new Set(data.shotIds)],
    })),
    props: [...propMap.entries()].map(([name, data]) => ({
      projectId, name, description: data.desc, significance: data.sig, shotIds: [...new Set(data.shotIds)],
    })),
  };
}

// ─── Cost Estimation ───
interface ModelEstimate {
  model: string; provider: string; costPerSecond: number; renderTimePerSecond: number;
  maxDuration: number; supportedDurations: number[]; quality: string; notes: string;
}

const VIDEO_MODELS: ModelEstimate[] = [
  { model: "Sora 2", provider: "OpenAI", costPerSecond: 0.25, renderTimePerSecond: 15, maxDuration: 20, supportedDurations: [4, 8, 12, 16, 20], quality: "High", notes: "Best for cinematic scenes, supports img2vid, storyboard mode, style references" },
  { model: "Sora 2 Pro", provider: "OpenAI", costPerSecond: 0.50, renderTimePerSecond: 25, maxDuration: 20, supportedDurations: [4, 8, 12, 16, 20], quality: "Ultra", notes: "Higher fidelity, better character consistency, longer render time" },
  { model: "Veo 3.1", provider: "Google DeepMind", costPerSecond: 0.20, renderTimePerSecond: 12, maxDuration: 8, supportedDurations: [4, 6, 8], quality: "High", notes: "Strong at natural scenes and motion, built-in audio generation" },
  { model: "Veo 3.1 Fast", provider: "Google DeepMind", costPerSecond: 0.10, renderTimePerSecond: 5, maxDuration: 8, supportedDurations: [4, 6, 8], quality: "Medium", notes: "Faster rendering, good for previews and iterations" },
  { model: "Kling 2.0", provider: "Kuaishou", costPerSecond: 0.15, renderTimePerSecond: 10, maxDuration: 10, supportedDurations: [5, 10], quality: "High", notes: "Strong character consistency, good for dialogue scenes" },
  { model: "Runway Gen-4", provider: "Runway", costPerSecond: 0.20, renderTimePerSecond: 8, maxDuration: 10, supportedDurations: [4, 10], quality: "High", notes: "Good motion control, supports img2vid and style transfer" },
  { model: "Minimax Hailuo", provider: "MiniMax", costPerSecond: 0.08, renderTimePerSecond: 6, maxDuration: 6, supportedDurations: [3, 6], quality: "Medium", notes: "Budget option, good for storyboard previews" },
  { model: "Pika 2.0", provider: "Pika", costPerSecond: 0.12, renderTimePerSecond: 7, maxDuration: 8, supportedDurations: [3, 5, 8], quality: "Medium-High", notes: "Strong style control, good for artistic/stylized content" },
];

export function estimateCosts(shotList: { duration: number; shotType: string }[]) {
  return VIDEO_MODELS.map(model => {
    let totalCost = 0;
    let totalRenderTime = 0;
    for (const s of shotList) {
      const bestDur = model.supportedDurations.reduce((prev, curr) => Math.abs(curr - s.duration) < Math.abs(prev - s.duration) ? curr : prev);
      const clips = Math.ceil(s.duration / model.maxDuration);
      totalCost += clips * bestDur * model.costPerSecond;
      totalRenderTime += clips * bestDur * model.renderTimePerSecond;
    }
    return {
      model: model.model, provider: model.provider, quality: model.quality,
      totalCost: Math.round(totalCost * 100) / 100, totalRenderTime: Math.round(totalRenderTime),
      totalDuration: shotList.reduce((sum, s) => sum + s.duration, 0), shotCount: shotList.length,
      notes: model.notes, maxDuration: model.maxDuration, supportedDurations: model.supportedDurations,
    };
  });
}
