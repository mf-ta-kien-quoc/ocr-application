import { CoordType, IntersectionType, LineType } from "../utils";

export function findIntersections(
    linesList: LineType[], 
    width: number, 
    height: number,
    angleThreshold?: number
): IntersectionType[] {

    // Default value
    angleThreshold ??= 60;

    const intersections: IntersectionType[] = [];
    let vertexId = 0;

    for (let i = 0; i < linesList.length; ++i) {
        for (let j = 0; j < linesList.length; ++j) {
            
            if (i === j) continue;

            const line1 = linesList[i];
            const line2 = linesList[j];

            if (!angleIsValid(line1, line2, angleThreshold))
                continue;

            const coord = findIntersectionCoord(line1, line2);
            if (coordIsValid(coord, width, height) && !alreadyPresent(coord, intersections)) {
                intersections.push({
                    id: vertexId,
                    lines: [line1, line2],
                    coord: coord,
                });

                vertexId += 1;
            }
        }
    }

    return intersections;

}

function angleIsValid(line1: LineType, line2: LineType, angleThreshold: number): boolean {
    return linesAngle(line1, line2) > angleThreshold
}

function linesAngle(line1: LineType, line2: LineType): number {
    // Angle in degrees
    const angle = Math.abs(line1.theta - line2.theta) * 180 / Math.PI;
    // Normalize the angle between 0-90 deg
    return Math.min(angle, 180 - angle);
}

function findIntersectionCoord(line1: LineType, line2: LineType): CoordType {
    /*
        We need to solve the 2 equations for x and y:
            x * cos(theta1) + y * sin(theta1) = rho1
            x * cos(theta2) + y * sin(theta2) = rho2
        First, build the coefficent matrix:
            A = [
                [ cos(theta1), sin(theta1) ],
                [ cos(theta2), sin(theta2) ]
            ]
            B = [ rho1, rho2 ]
        => The original equations can be expressed as: AX = b, where X = [ x, y ]
    */
    
    const a = [
        [ Math.cos(line1.theta), Math.sin(line1.theta) ],
        [ Math.cos(line2.theta), Math.sin(line2.theta) ],
    ];
    const b = [ line1.rho, line2.rho ];

    // Solve aX = b using the determinant
    const det = a[0][0] * a[1][1] - a[0][1] * a[1][0];

    // Parallel or near parallel lines
    if (Math.abs(det) < 1e-10) {
        return { x: -1, y: -1 };
    }

    const x = (b[0] * a[1][1] - a[0][1] * b[1]) / det;
    const y = (a[0][0] * b[1] - b[0] * a[1][0]) / det;

    // Rounds the coordinate to the nearest interger, 
    //  which is useful for pixel coordinate in images
    return { x: Math.round(x), y: Math.round(y) };
}

function coordIsValid(coord: CoordType, width: number, height: number): boolean {
    return (0 < coord.x) && (coord.x < width) && (0 < coord.y) && (coord.y < height);
}

function alreadyPresent(coord: CoordType, intersections: IntersectionType[]): boolean {
    for (const intersection of intersections) {
        if (intersection.coord.x === coord.x && intersection.coord.y === coord.y) {
            return true;
        }
    }

    return false;
}