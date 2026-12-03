"use client";

import { useEffect, useState } from "react";
import { DEM_Z, ELEVATION_URL, decodeTerrarium, surfaceElevation, tileOf } from "@/lib/terrain";
import type { LonLat } from "@/lib/ops";

export type PointTerrain = { state: "loading" } | { state: "ready"; elevationM: number; slopeDeg: number } | { state: "error" };

/**
 * Elevation and slope at a point, read from the public Terrarium elevation tile (AWS Terrain Tiles, z15 ≈ 4 m/px here).
 * Slope uses the central difference over the neighbouring pixels.
 */
export function usePointTerrain(p: LonLat): PointTerrain {
  const [lon, lat] = p;
  const [out, setOut] = useState<{ key: string; v: PointTerrain }>({ key: "", v: { state: "loading" } });
  const key = `${lon},${lat}`;
  useEffect(() => {
    let live = true;
    const t = tileOf([lon, lat], DEM_Z);
    const tx = Math.floor(t.x), ty = Math.floor(t.y);
    const px = Math.min(254, Math.max(1, Math.floor((t.x - tx) * 256))), py = Math.min(254, Math.max(1, Math.floor((t.y - ty) * 256)));
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => {
      if (!live) return;
      try {
        const c = document.createElement("canvas");
        c.width = c.height = 256;
        const g = c.getContext("2d", { willReadFrequently: true })!;
        g.drawImage(img, 0, 0);
        const d = g.getImageData(px - 1, py - 1, 3, 3).data;
        const at = (x: number, y: number) => { const i = (y * 3 + x) * 4; return surfaceElevation(decodeTerrarium(d[i]!, d[i + 1]!, d[i + 2]!)); };
        const mpp = (156543.03392 * Math.cos((lat * Math.PI) / 180)) / 2 ** DEM_Z;
        const dzdx = (at(2, 1) - at(0, 1)) / (2 * mpp), dzdy = (at(1, 2) - at(1, 0)) / (2 * mpp);
        const slopeDeg = (Math.atan(Math.hypot(dzdx, dzdy)) * 180) / Math.PI;
        setOut({ key, v: { state: "ready", elevationM: Math.round(at(1, 1) * 10) / 10, slopeDeg: Math.round(slopeDeg * 10) / 10 } });
      } catch {
        setOut({ key, v: { state: "error" } });
      }
    };
    img.onerror = () => live && setOut({ key, v: { state: "error" } });
    img.src = ELEVATION_URL(DEM_Z, tx, ty);
    return () => { live = false; };
  }, [key, lon, lat]);
  return out.key === key ? out.v : { state: "loading" };
}
