// TBD: Recheck functions, then comment on what each part does

import { CoordType, IntersectionType, LineType, ArrayMatType } from "./utils";
import { dist } from "./utils";

type QuadrilateralGraphType = {
    nodeId: number,
    edge: LineType | null,
};

export function findQuadrilaterals(
    intersections: IntersectionType[], 
    minDist: number, 
    arrayDist: ArrayMatType
): CoordType[][] {
    const graph = buildGraph(intersections, minDist);
    const loops: number[][] = [];
    for (const node in graph) {
        boundedDfs(graph, { nodeId: Number(node), edge: null }, loops)
    }

    const coordLoops = cyclesToCoords(loops, intersections);
    const validCoordLoops = getValidCoordLoops(coordLoops);

    // TBD: need to test more param
    const edgeSupportThreshold = 0.5;
    const sufficentEdgeSupportLoops = getSufficentEdgeSupportLoops(validCoordLoops, arrayDist, edgeSupportThreshold);

    return sufficentEdgeSupportLoops;
}

export function findLargestQuadrilateral(loopsInCoord: CoordType[][]): CoordType[] {
    let maxArea = 0;
    let largest = [
        { x: -1, y: -1 },
        { x: -1, y: -1 },
        { x: -1, y: -1 },
        { x: -1, y: -1 },
    ];

    for (const coords of loopsInCoord) {;
        const area = quadrilateralArea(coords)
        if (area > maxArea) {
            maxArea = area;
            largest = coords;
        }
    }

    return largest;
}

function buildGraph(
    intersections: IntersectionType[], 
    minDist: number
): Record<number, QuadrilateralGraphType[]> {
    
    const graph: Record<number, { nodeId: number, edge: LineType }[]> = {};
    for (const intersection of intersections) {
        graph[intersection.id] = [];
    }

    for (let i = 0; i < intersections.length; ++i) {
        for (let j = 0; j < intersections.length; ++j) {
            
            if (i === j) continue;

            const inter1 = intersections[i];
            const inter2 = intersections[j];

            const commonLine = getCommonLine(inter1.lines, inter2.lines)
            if (commonLine) {
                if (dist(inter1.coord, inter2.coord) >= minDist) {
                    graph[inter1.id].push({ nodeId: inter2.id, edge: commonLine });
                }
            }
        }
    }

    return graph;

}

function getCommonLine(lines1: LineType[], lines2: LineType[]): LineType | null {
    for (let i = 0; i < 2; ++i) 
        for (let j = 0; j < 2; ++j)
            if (linesAreSimilar(lines1[i], lines2[j]))
                return lines1[i];

    return null;
} 

function linesAreSimilar(line1: LineType, line2: LineType): boolean {
    return line1.rho === line2.rho && line1.theta === line2.theta;
}

function boundedDfs(
    neighbors: Record<number, QuadrilateralGraphType[]>, 
    current: QuadrilateralGraphType, 
    loops: number[][], 
    seen?: QuadrilateralGraphType[]
): void {
    
    // Default value
    seen ??= [];

    // If already traversed through the current node OR edge, abort DFS and return
    for (const item of seen) {
        if (
            item.nodeId === current.nodeId 
            || (
                current.edge 
                && item.edge
                && linesAreSimilar(current.edge, item.edge)
            )
        ) {
            return;
        }
    }

    seen.push(current);
    if (seen.length === 4) {
        addIfLoop(current, neighbors, seen, loops);
    } else {
        for (const neighbor of neighbors[current.nodeId]) {
            boundedDfs(neighbors, neighbor, loops, seen);
        }
    }

    seen.pop();
}

function addIfLoop(
    current: QuadrilateralGraphType, 
    neighbors: Record<number, QuadrilateralGraphType[]>, 
    seen: QuadrilateralGraphType[], 
    cycles: number[][]
): void {

    for (const nItem of neighbors[current.nodeId]) {
        // If the last node of the quadrilateral can reach the first node
        if (nItem.nodeId === seen[0].nodeId) {
            
            for (const sItem of seen) {
                // Not a quadrilateral if an edge is duplicated
                if (sItem.edge && nItem.edge && linesAreSimilar(sItem.edge, nItem.edge))
                    return;
            }

            const cycle = []
            for (const sItem of seen) {
                cycle.push(sItem.nodeId);
            }
            cycles.push(cycle);

        }
    }
}

