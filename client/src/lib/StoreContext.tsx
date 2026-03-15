import { createContext, useContext, useState, useCallback, type ReactNode } from "react";
import * as store from "./store";
import type {
  Project,
  Shot,
  Character,
  Location,
  Prop,
  SafetyFlag,
} from "./store";

// Re-export types for convenience
export type { Project, Shot, Character, Location, Prop, SafetyFlag };

interface StoreState {
  version: number;
}

interface StoreContextType {
  version: number;
  refresh: () => void;
  // Project
  getProjects: typeof store.getProjects;
  getProject: typeof store.getProject;
  createProject: (name: string) => Project;
  updateProject: typeof store.updateProject;
  deleteProject: (id: number) => void;
  // Script
  parseScriptPipeline: typeof store.parseScriptPipeline;
  // Shots
  getShots: typeof store.getShots;
  updateShot: typeof store.updateShot;
  deleteShot: (id: number) => void;
  rescanShot: typeof store.rescanShot;
  // Continuity
  getCharacters: typeof store.getCharacters;
  updateCharacter: typeof store.updateCharacter;
  deleteCharacter: (id: number) => void;
  getLocations: typeof store.getLocations;
  updateLocation: typeof store.updateLocation;
  deleteLocation: (id: number) => void;
  getProps: typeof store.getProps;
  deleteProp: (id: number) => void;
  // Safety
  getSafetyFlags: typeof store.getSafetyFlags;
  updateSafetyFlag: typeof store.updateSafetyFlag;
  // Costs
  estimateCosts: typeof store.estimateCosts;
}

const StoreContext = createContext<StoreContextType | null>(null);

export function StoreProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<StoreState>({ version: 0 });

  const refresh = useCallback(() => {
    setState((prev) => ({ version: prev.version + 1 }));
  }, []);

  // Wrap mutating operations to auto-refresh
  const createProject = useCallback(
    (name: string) => {
      const p = store.createProject(name);
      refresh();
      return p;
    },
    [refresh]
  );

  const deleteProject = useCallback(
    (id: number) => {
      store.deleteProject(id);
      refresh();
    },
    [refresh]
  );

  const updateProjectWrapped = useCallback(
    (id: number, data: Partial<Project>) => {
      const result = store.updateProject(id, data);
      refresh();
      return result;
    },
    [refresh]
  );

  const parseScriptPipelineWrapped = useCallback(
    (projectId: number, script: string, globalStyle: string) => {
      const result = store.parseScriptPipeline(projectId, script, globalStyle);
      refresh();
      return result;
    },
    [refresh]
  );

  const updateShotWrapped = useCallback(
    (id: number, data: Partial<Shot>) => {
      const result = store.updateShot(id, data);
      refresh();
      return result;
    },
    [refresh]
  );

  const deleteShotWrapped = useCallback(
    (id: number) => {
      store.deleteShot(id);
      refresh();
    },
    [refresh]
  );

  const rescanShotWrapped = useCallback(
    (shotId: number) => {
      const result = store.rescanShot(shotId);
      refresh();
      return result;
    },
    [refresh]
  );

  const updateCharacterWrapped = useCallback(
    (id: number, data: Partial<Character>) => {
      const result = store.updateCharacter(id, data);
      refresh();
      return result;
    },
    [refresh]
  );

  const deleteCharacterWrapped = useCallback(
    (id: number) => {
      store.deleteCharacter(id);
      refresh();
    },
    [refresh]
  );

  const updateLocationWrapped = useCallback(
    (id: number, data: Partial<Location>) => {
      const result = store.updateLocation(id, data);
      refresh();
      return result;
    },
    [refresh]
  );

  const deleteLocationWrapped = useCallback(
    (id: number) => {
      store.deleteLocation(id);
      refresh();
    },
    [refresh]
  );

  const deletePropWrapped = useCallback(
    (id: number) => {
      store.deleteProp(id);
      refresh();
    },
    [refresh]
  );

  const updateSafetyFlagWrapped = useCallback(
    (id: number, data: Partial<SafetyFlag>) => {
      const result = store.updateSafetyFlag(id, data);
      refresh();
      return result;
    },
    [refresh]
  );

  const value: StoreContextType = {
    version: state.version,
    refresh,
    // Read-only (no refresh needed)
    getProjects: store.getProjects,
    getProject: store.getProject,
    getShots: store.getShots,
    getCharacters: store.getCharacters,
    getLocations: store.getLocations,
    getProps: store.getProps,
    getSafetyFlags: store.getSafetyFlags,
    estimateCosts: store.estimateCosts,
    // Mutating (auto-refresh)
    createProject,
    updateProject: updateProjectWrapped,
    deleteProject,
    parseScriptPipeline: parseScriptPipelineWrapped,
    updateShot: updateShotWrapped,
    deleteShot: deleteShotWrapped,
    rescanShot: rescanShotWrapped,
    updateCharacter: updateCharacterWrapped,
    deleteCharacter: deleteCharacterWrapped,
    updateLocation: updateLocationWrapped,
    deleteLocation: deleteLocationWrapped,
    deleteProp: deletePropWrapped,
    updateSafetyFlag: updateSafetyFlagWrapped,
  };

  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>;
}

export function useStore(): StoreContextType {
  const ctx = useContext(StoreContext);
  if (!ctx) throw new Error("useStore must be used within StoreProvider");
  return ctx;
}
