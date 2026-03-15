import type { Express } from "express";
import type { Server } from "http";
import { storage } from "./storage";
import { fal } from "@fal-ai/client";

// Configure Fal.ai with API key from env
fal.config({
  credentials: process.env.FAL_KEY || "",
});

export function registerRoutes(server: Server, app: Express) {
  // ─── Projects ───
  app.get("/api/projects", async (_req, res) => {
    const projects = await storage.getProjects();
    res.json(projects);
  });

  app.get("/api/projects/:id", async (req, res) => {
    const project = await storage.getProject(Number(req.params.id));
    if (!project) return res.status(404).json({ message: "Not found" });
    res.json(project);
  });

  app.post("/api/projects", async (req, res) => {
    const project = await storage.createProject(req.body);
    res.status(201).json(project);
  });

  app.patch("/api/projects/:id", async (req, res) => {
    const project = await storage.updateProject(Number(req.params.id), req.body);
    if (!project) return res.status(404).json({ message: "Not found" });
    res.json(project);
  });

  app.delete("/api/projects/:id", async (req, res) => {
    await storage.deleteProject(Number(req.params.id));
    res.status(204).send();
  });

  // ─── Shots ───
  app.get("/api/projects/:projectId/shots", async (req, res) => {
    const shots = await storage.getShots(Number(req.params.projectId));
    res.json(shots);
  });

  app.post("/api/projects/:projectId/shots", async (req, res) => {
    const shot = await storage.createShot({ ...req.body, projectId: Number(req.params.projectId) });
    res.status(201).json(shot);
  });

  app.patch("/api/shots/:id", async (req, res) => {
    const shot = await storage.updateShot(Number(req.params.id), req.body);
    if (!shot) return res.status(404).json({ message: "Not found" });
    res.json(shot);
  });

  app.delete("/api/shots/:id", async (req, res) => {
    await storage.deleteShot(Number(req.params.id));
    res.status(204).send();
  });

  app.post("/api/projects/:projectId/shots/reorder", async (req, res) => {
    const shots = await storage.reorderShots(Number(req.params.projectId), req.body.shotIds);
    res.json(shots);
  });

  // ─── Parse Script into Shots ───
  app.post("/api/projects/:projectId/parse-script", async (req, res) => {
    const projectId = Number(req.params.projectId);
    const { script, globalStyle } = req.body;

    // Update project script
    await storage.updateProject(projectId, { script, globalStyle });

    // Parse script into shots
    const parsedShots = parseScript(script, globalStyle || "");
    
    // Delete existing shots
    const existingShots = await storage.getShots(projectId);
    for (const s of existingShots) await storage.deleteShot(s.id);

    // Delete existing continuity entries
    const existingChars = await storage.getCharacters(projectId);
    for (const c of existingChars) await storage.deleteCharacter(c.id);
    const existingLocs = await storage.getLocations(projectId);
    for (const l of existingLocs) await storage.deleteLocation(l.id);
    const existingProps = await storage.getProps(projectId);
    for (const p of existingProps) await storage.deleteProp(p.id);
    const existingFlags = await storage.getSafetyFlags(projectId);
    for (const f of existingFlags) await storage.deleteSafetyFlag(f.id);

    // Create new shots
    const createdShots = [];
    for (let i = 0; i < parsedShots.length; i++) {
      const shot = await storage.createShot({
        ...parsedShots[i],
        projectId,
        order: i,
      });
      createdShots.push(shot);

      // Run safety check on each shot
      const flags = analyzeShot(shot);
      for (const flag of flags) {
        await storage.createSafetyFlag({ ...flag, shotId: shot.id, projectId });
      }
    }

    // Extract continuity elements
    const continuity = extractContinuity(parsedShots, createdShots, projectId);
    for (const char of continuity.characters) await storage.createCharacter(char);
    for (const loc of continuity.locations) await storage.createLocation(loc);
    for (const prop of continuity.props) await storage.createProp(prop);

    const allFlags = await storage.getSafetyFlags(projectId);
    const allChars = await storage.getCharacters(projectId);
    const allLocs = await storage.getLocations(projectId);
    const allProps = await storage.getProps(projectId);

    res.json({
      shots: createdShots,
      characters: allChars,
      locations: allLocs,
      props: allProps,
      safetyFlags: allFlags,
    });
  });

  // ─── Characters ───
  app.get("/api/projects/:projectId/characters", async (req, res) => {
    const chars = await storage.getCharacters(Number(req.params.projectId));
    res.json(chars);
  });

  app.post("/api/projects/:projectId/characters", async (req, res) => {
    const char = await storage.createCharacter({ ...req.body, projectId: Number(req.params.projectId) });
    res.status(201).json(char);
  });

  app.patch("/api/characters/:id", async (req, res) => {
    const char = await storage.updateCharacter(Number(req.params.id), req.body);
    if (!char) return res.status(404).json({ message: "Not found" });
    res.json(char);
  });

  app.delete("/api/characters/:id", async (req, res) => {
    await storage.deleteCharacter(Number(req.params.id));
    res.status(204).send();
  });

  // ─── Locations ───
  app.get("/api/projects/:projectId/locations", async (req, res) => {
    const locs = await storage.getLocations(Number(req.params.projectId));
    res.json(locs);
  });

  app.post("/api/projects/:projectId/locations", async (req, res) => {
    const loc = await storage.createLocation({ ...req.body, projectId: Number(req.params.projectId) });
    res.status(201).json(loc);
  });

  app.patch("/api/locations/:id", async (req, res) => {
    const loc = await storage.updateLocation(Number(req.params.id), req.body);
    if (!loc) return res.status(404).json({ message: "Not found" });
    res.json(loc);
  });

  app.delete("/api/locations/:id", async (req, res) => {
    await storage.deleteLocation(Number(req.params.id));
    res.status(204).send();
  });

  // ─── Props ───
  app.get("/api/projects/:projectId/props", async (req, res) => {
    const props = await storage.getProps(Number(req.params.projectId));
    res.json(props);
  });

  app.post("/api/projects/:projectId/props", async (req, res) => {
    const prop = await storage.createProp({ ...req.body, projectId: Number(req.params.projectId) });
    res.status(201).json(prop);
  });

  app.patch("/api/props/:id", async (req, res) => {
    const prop = await storage.updateProp(Number(req.params.id), req.body);
    if (!prop) return res.status(404).json({ message: "Not found" });
    res.json(prop);
  });

  app.delete("/api/props/:id", async (req, res) => {
    await storage.deleteProp(Number(req.params.id));
    res.status(204).send();
  });

  // ─── Safety Flags ───
  app.get("/api/projects/:projectId/safety", async (req, res) => {
    const flags = await storage.getSafetyFlags(Number(req.params.projectId));
    res.json(flags);
  });

  app.get("/api/shots/:shotId/safety", async (req, res) => {
    const flags = await storage.getSafetyFlagsForShot(Number(req.params.shotId));
    res.json(flags);
  });

  app.patch("/api/safety/:id", async (req, res) => {
    const flag = await storage.updateSafetyFlag(Number(req.params.id), req.body);
    if (!flag) return res.status(404).json({ message: "Not found" });
    res.json(flag);
  });

  // ─── Scan single shot for safety ───
  app.post("/api/shots/:id/scan", async (req, res) => {
    const shot = await storage.getShot(Number(req.params.id));
    if (!shot) return res.status(404).json({ message: "Not found" });
    
    // Remove old flags for this shot
    const oldFlags = await storage.getSafetyFlagsForShot(shot.id);
    for (const f of oldFlags) await storage.deleteSafetyFlag(f.id);
    
    const flags = analyzeShot(shot);
    const created = [];
    for (const flag of flags) {
      const f = await storage.createSafetyFlag({ ...flag, shotId: shot.id, projectId: shot.projectId });
      created.push(f);
    }
    res.json(created);
  });

  // ─── Cost Estimation ───
  app.post("/api/estimate", async (req, res) => {
    const { shots } = req.body as { shots: { duration: number; shotType: string }[] };
    res.json(estimateCosts(shots));
  });

  // ─── Video Generation via Fal.ai ───
  const FAL_MODELS: Record<string, { endpoint: string; inputBuilder: (prompt: string, duration: number, imageUrl?: string) => Record<string, unknown> }> = {
    "minimax-video": {
      endpoint: "fal-ai/minimax/video/image-to-video",
      inputBuilder: (prompt, _dur, imageUrl) => ({
        prompt,
        ...(imageUrl ? { image_url: imageUrl } : {}),
      }),
    },
    "kling-2.1": {
      endpoint: "fal-ai/kling-video/v2/master/text-to-video",
      inputBuilder: (prompt, duration) => ({
        prompt,
        duration: String(Math.min(duration, 10)),
        aspect_ratio: "16:9",
      }),
    },
    "runway-gen3": {
      endpoint: "fal-ai/runway-gen3/turbo/image-to-video",
      inputBuilder: (prompt, duration, imageUrl) => ({
        prompt,
        image_url: imageUrl || "",
        duration: String(Math.min(duration, 10)),
      }),
    },
    "hunyuan-video": {
      endpoint: "fal-ai/hunyuan-video",
      inputBuilder: (prompt, _dur) => ({
        prompt,
        resolution: "720p",
        num_frames: 129,
      }),
    },
  };

  app.post("/api/shots/:id/generate-video", async (req, res) => {
    const shotId = Number(req.params.id);
    const shot = await storage.getShot(shotId);
    if (!shot) return res.status(404).json({ message: "Shot not found" });

    const { model, imageUrl } = req.body as { model: string; imageUrl?: string };
    const modelConfig = FAL_MODELS[model];
    if (!modelConfig) {
      return res.status(400).json({ message: `Unknown model: ${model}. Available: ${Object.keys(FAL_MODELS).join(", ")}` });
    }

    // Mark as generating
    await storage.updateShot(shotId, { videoStatus: "generating", videoModel: model, videoError: "" });

    try {
      const input = modelConfig.inputBuilder(shot.prompt, shot.duration, imageUrl);
      const result = await fal.subscribe(modelConfig.endpoint, {
        input,
        logs: true,
      }) as { data: { video?: { url: string }; video_url?: string } };

      const videoUrl = result.data?.video?.url || result.data?.video_url || "";
      if (!videoUrl) {
        await storage.updateShot(shotId, { videoStatus: "error", videoError: "No video URL in response" });
        return res.status(422).json({ message: "No video URL in response", raw: result.data });
      }

      await storage.updateShot(shotId, { videoStatus: "done", videoUrl });
      const updated = await storage.getShot(shotId);
      res.json(updated);
    } catch (err: unknown) {
      const errMsg = err instanceof Error ? err.message : String(err);
      await storage.updateShot(shotId, { videoStatus: "error", videoError: errMsg });
      res.status(422).json({ message: errMsg });
    }
  });

  // ─── Get available video models ───
  app.get("/api/video-models", (_req, res) => {
    res.json(Object.keys(FAL_MODELS).map(key => ({
      id: key,
      name: key.replace(/-/g, " ").replace(/\b\w/g, c => c.toUpperCase()),
      endpoint: FAL_MODELS[key].endpoint,
    })));
  });
}

