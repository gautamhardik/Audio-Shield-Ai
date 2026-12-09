import { type ComponentProps, lazy, Suspense } from "react";
import type SpectralTerrainType from "./SpectralTerrain";

// three.js is most of the bundle, so the 3D field loads in its own chunk and the page paints first.
const SpectralTerrain = lazy(() => import("./SpectralTerrain"));

export default function LazyTerrain(props: ComponentProps<typeof SpectralTerrainType>) {
  return (
    <Suspense fallback={<div className="terrain" role="img" aria-label={props.label} />}>
      <SpectralTerrain {...props} />
    </Suspense>
  );
}
