// TBD: Recheck functions, then comment on what each part does

import { CoordType, IntersectionType, LineType } from "./utils";

export function findQuadrilaterals(intersections: IntersectionType[]): CoordType[][] {
    const graph = buildGraph(intersections);
    const loops: number[][] = [];
    for (const node in graph) {
        boundedDfs(graph, Number(node), loops)
    }
    return cyclesToCoords(loops, intersections);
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

function buildGraph(intersections: IntersectionType[]): Record<number, number[]> {
    const graph: Record<number, number[]> = {};
    for (const intersection of intersections) {
        graph[intersection.id] = [];
    }

    for (let i = 0; i < intersections.length; ++i) {
        for (let j = 0; j < intersections.length; ++j) {
            
            if (i === j) continue;

            const inter1 = intersections[i];
            const inter2 = intersections[j];

            if (commonLineExists(inter1.lines, inter2.lines)) {
                graph[inter1.id].push(inter2.id);
            }
        }
    }

    return graph;
}

function commonLineExists(lines1: LineType[], lines2: LineType[]): boolean {
    if (
        linesAreSimilar(lines1[0], lines2[0]) 
        || linesAreSimilar(lines1[0], lines2[1]) 
        || linesAreSimilar(lines1[1], lines2[0]) 
        || linesAreSimilar(lines1[1], lines2[1]) 
    ) {
        return true;
    }

    return false;
} 

function linesAreSimilar(line1: LineType, line2: LineType): boolean {
    return line1.rho === line2.rho && line1.theta === line2.theta;
}

function boundedDfs(
    neighbors: Record<number, number[]>, 
    current: number, 
    loops: number[][], 
    seen?: number[]
): void {
    
    // Default value
    seen ??= [];

    if (seen.includes(current)) {
        return;
    }

    seen.push(current);
    if (seen.length === 4) {
        addIfLoop(current, neighbors, seen, loops);
    } else {
        for (const neighbor of neighbors[current]) {
            boundedDfs(neighbors, neighbor, loops, seen);
        }
    }

    seen.pop();
}

function addIfLoop(
    current: number, 
    neighbors: Record<number, number[]>, 
    seen: number[], 
    cycles: number[][]
): void {

    if (neighbors[current].includes(seen[0])) {
        cycles.push([...seen]);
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