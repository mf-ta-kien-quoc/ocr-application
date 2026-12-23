import * as React from "react";
import { FunctionComponent, useState, useEffect, useRef } from "react";
import * as utils from "./opencv/finalResultUtils";
import { CoordType, DocumentType, ImageSrcType, OcrResultType } from "./utils";
import { readGeneralDocumentAsync, readBusinessCardAsync } from "./ocr/documentIntelligence";
import { getRotatedClockwiseImageBlobAsync } from "./opencv/finalResultUtils";

export type FinalResultProp = {
    imageSrc: ImageSrcType,
    corners: { x: number, y: number }[],
    cutImageSrc?: ImageSrcType,
    onReturn: () => void,
    onFinishOcr: (
        ocrResultsList: OcrResultType[][],
        cutImageSrc?: ImageSrcType,
    ) => void,
}

export const FinalResult: FunctionComponent<FinalResultProp> = (props) => {

    const [isLoading, setIsLoading] = useState<boolean>(true);
    const [isChoosingDocumentType, setIsChoosingDocumentType] = useState<boolean>(false);
    const [documentType, setDocumentType] = useState<DocumentType>("businessCard");
    const [errorMessage, setErrorMessage] = useState<string>("");

    const canvasRef = useRef<HTMLCanvasElement>(null);

    const rotateAngleRef = useRef<number>(0);

    const imageSizeLimit = 4 * 1024 * 1024; // Upload limit to Document Intelligence; 4 MB for Free tier

    useEffect(() => {

        if (!canvasRef.current)
            return;

        const finalImageCanvas = canvasRef.current;

        if (props.cutImageSrc) {

            const ctx = finalImageCanvas.getContext("2d")!;
            const bitmap = props.cutImageSrc;

            finalImageCanvas.width = bitmap.width;
            finalImageCanvas.height = bitmap.height;

            ctx.drawImage(bitmap, 0, 0);

        } else {
            const bitmap = props.imageSrc;
            const canvas = document.createElement("canvas");
            const ctx = canvas.getContext("2d")!;

            canvas.width = bitmap.width;
            canvas.height = bitmap.height;

            ctx.drawImage(bitmap, 0, 0);

            utils.transformPerspective(canvas, finalImageCanvas, props.corners);
        }

        setIsLoading(false);

    }, []);

    const ErrorNotice: FunctionComponent = () => {
        if (!errorMessage) return null
        return (
            <div className="error-notice-overlay">
                <div className="error-notice-text-area">
                    {errorMessage}
                </div>
                <div className="error-notice-button-container">
                    <button
                        className="error-notice-button"
                        onClick={e => setErrorMessage("")}
                    >
                        Back
                    </button>
                </div>

            </div>
        )
    }

    const ChoosingDocumentTypeNotice: FunctionComponent = () => {
        if (!isChoosingDocumentType) return null
        return (
            <div className="choose-doc-type-notice-overlay">
                <div className="choose-doc-type-notice-text-area">
                    <div>Choose the type of document:</div>
                    <select
                        value={documentType}
                        onChange={e => setDocumentType(e.target.value as DocumentType)}
                        className="choose-doc-type-notice-select"
                    >
                        <option value="businessCard">Business Card</option>
                        <option value="receipt">Receipt</option>
                    </select>
                </div>
                <div className="choose-doc-type-notice-button-container">
                    <button
                        className="choose-doc-type-notice-button"
                        onClick={e => setIsChoosingDocumentType(false)}
                    >
                        Back
                    </button>
                    <button
                        className="choose-doc-type-notice-button"
                        onClick={e => void readDocumentCanvasAsync()}
                    >
                        Continue
                    </button>
                </div>
            </div>
        )
    }

    // TBD: This component is similar to Camera's Loading
    //      => Could be combined into one?
    const Loading: FunctionComponent = () => {
        return (
            <div className="final-result-loading">
                Loading...
            </div>
        )
    }

    const ReturnButton: FunctionComponent = () => {
        return (
            <button
                onClick={e => props.onReturn()}
                className="final-result-button"
                disabled={isLoading}
            >
                Return
            </button>
        )
    }

    const rotateCanvas = () => {
        if (!canvasRef.current)
            return;

        rotateAngleRef.current = (rotateAngleRef.current + 90) % 360;
        const rotateAngle = rotateAngleRef.current

        const isSideway = rotateAngle === 90 || rotateAngle === 270;

        const canvas = canvasRef.current;
        let scale = 1;
        if (isSideway) {
            // Get dimension of the <canvas> element, NOT of the image inside the canvas
            const boundRect = canvas.getBoundingClientRect();
            const rectWidth = boundRect.width;
            const rectHeight = boundRect.height;

            // Get how scale down/up the image is to fit inside the canvas
            const originalScale = Math.min(canvas.width / rectWidth, canvas.height / rectHeight);
            // Get how scale down/up the image should be to fit inside the canvas 
            //  after rotating sideway
            const newScale = Math.min(canvas.width / rectHeight, canvas.height / rectWidth);

            scale = newScale / originalScale;
        }

        canvas.style.transform = `rotate(${rotateAngle}deg) scale(${scale})`;
    }

    const RotateButton: FunctionComponent = () => {
        return (
            <button
                onClick={rotateCanvas}
                className="final-result-button"
                disabled={isLoading}
            >
                Rotate
            </button>
        )
    }

    const readDocumentCanvasAsync = async () => {
        setIsChoosingDocumentType(false);
        setIsLoading(true);

        if (!canvasRef.current)
            return;

        const canvas = canvasRef.current;
        let imageBlob: Blob | null = null;
        if (rotateAngleRef.current !== 0) {
            imageBlob = await getRotatedClockwiseImageBlobAsync(canvas, rotateAngleRef.current);
        } else {
            imageBlob = await new Promise(resolve => {
                canvas.toBlob(blob => resolve(blob));
            });
        }

        if (imageBlob) {
            let validBlob = imageBlob;
            const bitmap = await createImageBitmap(imageBlob);
            let scale = 1;

            if (imageBlob.size > imageSizeLimit) {
                scale = imageSizeLimit / imageBlob.size;
                validBlob = await compressImageFromBitmapAsync(bitmap, scale);
            }

            let ocrResultsOrError;
            switch (documentType) {
                case "businessCard":
                    ocrResultsOrError = await readBusinessCardAsync(validBlob);
                    break;
                default:
                    ocrResultsOrError = await readGeneralDocumentAsync(validBlob);
            }
            // const ocrResultsOrError: { errorMsg?: string, ocrResults: OcrResultType[] } = {
            //     ocrResults: [
            //         {
            //             polygons: [[
            //                 { x: 50, y: 50 },
            //                 { x: 50, y: 50 },
            //                 { x: 50, y: 50 },
            //                 { x: 50, y: 50 },
            //             ]],
            //             textValues: ["hello world\nhello world\nhello world"],
            //             textKey: "test",
            //         }
            //     ]
            // }

            if (ocrResultsOrError.errorMsg) {
                setErrorMessage(ocrResultsOrError.errorMsg);
                setIsLoading(false);
            } else {
                const ocrResultsList = ocrResultsOrError.ocrResultsList;
                console.log(ocrResultsList);
                const rescaledOcrResultsList: OcrResultType[][] = [];
                for (const ocrResults of ocrResultsList) {
                    
                    const rescaledOcrResults: OcrResultType[] = [];

                    for (const result of ocrResults) {

                        const rescaledPolygons: CoordType[][] = [];

                        for (const polygon of result.polygons) {
                            rescaledPolygons.push(polygon.map(coord => {
                                return { x: Math.round(coord.x / scale), y: Math.round(coord.y / scale) }
                            }));
                        }

                        rescaledOcrResults.push({
                            textKey: result.textKey,
                            polygons: rescaledPolygons,
                            textValues: [...result.textValues],
                        });

                    }

                    rescaledOcrResultsList.push(rescaledOcrResults);

                }

                props.onFinishOcr(rescaledOcrResultsList, bitmap);

            }
        }
    }

    const compressImageFromBitmapAsync = async (bitmap: ImageBitmap, scale: number): Promise<Blob> => {
        const newWidth = Math.round(bitmap.width * scale);
        const newHeight = Math.round(bitmap.height * scale);

        const canvas = new OffscreenCanvas(newWidth, newHeight);
        const ctx = canvas.getContext("2d")!;
        ctx.imageSmoothingQuality = "high";
        ctx.drawImage(bitmap, 0, 0, newWidth, newHeight);

        return await canvas.convertToBlob();
    }

    const OCRButton: FunctionComponent = () => {
        return (
            <button
                onClick={e => setIsChoosingDocumentType(true)}
                className="final-result-button"
                disabled={isLoading || isChoosingDocumentType || !!errorMessage}
            // Don't allow OCR when error message is showing, when loading or 
            //  choosing document type
            >
                Analyze
            </button>
        )
    }

    return (
        <div className="overall-container" style={{ position: "relative" }}>
            <ErrorNotice />
            <ChoosingDocumentTypeNotice />
            <div className="final-result-container">
                {
                    isLoading
                        ? <Loading />
                        : null
                }
                <canvas
                    ref={canvasRef}
                    className="final-result-image"
                />
            </div>
            <div className="final-result-button-container">
                <ReturnButton />
                <RotateButton />
                <OCRButton />
            </div>
        </div>
    );

}