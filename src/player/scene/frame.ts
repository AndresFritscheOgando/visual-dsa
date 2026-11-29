import { createContext, useContext } from "react";
import { Box3, Vector3 } from "three";

/**
 * Written by the active stage every frame, read by the camera rig, the
 * focus light and depth of field. Keeps world-space ownership in one place.
 */
export interface StageFrame {
  /** Bounds of the whole scene content. */
  bounds: Box3;
  /** Bounds of the elements the current step is about. */
  focus: Box3;
  /** Point the focus light and DOF track. */
  focusPoint: Vector3;
  /** Preferred camera elevation in radians (stages lying flat want a higher view). */
  elevation?: number;
  /** World height the elements stand on, when it isn't simply the bottom of `bounds`. */
  floorY?: number;
  /** Set by the stage when it has written at least once. */
  ready: boolean;
}

export function createFrame(): StageFrame {
  return {
    bounds: new Box3(new Vector3(-5, 0, -1), new Vector3(5, 4, 1)),
    focus: new Box3(new Vector3(-5, 0, -1), new Vector3(5, 4, 1)),
    focusPoint: new Vector3(),
    ready: false,
  };
}

export const FrameContext = createContext<StageFrame>(createFrame());
export const useStageFrame = () => useContext(FrameContext);

/** Helper to accumulate bounds without allocations. */
export class BoundsAcc {
  min = new Vector3();
  max = new Vector3();
  empty = true;
  reset(): void {
    this.empty = true;
  }
  add(x: number, y: number, z: number, pad = 0): void {
    if (this.empty) {
      this.min.set(x - pad, y - pad, z - pad);
      this.max.set(x + pad, y + pad, z + pad);
      this.empty = false;
      return;
    }
    this.min.x = Math.min(this.min.x, x - pad);
    this.min.y = Math.min(this.min.y, y - pad);
    this.min.z = Math.min(this.min.z, z - pad);
    this.max.x = Math.max(this.max.x, x + pad);
    this.max.y = Math.max(this.max.y, y + pad);
    this.max.z = Math.max(this.max.z, z + pad);
  }
  writeTo(box: Box3): void {
    if (!this.empty) box.set(this.min, this.max);
  }
}
