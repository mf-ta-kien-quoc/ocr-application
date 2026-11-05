import { findQuadrilaterals, findLargestQuadrilateral } from "../opencv/quadrilaterals";
import { IntersectionType } from "../opencv/utils";

self.onmessage = (event: MessageEvent) => {
    const intersections: IntersectionType[] = event.data.intersections;
    const quadrilaterals = findQuadrilaterals(intersections);
    const largestQuadrilateral = findLargestQuadrilateral(quadrilaterals);
    self.postMessage({ largestQuadrilateral }); // { largestQuadrilateral } = { largestQuadrilateral: largestQuadrilateral }
};