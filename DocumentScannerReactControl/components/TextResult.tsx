import * as React from "react";
import { FunctionComponent, useState, useEffect, useRef } from "react";
import { ImageSrcType, OcrResultType, OcrTextsOutputItemType, OcrTextsOutputType } from "./utils";

// Put the declration of ImageScreen outside of TextResult
//  so that <canvas> is not unmounted when TextResult rerender
type ImageScreenProps = {
    TextOverlay: FunctionComponent,
    canvasRef: React.RefObject<HTMLCanvasElement>
}
const ImageScreen: FunctionComponent<ImageScreenProps> = ({ TextOverlay, canvasRef }) => {
    return (
        <>
            <canvas
                ref={canvasRef}
                className="text-result-image"
            />
            <TextOverlay />
        </>
    );
}

// Put the declaration of TextScreen outside of TextResult
//  so that it is not remounted everytime a field is edited, thus loses focus
type TextScreenProps = {
    ocrTextsOutput: OcrTextsOutputType,
    updateOcrTextsOutput: (index: number, key: string, newValue: string) => void,
}
const TextScreen: FunctionComponent<TextScreenProps> = (props) => {
    return (
        <div className="text-result-form">
            {
                props.ocrTextsOutput.map((item, itemIndex) => (
                    <>
                        {
                            Object.keys(item).map((key, keyIndex) => (
                                <div key={`${itemIndex}-${keyIndex}`} className="text-result-row">
                                    <label className="text-result-label">
                                        {key}
                                    </label>
                                    <textarea
                                        className="text-result-input auto-resize"
                                        value={props.ocrTextsOutput[itemIndex][key]}
                                        onChange={e => props.updateOcrTextsOutput(itemIndex, key, e.target.value)}
                                    />
                                </div>
                            ))
                        }
                        <hr className="text-result-dividing-line" />
                    </>
                ))

            }
        </div>
    );
}

export type TextResultProp = {
    cutImageSrc?: ImageSrcType,
    ocrResultsList: OcrResultType[][],
    onReturn: () => void,
    onContinue: (textData: OcrTextsOutputType) => void,
}

export const TextResult: FunctionComponent<TextResultProp> = (props) => {

    const [isImageScreen, setIsImageScreen] = useState<boolean>(false);
    const [canvasHeightWidth, setCanvasHeightWidth] = useState<{
        width: number,
        height: number
    }>({
        width: 0,
        height: 0,
    });
    const [ocrTextsOutput, setOcrTextsOutput] = useState<OcrTextsOutputType>([]);

    const canvasRef = useRef<HTMLCanvasElement>(null);

    useEffect(() => {

        const output: OcrTextsOutputType = [];

        for (const ocrResults of props.ocrResultsList) {
            const outputItem: OcrTextsOutputItemType = {};
            for (const result of ocrResults) {
                outputItem[result.textKey] = [result.textValues.join(";\n")];
            }
            output.push(outputItem);
        }

        setOcrTextsOutput(output);

    }, []);

    useEffect(() => {

        if (isImageScreen) return;

        document.querySelectorAll("textarea.auto-resize").forEach(element => {
            const textArea: HTMLTextAreaElement = element as HTMLTextAreaElement;
            textArea.style.height = "auto";
            // Allow textarea to shrink when content is deleted
            textArea.style.height = `${textArea.scrollHeight}px`;
        });

    }, [ocrTextsOutput, isImageScreen]);

    useEffect(() => {

        if (!props.cutImageSrc)
            return;

        if (!canvasRef.current)
            return;

        // No need to set up image canvas if it is not shown
        if (!isImageScreen)
            return;

        const bitmap = props.cutImageSrc;
        const canvas = canvasRef.current;
        const ctx = canvas.getContext("2d")!;

        canvas.width = bitmap.width;
        canvas.height = bitmap.height;
        ctx.drawImage(bitmap, 0, 0);

        setCanvasHeightWidth({
            width: canvas.width,
            height: canvas.height,
        });

    }, [isImageScreen]);

    const TextOverlay: FunctionComponent = () => {
        return (
            <svg
                className="text-result-overlay"
                viewBox={`0 0 ${canvasHeightWidth.width} ${canvasHeightWidth.height}`}
                preserveAspectRatio="xMidYMid meet"
            >
                {
                    // TBD: Assuming no multi-page result for image for now
                    props.ocrResultsList[0].map((result, resultIndex) =>
                        result.polygons.map((polygon, polygonIndex) => (
                            <polygon
                                key={`${resultIndex}-${polygonIndex}`}
                                className="text-result-overlay-polygon"
                                points={polygon.map(corner => `${corner.x},${corner.y}`).join(" ")}
                            />
                        )
                        ))
                }
            </svg>
        )
    }

    function updateOcrTextsOutput(
        index: number,
        key: string,
        newValue: string,
    ): void {

        const newOutput = [...ocrTextsOutput];
        newOutput[index][key] = [newValue];
        setOcrTextsOutput(newOutput);

    }

    const ReturnButton: FunctionComponent = () => {
        return (
            <button
                onClick={e => props.onReturn()}
                className="text-result-button"
            >
                Return
            </button>
        )
    }

    const TextButton: FunctionComponent = () => {
        return (
            <button
                onClick={() => setIsImageScreen(false)}
                className="text-result-button"
            >
                Text
            </button>
        )
    }

    const ImageButton: FunctionComponent = () => {
        return (
            <button
                onClick={() => setIsImageScreen(true)}
                className="text-result-button"
                disabled={!props.cutImageSrc}
            >
                Image
            </button>
        )
    }

    const ContinueButton: FunctionComponent = () => {
        return (
            <button
                onClick={e => props.onContinue(ocrTextsOutput)}
                className="text-result-button"
            >
                Continue
            </button>
        )
    }

    return (
        <div className="overall-container">
            <div className="text-result-container">
                {
                    isImageScreen
                        ? <ImageScreen
                            TextOverlay={TextOverlay}
                            canvasRef={canvasRef}
                        />
                        : <TextScreen
                            ocrTextsOutput={ocrTextsOutput}
                            updateOcrTextsOutput={updateOcrTextsOutput}
                        />
                }
            </div>
            <div className="text-result-button-container">
                <ReturnButton />
                {
                    isImageScreen
                        ? <TextButton />
                        : <ImageButton />
                }
                <ContinueButton />
            </div>
        </div>
    );

}