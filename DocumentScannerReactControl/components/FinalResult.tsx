import * as React from "react";
import { FunctionComponent, useState, useEffect, useRef } from "react";
import * as utils from "./opencv/finalResultUtils";
import { ImageSrcType, OcrResultType } from "./opencv/utils";
import { readDocumentImage } from "./ocr/documentIntelligence";

export type FinalResultProp = {
    imageSrc: ImageSrcType,
    imageHeightWidth: { width: number, height: number },
    corners: { x: number, y: number }[],
    onReturn: (
        imageSrc: ImageSrcType,
        imageHeightWidth: { width: number, height: number },
        corners: { x: number, y: number }[]
    ) => void,
}

export const FinalResult: FunctionComponent<FinalResultProp> = (props) => {

    const [isLoading, setIsLoading] = useState<boolean>(true);
    const [ocrResults, setOcrResults] = useState<OcrResultType[] | null>(null);

    const canvasRef = useRef<HTMLCanvasElement>(null);

    const rotateAngleRef = useRef<number>(0);

    useEffect(() => {

        if (!canvasRef.current) 
            return;

        const bitmap = props.imageSrc;
        const canvas = document.createElement("canvas");
        const ctx = canvas.getContext("2d")!;

        canvas.width = bitmap.width;
        canvas.height = bitmap.height;

        ctx.drawImage(bitmap, 0, 0);

        const finalImageCanvas = canvasRef.current;
        utils.transformPerspective(canvas, finalImageCanvas, props.corners);

        setIsLoading(false);

    }, [canvasRef]);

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
                onClick={e => props.onReturn(props.imageSrc, props.imageHeightWidth, props.corners)}
                className="final-result-button"
                disabled={isLoading}
            >
                Return
            </button>
        )
    }

    const rotateCanvas = () => {
        // If already read the document image and added layout texts,
        //  do not allow user to rotate image
        if (ocrResults)
            return;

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
                disabled={!!ocrResults || isLoading}
            >
                Rotate
            </button>
        )
    }

    const readDocumentCanvas = async () => {
        // If already read the document image, no need to read again
        if (ocrResults)
            return;

        setIsLoading(true);

        if (!canvasRef.current)
            return;

        const canvas = canvasRef.current;
        const imageBlob: Blob | null = await new Promise(resolve => {
            canvas.toBlob(blob => resolve(blob));
        });
        if (imageBlob) {
            const newOcrResult = await readDocumentImage(imageBlob);
            setOcrResults(newOcrResult);
            console.log(newOcrResult);
        }

        setIsLoading(false);
    }

    const OCRButton: FunctionComponent = () => {
        return (
            <button
                onClick={readDocumentCanvas}
                className="final-result-button"
                disabled={!!ocrResults || isLoading}
            >
                Analyze
            </button>
        )
    }

    // TBD: Overlay only in correct position if image is not rotated at all
    // TBD: Change class name
    // TBD: Show text & copy to clipboard when click
    const TextOverlay: FunctionComponent = () => {
        if (!canvasRef.current) return null;
        return (
            <svg
                className="image-cutter-overlay"
                viewBox={`0 0 ${canvasRef.current.width} ${canvasRef.current.height}`}
                preserveAspectRatio="xMidYMid meet"
            >
                {
                    ocrResults?.map((result, index) => (
                        <polygon
                            key={index}
                            className="image-cutter-overlay-polygon"
                            points={result.position.map(corner => `${corner.x},${corner.y}`).join(" ")}
                            onClick={() => console.log(result.line)}
                        />
                    ))
                }
            </svg>
        )
    }

    return (
        <div className="overall-container">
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
                <TextOverlay />
            </div>
            <div className="final-result-button-container">
                <ReturnButton />
                <RotateButton />
                <OCRButton />
            </div>
        </div>
    );

}