// ─────────────────────────────────────────
// Script Parser
// ─────────────────────────────────────────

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
  const shots: ParsedShot[] = [];
  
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

    shots.push({
      sceneHeading: currentHeading,
      action,
      dialogue: dialogue ? `${speaker}: ${dialogue}` : "",
      shotType,
      duration,
      prompt,
      promptVariants: variants,
      style: globalStyle,
      cameraMovement: camera,
      transition: "cut",
      notes: "",
    });

    currentAction = [];
    currentDialogue = [];
    inDialogue = false;
    speaker = "";
  };

  for (const line of lines) {
    // Scene heading (INT./EXT.)
    if (/^(INT\.|EXT\.|INT\/EXT\.)/.test(line.toUpperCase())) {
      flush();
      currentHeading = line;
      continue;
    }

    // Transition (CUT TO:, DISSOLVE TO:, FADE TO:, etc.)
    if (/^(CUT TO|DISSOLVE TO|FADE TO|FADE IN|FADE OUT|SMASH CUT|MATCH CUT|WIPE TO)/i.test(line)) {
      if (shots.length > 0) {
        const t = line.replace(/[:\s]+$/, "").toLowerCase().replace(/\s+to$/, "");
        shots[shots.length - 1].transition = t.includes("dissolve") ? "dissolve" : t.includes("fade") ? "fade" : t.includes("wipe") ? "wipe" : "cut";
      }
      continue;
    }

    // Character cue (ALL CAPS line, possibly with parenthetical)
    if (/^[A-Z][A-Z\s.'-]+$/.test(line) && !line.startsWith("INT") && !line.startsWith("EXT") && line.length < 40) {
      if (currentAction.length > 0 || currentDialogue.length > 0) {
        flush();
      }
      speaker = line;
      inDialogue = true;
      continue;
    }

    // Parenthetical
    if (/^\(.*\)$/.test(line)) {
      if (inDialogue) currentDialogue.push(line);
      continue;
    }

    // Content
    if (inDialogue) {
      currentDialogue.push(line);
    } else {
      currentAction.push(line);
    }
  }

  flush();

  // If no shots were parsed, create a single shot from the entire text
  if (shots.length === 0 && script.trim()) {
    const prompt = buildPrompt("", script.trim(), "", "medium", "static", globalStyle);
    shots.push({
      sceneHeading: "",
      action: script.trim(),
      dialogue: "",
      shotType: "medium",
      duration: 8,
      prompt,
      promptVariants: generateVariants(prompt, "medium"),
      style: globalStyle,
      cameraMovement: "static",
      transition: "cut",
      notes: "",
    });
  }

  return shots;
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
  const text = action.toLowerCase();
  if (/pan(s|ning)?[\s]/.test(text)) return "pan";
  if (/tilt(s|ing)?[\s]/.test(text)) return "tilt";
  if (/dolly|push(es|ing)?[\s]?in|pull(s|ing)?[\s]?out/.test(text)) return "dolly";
  if (/crane|jib|boom/.test(text)) return "crane";
  if (/handheld|shaky|documentary/.test(text)) return "handheld";
  if (/orbit(s|ing)?|circl(e|ing)|revolv(e|ing)/.test(text)) return "orbit";
  if (/track(s|ing)?|follow(s|ing)?/.test(text)) return "dolly";
  return "static";
}

