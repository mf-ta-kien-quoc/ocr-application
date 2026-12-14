// TBD: Recheck functions, then comment on what each part does

import * as cv from "@techstark/opencv-js";
import { dist } from "../utils";

export function getTransformPerspectiveImageData(
    srcCanvas: HTMLCanvasElement,
    corners: { x: number, y: number }[]
): ImageData {
    // Calculate output dimensions
    const w = Math.max(dist(corners[0], corners[1]), dist(corners[2], corners[3]));
    const h = Math.max(dist(corners[0], corners[3]), dist(corners[1], corners[2]));

    // Apply transform
    const srcPoints = cv.matFromArray(4, 1, cv.CV_32FC2, corners.flatMap(c => [c.x, c.y]));
    const destPoints = cv.matFromArray(4, 1, cv.CV_32FC2, [0, 0, w, 0, w, h, 0, h]);

    const perspectiveTransform = cv.getPerspectiveTransform(srcPoints, destPoints);

    const src = cv.imread(srcCanvas);
    const dest = new cv.Mat();
    cv.warpPerspective(src, dest, perspectiveTransform, new cv.Size(w, h));

    const imageData = new ImageData(new Uint8ClampedArray(dest.data), dest.cols, dest.rows);

    // Memory management. Every cv.Mat must be explicitly deleted
    srcPoints.delete();
    destPoints.delete();
    perspectiveTransform.delete();
    src.delete();
    dest.delete();

    return imageData
}

export function showTransformPerspectiveImageData(
    imageData: ImageData,
    canvas: HTMLCanvasElement
): void {

    const ctx = canvas.getContext("2d")!;

    canvas.width = imageData.width;
    canvas.height = imageData.height;

    ctx.putImageData(imageData, 0, 0);

}

export function transformPerspective(
    srcCanvas: HTMLCanvasElement,
    destCanvas: HTMLCanvasElement,
    corners: { x: number, y: number }[]
) {
    const imageData = getTransformPerspectiveImageData(srcCanvas, corners);
    showTransformPerspectiveImageData(imageData, destCanvas);
}

export function getRotatedClockwiseImageBlobAsync(
    canvas: HTMLCanvasElement, 
    angle: number
): Promise<Blob | null> {

    const src = cv.imread(canvas);
    const rotated = new cv.Mat();

    let rotateCode = cv.ROTATE_90_CLOCKWISE;
    if (angle === 180) {
        rotateCode = cv.ROTATE_180;
    } else if (angle === 270) {
        rotateCode = cv.ROTATE_90_COUNTERCLOCKWISE;
    }

    cv.rotate(src, rotated, rotateCode);

    const rotatedCanvas = document.createElement("canvas");
    rotatedCanvas.width = canvas.width;
    rotatedCanvas.height = canvas.height;
    cv.imshow(rotatedCanvas, rotated);

    // Memory management. Every cv.Mat must be explicitly deleted
    src.delete();
    rotated.delete();

    return new Promise(resolve => {
        rotatedCanvas.toBlob(blob => resolve(blob));
    });
}