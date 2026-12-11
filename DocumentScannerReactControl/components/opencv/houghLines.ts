import * as cv from "@techstark/opencv-js";
import { LineType } from "../utils";

export function detectLines(
    image: cv.Mat, 
    houghThreshold?: number, 
    similarGroupThreshold?: number
): LineType[] {

    // Default values
    houghThreshold ??= 65;
    similarGroupThreshold ??= 30;

    const lines = new cv.Mat();

    cv.HoughLines(image, lines, 1, Math.PI / 90, houghThreshold);

    // Convert result to { rho, theta } list
    const linesList = houghLinesToList(lines);

    // Remove similar lines (based on rho only for now)
    const filteredLinesList = groupSimilar(linesList, similarGroupThreshold);

    // Memory management. Every cv.Mat must be manually deleted
    lines.delete();

    return filteredLinesList;
}

function houghLinesToList(lines: cv.Mat): LineType[] {
    const result = [];

    for (let i = 0; i < lines.rows; ++i) {
        const rho = lines.data32F[i * 2];
        const theta = lines.data32F[i * 2 + 1];

        result.push({
            rho: rho,
            theta: theta,
        });
    }

    return result;
}

function groupSimilar(linesList: LineType[], threadshold: number): LineType[] {
    
    // Sort by rho, increasingly. This mutate the original array
    linesList.sort((a, b) => a.rho - b.rho);

    const linesUnique: LineType[] = [];
    linesList.forEach((toAdd) => {
        if (!isDuplicated(toAdd, linesUnique, threadshold)) {
            linesUnique.push(toAdd);
        }
    });

    return linesUnique;
}

// TBD: This doesn't compare theta, only rho, could be wrong
//      May need to set theta threadshold to something like 2 degree?
function isDuplicated(line: LineType, linesList: LineType[], threadshold: number): boolean {

    if (linesList.length <= 0)
        return false;

    return Math.abs(Math.abs(line.rho) - Math.abs(linesList[linesList.length - 1].rho)) < threadshold;

}