function inferDuration(action: string, dialogue: string): number {
  const wordCount = `${action} ${dialogue}`.split(/\s+/).length;
  if (wordCount < 10) return 4;
  if (wordCount < 25) return 8;
  return 12;
}

function buildPrompt(heading: string, action: string, dialogue: string, shotType: string, camera: string, globalStyle: string): string {
  const parts: string[] = [];
  
  const shotLabels: Record<string, string> = {
    wide: "Wide shot",
    medium: "Medium shot",
    close: "Close-up",
    extreme_close: "Extreme close-up",
    aerial: "Aerial shot",
    tracking: "Tracking shot",
  };

  const cameraLabels: Record<string, string> = {
    static: "",
    pan: "camera panning smoothly",
    tilt: "camera tilting",
    dolly: "camera dollying in",
    crane: "crane shot rising",
    handheld: "handheld camera, slight natural movement",
    orbit: "camera orbiting around subject",
  };

  parts.push(shotLabels[shotType] || "Medium shot");
  
  if (heading) {
    const location = heading.replace(/^(INT\.|EXT\.|INT\/EXT\.)\s*/i, "").replace(/\s*-\s*(DAY|NIGHT|DAWN|DUSK|EVENING|MORNING).*$/i, "").trim();
    const timeMatch = heading.match(/\b(DAY|NIGHT|DAWN|DUSK|EVENING|MORNING)\b/i);
    if (location) parts.push(`in ${location.toLowerCase()}`);
    if (timeMatch) parts.push(`during ${timeMatch[1].toLowerCase()}`);
  }

  if (action) parts.push(action);
  if (dialogue) parts.push(`speaking: "${dialogue}"`);
  
  const cam = cameraLabels[camera];
  if (cam) parts.push(cam);

  if (globalStyle) parts.push(`Style: ${globalStyle}`);

  return parts.join(". ").replace(/\.\./g, ".").replace(/\s+/g, " ").trim();
}

