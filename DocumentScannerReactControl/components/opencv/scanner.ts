import * as cv from "@techstark/opencv-js";
import { detectLines } from "./houghLines";
import { findIntersections } from "./intersections";
import { CoordType, IntersectionType, LineType, ArrayMatType } from "../utils";
import { quadrilateralsWorkerSource } from "../../generated/quadrilaterals.worker";

let quadrilateralsWorker: Worker | null = null;
let quadrilateralsWorkerBlobUrl: string | null = null;

// Returns the 4 corners of the detected document
export async function scanDocumentAsync(
    canvas: HTMLCanvasElement,
    minDist: number,
): Promise<CoordType[]> {

    const src = cv.imread(canvas);
    const gray = new cv.Mat();
    const closed = new cv.Mat();
    const blur = new cv.Mat();
    const edges = new cv.Mat();

    // Convert image to grayscale
    cv.cvtColor(src, gray, cv.COLOR_BGR2GRAY);

    // This effectively removes text inside document
    const kernel = cv.getStructuringElement(cv.MORPH_RECT, new cv.Size(7, 7));
    cv.morphologyEx(gray, closed, cv.MORPH_CLOSE, kernel);
    kernel.delete(); // Memory management

    // Blurring to remove noise
    cv.GaussianBlur(closed, blur, new cv.Size(5, 5), 0);

    // Edge detection using Canny Edge
    autoCanny(blur, edges);

    // Hough Lines list
    const linesList = detectLines(edges);

    // Get intersections from hough lines
    const intersections = findIntersections(linesList, canvas.width, canvas.height);

    // Get the largest quadrilateral formed by intersections
    const finalQuadrilateral = await findFinalQuadrilateeralAsync(intersections, minDist, edges);
    const orderedPoints = orderPoints(finalQuadrilateral);

    // // TBD Debug
    // const result = new cv.Mat();
    // edges.copyTo(result);
    // debugHoughLines(result, linesList);
    // // debugGroupSimilarLines(result, 30, 2);
    // debugIntersections(result, intersections);
    // cv.imshow("debug-edges", result);
    // result.delete();

    // Memory management. Every cv.Mat must be explicitly deleted
    src.delete();
    gray.delete();
    closed.delete();
    blur.delete();
    edges.delete();

    return orderedPoints;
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

function findFinalQuadrilateeralAsync(
    intersections: IntersectionType[],
    minDist: number,
    edges: cv.Mat,
    timeoutTime = 5000
): Promise<CoordType[]> {

    const defaultQuadrilateral: CoordType[] = [
        { x: -1, y: -1 },
        { x: -1, y: -1 },
        { x: -1, y: -1 },
        { x: -1, y: -1 }
    ];

    // If null, assign a new worker
    if (!quadrilateralsWorker) {
        const blob = new Blob([quadrilateralsWorkerSource], { type: "text/javascript" });
        quadrilateralsWorkerBlobUrl = URL.createObjectURL(blob);
        quadrilateralsWorker = new Worker(quadrilateralsWorkerBlobUrl);
    }

    // If timeout is reached, return default quadrilateral and terminate the worker
    return new Promise<CoordType[]>((resolve) => {
        quadrilateralsWorker!.onmessage = (event: MessageEvent) => {
            const finalQuadrilateral: CoordType[] = event.data.finalQuadrilateral;
            clearTimeout(timeout);
            resolve(finalQuadrilateral);
        };

        const timeout = setTimeout(() => {

            quadrilateralsWorker?.terminate();
            quadrilateralsWorker = null;

            if (quadrilateralsWorkerBlobUrl) {
                URL.revokeObjectURL(quadrilateralsWorkerBlobUrl);
                quadrilateralsWorkerBlobUrl = null;
            }

            resolve(defaultQuadrilateral);

        }, timeoutTime);

        const arrayDist = getArrayDistMap(edges);

        quadrilateralsWorker?.postMessage({
            intersections: intersections,
            minDist: minDist,
            arrayDist: arrayDist,
        });
    });
}

// Get Distance map from Edge map, then extract data to 2D Array
function getArrayDistMap(edges: cv.Mat): ArrayMatType {

    const inverted = new cv.Mat();
    const distance = new cv.Mat();

    cv.bitwise_not(edges, inverted);
    cv.distanceTransform(inverted, distance, cv.DIST_L2, cv.DIST_MASK_3);

    const arrayDist: ArrayMatType = {
        cols: distance.cols,
        rows: distance.rows,
        data: [],
    };

    for (let y = 0; y < distance.rows; ++y) {
        const start = y * distance.cols;
        const end = start + distance.cols;
        arrayDist.data.push(Array.from(distance.data32F.slice(start, end)));
    }

    // Memory management. Every cv.Mat must be explicitly deleted
    inverted.delete();
    distance.delete();

    return arrayDist;
}

function debugHoughLines(image: cv.Mat, linesList: LineType[]): void {
    for (let i = 0; i < linesList.length; ++i) {
        const rho = linesList[i].rho;
        const theta = linesList[i].theta;

        const a = Math.cos(theta);
        const b = Math.sin(theta);

        const x0 = a * rho;
        const y0 = b * rho;

        const pt1 = new cv.Point(Math.round(x0 + 10000 * (-b)), Math.round(y0 + 10000 * a));
        const pt2 = new cv.Point(Math.round(x0 - 10000 * (-b)), Math.round(y0 - 10000 * a));

        cv.line(image, pt1, pt2, new cv.Scalar(255, 0, 0, 255), 2);
    }
}

function debugGroupSimilarLines(image: cv.Mat, rhoVariance: number, angleVariance: number): void {
    for (let i = 0; i < 50; ++i) {
        const rho = 500 + Math.random() * rhoVariance; // Random from a -> a+b
        const theta = Math.PI / 2 + Math.random() * Math.PI / 180 * angleVariance; // variance of X deg

        const a = Math.cos(theta);
        const b = Math.sin(theta);

        const x0 = a * rho;
        const y0 = b * rho;

        const pt1 = new cv.Point(Math.round(x0 + 10000 * (-b)), Math.round(y0 + 10000 * a));
        const pt2 = new cv.Point(Math.round(x0 - 10000 * (-b)), Math.round(y0 - 10000 * a));

        cv.line(image, pt1, pt2, new cv.Scalar(255, 0, 0, 255), 2);
    }
}

function debugIntersections(image: cv.Mat, intersections: IntersectionType[]): void {
    for (const inter of intersections) {
        cv.circle(
            image,
            new cv.Point(inter.coord.x, inter.coord.y),
            5,
            new cv.Scalar(0, 255, 0, 255),
            2
        )
    }
}

// Reorder points to correct order: top-left -> top-right -> bottom-right -> bottom-left
function orderPoints(points: { x: number, y: number }[]): { x: number, y: number }[] {

    const sum = points.map(p => p.x + p.y);
    // Consider the point with the smallest sum of x and y as the top-left point
    const topLeftIndex = sum.indexOf(Math.min(...sum));

    const newPoints: { x: number, y: number }[] = [];
    for (let i = 0; i < 4; ++i) {
        newPoints.push(points[(topLeftIndex + i) % 4]);
    }

    return newPoints;

}