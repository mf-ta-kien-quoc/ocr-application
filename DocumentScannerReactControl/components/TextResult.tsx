import * as React from "react";
import { FunctionComponent, useState, useEffect, useRef } from "react";
import { ImageSrcType, OcrResultType, OcrTextsOutputType } from "./utils";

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
    updateOcrTextsOutput: (key: string, newValue: string) => void,
}
const TextScreen: FunctionComponent<TextScreenProps> = (props) => {
    return (
        <div className="text-result-form">
            {
                // props.ocrResults.map((result, resultIndex) => (
                //     <React.Fragment key={resultIndex}>
                //         {
                //             result.textValues.map((textValue, valueIndex) => (
                //                 <div key={valueIndex} className="text-result-row">
                //                     <label className="text-result-label">
                //                         {valueIndex === 0 ? result.textKey : ""}
                //                     </label>
                //                     <input 
                //                         className="text-result-input" 
                //                         type="text" 
                //                         value={textValue} 
                //                     />
                //                 </div>
                //             ))
                //         }
                //     </React.Fragment>
                // ))
                Object.keys(props.ocrTextsOutput).map((key, index) => (
                    <div key={index} className="text-result-row">
                        <label className="text-result-label">
                            {key}
                        </label>
                        <textarea
                            className="text-result-input auto-resize"
                            value={props.ocrTextsOutput[key]}
                            onChange={e => props.updateOcrTextsOutput(key, e.target.value)}
                        />
                    </div>
                ))
            }
        </div>
    );
}

export type TextResultProp = {
    cutImageSrc: ImageSrcType,
    ocrResults: OcrResultType[],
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
    const [ocrTextsOutput, setOcrTextsOutput] = useState<OcrTextsOutputType>({});

    const canvasRef = useRef<HTMLCanvasElement>(null);

    useEffect(() => {

        const output: OcrTextsOutputType = {};

        for (const result of props.ocrResults) {
            output[result.textKey] = [result.textValues.join(";\n")];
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
                    props.ocrResults.map((result, resultIndex) =>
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
        key: string,
        newValue: string,
    ): void {

        const newOutput = { ...ocrTextsOutput };
        newOutput[key] = [newValue];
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