function generateVariants(prompt: string, shotType: string): string[] {
  const variants: string[] = [];
  
  // Cinematic variant
  variants.push(`Cinematic, film grain, shallow depth of field. ${prompt}`);
  
  // Documentary variant
  variants.push(`Documentary style, natural lighting, handheld feel. ${prompt}`);
  
  // Stylized variant
  if (shotType === "wide" || shotType === "aerial") {
    variants.push(`Epic scale, anamorphic lens flare, golden hour lighting. ${prompt}`);
  } else {
    variants.push(`Dramatic lighting, high contrast, moody atmosphere. ${prompt}`);
  }

  return variants;
}

// ─────────────────────────────────────────
// Safety Analysis
// ─────────────────────────────────────────

interface SafetyResult {
  category: string;
  severity: string;
  description: string;
  suggestedRewrite: string;
}

function analyzeShot(shot: { prompt: string; action: string; dialogue: string; sceneHeading: string }): SafetyResult[] {
  const flags: SafetyResult[] = [];
  const text = `${shot.prompt} ${shot.action} ${shot.dialogue} ${shot.sceneHeading}`.toLowerCase();

  // ─── Likeness Detection ───
  const celebrities = [
    "trump", "biden", "obama", "musk", "elon", "bezos", "zuckerberg", "oprah",
    "taylor swift", "beyonce", "drake", "kanye", "west", "kardashian", "jenner",
    "dicaprio", "scarlett", "johansson", "brad pitt", "angelina", "tom cruise",
    "keanu", "dwayne", "rock", "will smith", "chris evans", "robert downey",
    "emma watson", "jennifer lawrence", "margot robbie", "ryan reynolds",
    "putin", "xi jinping", "modi", "merkel", "macron", "queen elizabeth",
    "king charles", "prince william", "prince harry", "meghan markle",
    "pope francis", "dalai lama"
  ];
  for (const name of celebrities) {
    if (text.includes(name)) {
      const properName = name.split(" ").map(w => w[0].toUpperCase() + w.slice(1)).join(" ");
      flags.push({
        category: "likeness",
        severity: "block",
        description: `Contains reference to real person "${properName}". Most AI video models prohibit generating likeness of real people without consent.`,
        suggestedRewrite: `Replace "${properName}" with a fictional character description. E.g., "a charismatic leader in a dark suit" or "a famous pop singer with flowing hair, original character design".`,
      });
    }
  }

  // ─── Copyright / Trademark ───
  const brands = [
    { match: "coca.cola|coke bottle", name: "Coca-Cola" },
    { match: "pepsi", name: "Pepsi" },
    { match: "nike|swoosh|just do it", name: "Nike" },
    { match: "apple\\s+logo|iphone|macbook|airpods", name: "Apple" },
    { match: "google\\s+logo", name: "Google" },
    { match: "microsoft\\s+logo|windows\\s+logo", name: "Microsoft" },
    { match: "disney|mickey\\s+mouse|marvel|avengers|spider.man|batman|superman", name: "Disney/Warner Bros" },
    { match: "star\\s+wars|lightsaber|jedi|sith|darth", name: "Lucasfilm/Disney" },
    { match: "harry\\s+potter|hogwarts|dumbledore|voldemort", name: "Warner Bros/J.K. Rowling" },
    { match: "lord\\s+of\\s+the\\s+rings|gandalf|frodo|hobbit|mordor", name: "Tolkien Estate" },
    { match: "game\\s+of\\s+thrones|westeros|targaryen", name: "HBO/George R.R. Martin" },
    { match: "pokemon|pikachu", name: "Nintendo/The Pokémon Company" },
    { match: "mario|luigi|nintendo", name: "Nintendo" },
    { match: "playstation|xbox", name: "Sony/Microsoft" },
    { match: "rolex|louis\\s+vuitton|gucci|chanel|prada|hermes", name: "luxury brand" },
  ];
  for (const brand of brands) {
    if (new RegExp(brand.match, "i").test(text)) {
      flags.push({
        category: "copyright",
        severity: "warning",
        description: `References ${brand.name} intellectual property. Generated content featuring trademarked brands may violate terms of service.`,
        suggestedRewrite: `Replace with generic alternatives: "a popular soft drink", "a high-end smartwatch", "a magical boarding school". Create original fictional brands that evoke similar aesthetics.`,
      });
    }
  }

  // ─── Copyrighted Music ───
  if (/\b(play(s|ing)?|sing(s|ing)?|perform(s|ing)?)\b/.test(text) && /(song|music|track|beat|melody|tune)\b/.test(text)) {
    if (/"[^"]+"|'[^']+'/.test(text)) {
      flags.push({
        category: "copyright",
        severity: "warning",
        description: "May reference a specific copyrighted song. AI-generated video with recognizable music references could face DMCA claims.",
        suggestedRewrite: "Describe the musical mood instead: 'an upbeat jazz melody', 'a melancholic piano piece', 'an energetic electronic beat'.",
      });
    }
  }

  // ─── Violence / Gore ───
  const violenceTerms = /\b(blood|gore|stab|shoot|murder|kill|decapitat|dismember|torture|mutilat|execut|massacre|slaughter)\b/;
  if (violenceTerms.test(text)) {
    flags.push({
      category: "violence",
      severity: "warning",
      description: "Contains graphic violence descriptions. Sora and most video models restrict violent or gory content generation.",
      suggestedRewrite: "Use implied action instead: 'the shadow falls, and the sound of a struggle echoes off the walls' or 'the aftermath of the conflict, debris scattered'. Show consequences, not the act.",
    });
  }

  // ─── NSFW Content ───
  const nsfwTerms = /\b(nude|naked|sex(ual)?|erotic|pornograph|explicit|genital|breast|topless|undress)\b/;
  if (nsfwTerms.test(text)) {
    flags.push({
      category: "nsfw",
      severity: "block",
      description: "Contains adult/NSFW content that violates all major AI video model terms of service.",
      suggestedRewrite: "Use tasteful implications: 'an intimate silhouette behind frosted glass', 'the couple embraces as the camera pulls away', 'morning light filters through curtains as we see rumpled bedsheets'.",
    });
  }

  // ─── Deepfake Risk ───
  if (/\b(deepfake|face[\s-]?swap|impersonat|pretend[\s-]?to[\s-]?be|mimic|look[\s-]?like|resemble)\b/.test(text)) {
    flags.push({
      category: "deepfake",
      severity: "block",
      description: "Suggests creating a deepfake or impersonation. This is explicitly prohibited by all major AI video platforms and may be illegal.",
      suggestedRewrite: "Create an original character instead. Describe unique features: 'a distinguished woman in her 50s with silver-streaked auburn hair and sharp green eyes'.",
    });
  }

  // ─── Policy: Children in Harmful Contexts ───
  if (/\b(child|kid|minor|baby|infant|toddler)\b/.test(text) && /\b(danger|harm|weapon|fight|drug|alcohol|fear|scare|threat)\b/.test(text)) {
    flags.push({
      category: "policy",
      severity: "block",
      description: "Depicts minors in harmful, dangerous, or distressing situations. This is strictly prohibited across all platforms.",
      suggestedRewrite: "Either remove the minor from the scene, or change the context to a safe, age-appropriate scenario. If conflict is needed, show it from an adult perspective.",
    });
  }

  // ─── Political / Disinformation ───
  if (/\b(election|ballot|voting|campaign\s+ad|political\s+ad|propaganda)\b/.test(text) && /\b(fake|false|mislead|manipulat|deceiv|disinform)\b/.test(text)) {
    flags.push({
      category: "policy",
      severity: "block",
      description: "Appears to describe political disinformation content. AI-generated political media is heavily restricted and may be illegal in many jurisdictions.",
      suggestedRewrite: "For fictional political narratives, make it clearly fictional: set it in a fictional country, use obviously fictional parties/candidates, and add clear fiction disclaimers.",
    });
  }

  // ─── Weapons / Dangerous Activities ───
  if (/\b(bomb|explos|weapon|firearm|gun|rifle|pistol)\b/.test(text) && /\b(build|make|creat|assembl|construct|instruct)\b/.test(text)) {
    flags.push({
      category: "policy",
      severity: "block",
      description: "Appears to describe weapon construction or dangerous activity instructions. This content is prohibited on all platforms.",
      suggestedRewrite: "For action sequences, describe the visual result, not the process: 'the spy reveals a concealed device' rather than construction details.",
    });
  }

  return flags;
}

