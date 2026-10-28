// TBD: Recheck functions, then comment on what each part does

import * as cv from "@techstark/opencv-js";

export function perspectiveTransform(
    srcCanvas: HTMLCanvasElement,
    destCanvas: HTMLCanvasElement,
    o: { x: number, y: number }[]
): void {
    // Calculate output dimensions
    const w = Math.max(dist(o[0], o[1]), dist(o[2], o[3]));
    const h = Math.max(dist(o[0], o[3]), dist(o[1], o[2]));

    // Apply transform
    const srcPoints = cv.matFromArray(4, 1, cv.CV_32FC2, o.flatMap(p => [p.x, p.y]));
    const destPoints = cv.matFromArray(4, 1, cv.CV_32FC2, [0, 0, w, 0, w, h, 0, h]);

    const M = cv.getPerspectiveTransform(srcPoints, destPoints);

    const src = cv.imread(srcCanvas);
    const dest = new cv.Mat();
    cv.warpPerspective(src, dest, M, new cv.Size(w, h));

    cv.imshow(destCanvas, dest);

    // Memory management. Every cv.Mat must be explicitly deleted
    srcPoints.delete();
    destPoints.delete();
    M.delete();
    src.delete();
    dest.delete();
}

export function rotate90Clockwise(canvas: HTMLCanvasElement): void {
    const src = cv.imread(canvas);
    const rotated = new cv.Mat();

    cv.rotate(src, rotated, cv.ROTATE_90_CLOCKWISE);

    cv.imshow(canvas, rotated);

    // Memory management. Every cv.Mat must be explicitly deleted
    src.delete();
    rotated.delete();
}

// Calculate distance between 2 points
function dist(start: { x: number, y: number }, end: { x: number, y: number }): number {
    return Math.sqrt((start.x - end.x) * (start.x - end.x) + (start.y - end.y) * (start.y - end.y));
}