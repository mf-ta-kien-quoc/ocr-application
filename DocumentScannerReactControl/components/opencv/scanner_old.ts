// TBD: Recheck functions, then comment on what each part does

import * as cv from "@techstark/opencv-js";

// Returns the 4 corners of the detected document
export function scanDocument(canvas: HTMLCanvasElement, resizeScale?: number): { x: number, y: number }[] {

    // Default value for resizeScale
    resizeScale ??= 1;

    // Edge detection
    const src = cv.imread(canvas);
    const small = new cv.Mat();
    const gray = new cv.Mat();
    const blur = new cv.Mat();
    const edges = new cv.Mat();
    const closed = new cv.Mat();

    const hierarchy = new cv.Mat();

    cv.resize(src, small, new cv.Size(0, 0), resizeScale, resizeScale, cv.INTER_AREA);
    cv.cvtColor(small, gray, cv.COLOR_BGR2GRAY);
    cv.GaussianBlur(gray, blur, new cv.Size(5, 5), 0);
    autoCanny(blur, edges, 0.6);

    const kernel = cv.getStructuringElement(cv.MORPH_RECT, new cv.Size(7, 7));
    // Closing small gaps in edges
    cv.morphologyEx(edges, closed, cv.MORPH_CLOSE, kernel);

    // // TBD Debug
    // cv.imshow("debug-edges", closed);

    // Finding the document
    const contours = new cv.MatVector();

    cv.findContours(closed, contours, hierarchy, cv.RETR_LIST, cv.CHAIN_APPROX_SIMPLE)

    let doc = null, maxArea = 0;
    for (let i = 0; i < contours.size(); i++) {
        const cnt = contours.get(i);
        const approx = new cv.Mat();
        // TBD: Check if 0.05 is better
        cv.approxPolyDP(cnt, approx, 0.07 * cv.arcLength(cnt, true), true);

        if (approx.rows === 4 && cv.contourArea(approx) > maxArea) {
            doc = approx;
            maxArea = cv.contourArea(approx);
        }
    }

    // Extract and order corners
    const pts = [];
    for (let i = 0; i < 4; ++i) {
        pts.push({ x: doc?.intPtr(i, 0)[0], y: doc?.intPtr(i, 0)[1] });
    }
    const o = orderPoints(pts, resizeScale);

    // Memory management. Every cv.Mat must be explicitly deleted
    src.delete();
    small.delete();
    gray.delete();
    blur.delete();
    edges.delete();
    kernel.delete();
    closed.delete();
    hierarchy.delete();
    contours.delete();

    // // TBD debug
    // console.log(JSON.stringify(o));

    return o;
}

function autoCanny(src: cv.Mat, dest: cv.Mat, sigma?: number): void {

    // Default value for sigma
    sigma ??= 0.33;

    // Compute the median of the single channel pixel intensities
    const median = medianPixelValue(src);

    // Apply automatic Canny edge detection using the computed median
    const lower = Math.max(0, (1.0 - sigma) * median);
    const upper = Math.min(255, (1.0 - sigma) * median);
    cv.Canny(src, dest, lower, upper);

}

function medianPixelValue(image: cv.Mat): number {
    const data = image.data;
    const histogram = new Uint32Array(256);

    for (let i = 0; i < data.length; ++i) {
        ++histogram[data[i]];
    }

    const mid = Math.floor(data.length / 2);
    let count = 0;
    for (let i = 0; i < 256; ++i) {

        count += histogram[i];

        if (count > mid) {
            return i;
        }

        // If the length of data array is even,
        //  the median value is the average of the 2 center values.
        // If the 2 center values are equal, their average is also equal to them.
        //   That case has already been covered above.
        if (data.length % 2 === 0 && count === mid) {
            for (let j = i + 1; j < 256; ++j) {
                if (histogram[j] > 0) {
                    return (i + j) / 2;
                }
            }
        }
    }

    return 0;
}

function orderPoints(p: { x: number, y: number }[], resizeScale: number): { x: number, y: number }[] {
    const s = p.map(pt => pt.x + pt.y);
    const d = p.map(pt => pt.y - pt.x);

    // Point coordination on the *resized* image
    const smallPoints = [
        p[s.indexOf(Math.min(...s))], // Top-left
        p[d.indexOf(Math.min(...d))], // Top-right
        p[s.indexOf(Math.max(...s))], // Bottom-right
        p[d.indexOf(Math.max(...d))]  // Bottom-left
    ];

    const points = smallPoints.map(point => {
        return {
            x: point.x / resizeScale,
            y: point.y / resizeScale,
        }
    });

    return points;
}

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