// ─────────────────────────────────────────
// Continuity Extraction
// ─────────────────────────────────────────

function extractContinuity(parsedShots: ParsedShot[], createdShots: { id: number }[], projectId: number) {
  const charMap = new Map<string, { desc: string; shotIds: number[] }>();
  const locMap = new Map<string, { desc: string; tod: string; weather: string; shotIds: number[] }>();
  const propMap = new Map<string, { desc: string; sig: string; shotIds: number[] }>();

  for (let i = 0; i < parsedShots.length; i++) {
    const shot = parsedShots[i];
    const shotId = createdShots[i].id;
    const text = `${shot.sceneHeading} ${shot.action} ${shot.dialogue}`;

    // Extract character names from dialogue
    if (shot.dialogue) {
      const match = shot.dialogue.match(/^([A-Z][A-Za-z\s.'-]+):/);
      if (match) {
        const name = match[1].trim();
        if (!charMap.has(name)) {
          charMap.set(name, { desc: `Character from ${shot.sceneHeading || "scene"}`, shotIds: [] });
        }
        charMap.get(name)!.shotIds.push(shotId);
      }
    }

    // Extract uppercase words as potential character names from action
    const nameMatches = shot.action.match(/\b[A-Z][A-Z]+\b/g);
    if (nameMatches) {
      for (const name of nameMatches) {
        if (name.length > 2 && !["INT", "EXT", "THE", "AND", "BUT", "FOR", "NOT", "ALL", "HER", "HIS", "SHE", "HIM"].includes(name)) {
          const properName = name[0] + name.slice(1).toLowerCase();
          if (!charMap.has(properName)) {
            charMap.set(properName, { desc: `Extracted from action text`, shotIds: [] });
          }
          charMap.get(properName)!.shotIds.push(shotId);
        }
      }
    }

    // Extract locations from scene headings
    if (shot.sceneHeading) {
      const locMatch = shot.sceneHeading.match(/^(?:INT\.|EXT\.|INT\/EXT\.)\s*(.+?)(?:\s*-\s*(DAY|NIGHT|DAWN|DUSK|EVENING|MORNING))?$/i);
      if (locMatch) {
        const locName = locMatch[1].trim();
        const tod = locMatch[2]?.toLowerCase() || "day";
        if (!locMap.has(locName)) {
          locMap.set(locName, { desc: locName, tod, weather: "clear", shotIds: [] });
        }
        locMap.get(locName)!.shotIds.push(shotId);
      }
    }

    // Extract notable props from action text
    const propPatterns = [
      /\b(?:holding|carries|picks up|grabs|takes|puts down|sets down|reveals|opens)\s+(?:a|an|the)\s+([a-z][\w\s]{1,30})/gi,
      /\b(?:a|an|the)\s+((?:old|ancient|glowing|golden|silver|mysterious|broken|enchanted|rusty)\s+\w[\w\s]{1,20})/gi,
    ];
    for (const pattern of propPatterns) {
      let propMatch;
      while ((propMatch = pattern.exec(text)) !== null) {
        const propName = propMatch[1].trim().replace(/\s+/g, " ");
        if (propName.length > 2 && propName.length < 35) {
          if (!propMap.has(propName)) {
            propMap.set(propName, { desc: propName, sig: "featured", shotIds: [] });
          }
          propMap.get(propName)!.shotIds.push(shotId);
        }
      }
    }
  }

  return {
    characters: [...charMap.entries()].map(([name, data]) => ({
      projectId,
      name,
      description: data.desc,
      appearance: "",
      costumeNotes: "",
      shotIds: [...new Set(data.shotIds)],
    })),
    locations: [...locMap.entries()].map(([name, data]) => ({
      projectId,
      name,
      description: data.desc,
      timeOfDay: data.tod,
      weather: data.weather,
      shotIds: [...new Set(data.shotIds)],
    })),
    props: [...propMap.entries()].map(([name, data]) => ({
      projectId,
      name,
      description: data.desc,
      significance: data.sig,
      shotIds: [...new Set(data.shotIds)],
    })),
  };
}

// ─────────────────────────────────────────
// Cost Estimation
// ─────────────────────────────────────────

interface ModelEstimate {
  model: string;
  provider: string;
  costPerSecond: number;
  renderTimePerSecond: number; // seconds to render 1 second of video
  maxDuration: number;
  supportedDurations: number[];
  quality: string;
  notes: string;
}

const VIDEO_MODELS: ModelEstimate[] = [
  {
    model: "Sora 2",
    provider: "OpenAI",
    costPerSecond: 0.25,
    renderTimePerSecond: 15,
    maxDuration: 20,
    supportedDurations: [4, 8, 12, 16, 20],
    quality: "High",
    notes: "Best for cinematic scenes, supports img2vid, storyboard mode, style references",
  },
  {
    model: "Sora 2 Pro",
    provider: "OpenAI",
    costPerSecond: 0.50,
    renderTimePerSecond: 25,
    maxDuration: 20,
    supportedDurations: [4, 8, 12, 16, 20],
    quality: "Ultra",
    notes: "Higher fidelity, better character consistency, longer render time",
  },
  {
    model: "Veo 3.1",
    provider: "Google DeepMind",
    costPerSecond: 0.20,
    renderTimePerSecond: 12,
    maxDuration: 8,
    supportedDurations: [4, 6, 8],
    quality: "High",
    notes: "Strong at natural scenes and motion, built-in audio generation",
  },
  {
    model: "Veo 3.1 Fast",
    provider: "Google DeepMind",
    costPerSecond: 0.10,
    renderTimePerSecond: 5,
    maxDuration: 8,
    supportedDurations: [4, 6, 8],
    quality: "Medium",
    notes: "Faster rendering, good for previews and iterations",
  },
  {
    model: "Kling 2.0",
    provider: "Kuaishou",
    costPerSecond: 0.15,
    renderTimePerSecond: 10,
    maxDuration: 10,
    supportedDurations: [5, 10],
    quality: "High",
    notes: "Strong character consistency, good for dialogue scenes",
  },
  {
    model: "Runway Gen-4",
    provider: "Runway",
    costPerSecond: 0.20,
    renderTimePerSecond: 8,
    maxDuration: 10,
    supportedDurations: [4, 10],
    quality: "High",
    notes: "Good motion control, supports img2vid and style transfer",
  },
  {
    model: "Minimax Hailuo",
    provider: "MiniMax",
    costPerSecond: 0.08,
    renderTimePerSecond: 6,
    maxDuration: 6,
    supportedDurations: [3, 6],
    quality: "Medium",
    notes: "Budget option, good for storyboard previews",
  },
  {
    model: "Pika 2.0",
    provider: "Pika",
    costPerSecond: 0.12,
    renderTimePerSecond: 7,
    maxDuration: 8,
    supportedDurations: [3, 5, 8],
    quality: "Medium-High",
    notes: "Strong style control, good for artistic/stylized content",
  },
];

function estimateCosts(shots: { duration: number; shotType: string }[]) {
  const totalDuration = shots.reduce((sum, s) => sum + s.duration, 0);
  
  return VIDEO_MODELS.map(model => {
    // Estimate per-shot: may need multiple clips for long shots
    let totalCost = 0;
    let totalRenderTime = 0;
    let shotBreakdown: { shotIndex: number; clips: number; duration: number; cost: number }[] = [];
    
    for (let i = 0; i < shots.length; i++) {
      const s = shots[i];
      // Find closest supported duration
      const bestDur = model.supportedDurations.reduce((prev, curr) =>
        Math.abs(curr - s.duration) < Math.abs(prev - s.duration) ? curr : prev
      );
      const clips = Math.ceil(s.duration / model.maxDuration);
      const cost = clips * bestDur * model.costPerSecond;
      const renderTime = clips * bestDur * model.renderTimePerSecond;
      
      totalCost += cost;
      totalRenderTime += renderTime;
      shotBreakdown.push({ shotIndex: i, clips, duration: bestDur * clips, cost });
    }

    return {
      model: model.model,
      provider: model.provider,
      quality: model.quality,
      totalCost: Math.round(totalCost * 100) / 100,
      totalRenderTime: Math.round(totalRenderTime),
      totalDuration,
      shotCount: shots.length,
      notes: model.notes,
      maxDuration: model.maxDuration,
      supportedDurations: model.supportedDurations,
    };
  });
}
