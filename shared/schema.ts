import { pgTable, text, serial, integer, boolean, jsonb } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod";

// ─── Projects ───
export const projects = pgTable("projects", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  script: text("script").notNull().default(""),
  globalStyle: text("global_style").default(""),
  status: text("status").notNull().default("draft"), // draft | planning | ready
});

export const insertProjectSchema = createInsertSchema(projects).omit({ id: true });
export type InsertProject = z.infer<typeof insertProjectSchema>;
export type Project = typeof projects.$inferSelect;

// ─── Shots ───
export const shots = pgTable("shots", {
  id: serial("id").primaryKey(),
  projectId: integer("project_id").notNull(),
  order: integer("order").notNull().default(0),
  sceneHeading: text("scene_heading").default(""),
  action: text("action").notNull().default(""),
  dialogue: text("dialogue").default(""),
  shotType: text("shot_type").default("medium"), // wide | medium | close | extreme_close | aerial | tracking
  duration: integer("duration").notNull().default(8), // seconds
  prompt: text("prompt").notNull().default(""),
  promptVariants: jsonb("prompt_variants").$type<string[]>().default([]),
  style: text("style").default(""),
  cameraMovement: text("camera_movement").default("static"), // static | pan | tilt | dolly | crane | handheld | orbit
  transition: text("transition").default("cut"), // cut | dissolve | fade | wipe
  notes: text("notes").default(""),
  videoUrl: text("video_url").default(""),
  videoStatus: text("video_status").default("none"), // none | queued | generating | done | error
  videoModel: text("video_model").default(""),
  videoError: text("video_error").default(""),
});

export const insertShotSchema = createInsertSchema(shots).omit({ id: true });
export type InsertShot = z.infer<typeof insertShotSchema>;
export type Shot = typeof shots.$inferSelect;

// ─── Characters ───
export const characters = pgTable("characters", {
  id: serial("id").primaryKey(),
  projectId: integer("project_id").notNull(),
  name: text("name").notNull(),
  description: text("description").notNull().default(""),
  appearance: text("appearance").notNull().default(""), // visual description for prompts
  costumeNotes: text("costume_notes").default(""),
  shotIds: jsonb("shot_ids").$type<number[]>().default([]),
});

export const insertCharacterSchema = createInsertSchema(characters).omit({ id: true });
export type InsertCharacter = z.infer<typeof insertCharacterSchema>;
export type Character = typeof characters.$inferSelect;

// ─── Locations ───
export const locations = pgTable("locations", {
  id: serial("id").primaryKey(),
  projectId: integer("project_id").notNull(),
  name: text("name").notNull(),
  description: text("description").notNull().default(""),
  timeOfDay: text("time_of_day").default("day"),
  weather: text("weather").default("clear"),
  shotIds: jsonb("shot_ids").$type<number[]>().default([]),
});

export const insertLocationSchema = createInsertSchema(locations).omit({ id: true });
export type InsertLocation = z.infer<typeof insertLocationSchema>;
export type Location = typeof locations.$inferSelect;

// ─── Props ───
export const props = pgTable("props", {
  id: serial("id").primaryKey(),
  projectId: integer("project_id").notNull(),
  name: text("name").notNull(),
  description: text("description").notNull().default(""),
  significance: text("significance").default("background"), // hero | featured | background
  shotIds: jsonb("shot_ids").$type<number[]>().default([]),
});

export const insertPropSchema = createInsertSchema(props).omit({ id: true });
export type InsertProp = z.infer<typeof insertPropSchema>;
export type Prop = typeof props.$inferSelect;

// ─── Safety Flags ───
export const safetyFlags = pgTable("safety_flags", {
  id: serial("id").primaryKey(),
  shotId: integer("shot_id").notNull(),
  projectId: integer("project_id").notNull(),
  category: text("category").notNull(), // likeness | copyright | violence | nsfw | trademark | deepfake | policy
  severity: text("severity").notNull().default("warning"), // info | warning | block
  description: text("description").notNull(),
  suggestedRewrite: text("suggested_rewrite").default(""),
  resolved: boolean("resolved").notNull().default(false),
});

export const insertSafetyFlagSchema = createInsertSchema(safetyFlags).omit({ id: true });
export type InsertSafetyFlag = z.infer<typeof insertSafetyFlagSchema>;
export type SafetyFlag = typeof safetyFlags.$inferSelect;
