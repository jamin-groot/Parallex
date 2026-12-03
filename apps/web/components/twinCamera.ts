/* Camera presets and capability checks kept outside the lazy 3D bundle. */

export interface CameraState { azimuth: number; elevation: number; distance: number }
export const NAMED_VIEWS: Record<string, CameraState> = {
  isometric: { azimuth: -50, elevation: 30, distance: 13.4 },
  front: { azimuth: 90, elevation: 6, distance: 14 },
  top: { azimuth: -90, elevation: 88, distance: 15 },
  left: { azimuth: 180, elevation: 8, distance: 14 },
};

let webgl: boolean | undefined;
export function hasWebGL() {
  if (webgl !== undefined) return webgl;
  try {
    const c = document.createElement("canvas");
    webgl = !!(c.getContext("webgl2") || c.getContext("webgl"));
  } catch {
    webgl = false;
  }
  return webgl;
}

