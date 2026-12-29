import * as pdfjs from "pdfjs-dist/legacy/build/pdf.mjs";
import { pdfjsWorkerSource } from "../../generated/pdfjs.worker";
import { ImageSrcType, OcrResultType } from "../utils";

export type PdfPageImageType = {
    image: ImageSrcType,
    // Document Intelligence gives positions in inches for PDF, but in pixels for photos,
    //  so this is needed to draw them on the image
    pixelsPerInch: number,
}

const PDF_POINTS_PER_INCH = 72;
const TARGET_PIXELS_PER_INCH = 200; // An A4 becomes about 1650 x 2340 pixels
const MAX_PIXELS_PER_PAGE = 4096 * 4096; // Larger canvases can stay blank on iPhone

// Draw every page of a PDF as an image, in page order
export async function getPdfPageImagesAsync(pdfData: ArrayBuffer): Promise<PdfPageImageType[]> {

    // Create the worker from a blob, same as the quadrilaterals worker
    const blobUrl = URL.createObjectURL(new Blob([pdfjsWorkerSource], { type: "text/javascript" }));
    const worker = new Worker(blobUrl);
    pdfjs.GlobalWorkerOptions.workerPort = worker;

    // PDF.js waits forever if the worker cannot start, so report it instead
    const workerError = new Promise<never>((resolve, reject) => {
        worker.onerror = () => reject(new Error("PDF.js worker stopped working"));
    })
    // <never> is a TypeScript type indicating that 
    //  the Promise will never successfully resolve with a value.

    const loadingTask = pdfjs.getDocument({
        data: new Uint8Array(pdfData.slice(0)), // A copy, because PDF.js takes over the data
        isEvalSupported: false,
    });

    try {
        return await Promise.race([drawPagesAsync(loadingTask), workerError]);
    } finally {
        void loadingTask.destroy();
        worker.terminate();
        URL.revokeObjectURL(blobUrl);
    }

}

async function drawPagesAsync(loadingTask: pdfjs.PDFDocumentLoadingTask): Promise<PdfPageImageType[]> {

    const pdf = await loadingTask.promise;

    const pageImages: PdfPageImageType[] = [];
    for (let pageNumber = 1; pageNumber <= pdf.numPages; ++pageNumber) {
        pageImages.push(await drawPageAsync(await pdf.getPage(pageNumber)));
    }

    return pageImages;

}

async function drawPageAsync(page: pdfjs.PDFPageProxy): Promise<PdfPageImageType> {

    const originalSize = page.getViewport({ scale: 1 });
    const scale = Math.min(
        TARGET_PIXELS_PER_INCH / PDF_POINTS_PER_INCH,
        Math.sqrt(MAX_PIXELS_PER_PAGE / (originalSize.width * originalSize.height)),
    );
    const viewPort = page.getViewport({ scale: scale });

    const canvas = document.createElement("canvas");
    canvas.width = Math.floor(viewPort.width);
    canvas.height = Math.floor(viewPort.height);

    await page.render({ canvasContext: canvas.getContext("2d")!, viewport: viewPort }).promise;

    const bitmap = await createImageBitmap(canvas);

    // Free the canvas memory right away (iPhone keeps it for a while otherwise)
    canvas.width = 0;
    canvas.height = 0;

    return { image: bitmap, pixelsPerInch: scale * PDF_POINTS_PER_INCH };

}

// Change the positions of OCR texts from inches to pixels of the page images
export function convertInchesToPixels(
    ocrResultsList: OcrResultType[][],
    pageImages: PdfPageImageType[],
): OcrResultType[][] {
    return ocrResultsList.map(ocrResults => ocrResults.map(result => ({
        ...result,
        polygons: result.polygons.map((polygon, index) => {
            const pixelsPerInch = pageImages[result.pageNumbers[index] - 1]?.pixelsPerInch ?? 0;
            return polygon.map(coord => ({
                x: Math.round(coord.x * pixelsPerInch),
                y: Math.round(coord.y * pixelsPerInch),
            }));
        }),
    })));
}