function cyclesToCoords(cycles: number[][], intersections: IntersectionType[]): CoordType[][] {
    
    const result = [];

    for (const quadrilateral of cycles) {
        const coords = [];
        for (const node of quadrilateral) {
            coords.push(nodeToCoord(node, intersections));
        }

        result.push(coords);
    }

    return result;
}

// The quadrilateral is valid when it does not self-intersect,
//  and the corner array follow this order: top-left -> top-right -> bottom-right -> bottom-left
function getValidCoordLoops(coordLoops: CoordType[][]): CoordType[][] {
    
    const validLoops: CoordType[][] = [];

    for (const loop of coordLoops) {
        /*
            Assume that the corners are A, B, C, D in that order
            The quadrilateral is valid when:
                B.x > A.x
                B.y < C.y
                D.x < C.x
                D.y > A.y
        */
        // TBD: Is that true?
        if (
            loop[1].x > loop[0].x
            && loop[1].y < loop[2].y
            && loop[3].x < loop[2].x
            && loop[3].y > loop[0].y
        ) {
            validLoops.push([...loop]);
        }
    }

    return validLoops;
}

function getSufficentEdgeSupportLoops(
    coordLoops: CoordType[][], 
    arrayDistMap: ArrayMatType, 
    threshold: number
): CoordType[][] {
    
    const sufficientEdgeSupportLoops: CoordType[][] = [];
    for (const coordLoop of coordLoops) {
        const edgeSupportPoint = calculateEdgeSupport(arrayDistMap, coordLoop);
        console.log(edgeSupportPoint);
        if (edgeSupportPoint >= threshold) {
            sufficientEdgeSupportLoops.push(coordLoop);
        }
    }

    return sufficientEdgeSupportLoops;
}

// Calculate the percentage of sampled points along the quadrilateral edges
//  that have a corresponding edge pixel in the edge map within a certain tolerance distance
function calculateEdgeSupport(
    arrayDist: ArrayMatType, 
    quadrilateral: CoordType[], 
    tolerance?: number
): number {

    // Default value
    // TBD: need to test more param
    tolerance ??= 2;

    let total = 0;
    let count = 0;
    for (let i = 0; i < 4; ++i) {
        const samplePoints = sampleLine(quadrilateral[i], quadrilateral[(i + 1) % 4]);
        
        for (const point of samplePoints) {
            ++count;

            const x = point.x;
            const y = point.y;

            // Score calculated based on the Gaussian function, 
            //  where the score is 1 when the distance is 0, 
            //  and approaches 0 as the distance increases
            total += Math.exp(-1 * Math.pow(arrayDist.data[y][x] / (2 * tolerance), 2));
        }
        
    }

    return total / count;

}

// Generate a set of points along the line segment to be sampled
function sampleLine(p1: CoordType, p2: CoordType, spacing?: number): CoordType[] {

    // Default value
    spacing ??= 2;

    const length = dist(p1, p2);
    const steps = Math.max(1, Math.ceil(length / spacing)); // Number of steps to take along the line with the current spacing

    const samplePoints: CoordType[] = [];

    for (let i = 0; i <= steps; ++i) {
        const t = i / steps; // How far along the line segment we are (for example, t=0.5 means halfway)

        samplePoints.push({
            x: Math.round(p1.x + t * (p2.x - p1.x)),
            y: Math.round(p1.y + t * (p2.y - p1.y)),
        });
    }

    return samplePoints;

} 

function nodeToCoord(node: number, intersections: IntersectionType[]): CoordType {
    for (const corner of intersections) {
        if (corner.id === node) {
            return corner.coord;
        }
    }

    return { x: 0, y: 0 };
}

// Calculated using the Shoelace Formula
function quadrilateralArea(coords: CoordType[]): number {
    let area = 0;
    const n = coords.length;

    for (let i = 0; i < n; ++i) {
        const j = (i + 1) % n;

        area += coords[i].x * coords[j].y;
        area -= coords[j].x * coords[i].y;
    }

    return Math.abs(area) / 2;
}