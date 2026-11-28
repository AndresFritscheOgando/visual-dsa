import { createContext, useContext } from "react";
import type { GridInput } from "../engine/module";

export interface GridEditState {
  editing: boolean;
  /** Commit an edited grid (called on pointer up). */
  commit(grid: GridInput): void;
}

export const GridEditContext = createContext<GridEditState>({ editing: false, commit: () => {} });
export const useGridEdit = () => useContext(GridEditContext);
