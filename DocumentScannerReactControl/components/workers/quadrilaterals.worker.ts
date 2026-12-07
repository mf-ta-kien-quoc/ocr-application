import { findQuadrilaterals, findLargestQuadrilateral } from "../opencv/quadrilaterals";
import { IntersectionType, ArrayMatType } from "../opencv/utils";

self.onmessage = (event: MessageEvent) => {
    const intersections: IntersectionType[] = event.data.intersections;
    const minDist: number = event.data.minDist;
    const arrayDist: ArrayMatType = event.data.arrayDist;
    const quadrilaterals = findQuadrilaterals(intersections, minDist, arrayDist);
    const finalQuadrilateral = findLargestQuadrilateral(quadrilaterals);
    self.postMessage({ finalQuadrilateral: finalQuadrilateral });
};