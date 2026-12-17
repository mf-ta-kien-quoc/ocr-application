import * as React from "react";
import { FunctionComponent, useState, useEffect, useRef } from "react";
import { ImageSrcType, OcrResultType } from "./utils";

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

export type TextResultProp = {
    cutImageSrc: ImageSrcType,
    ocrResults: OcrResultType[],
    onReturn: () => void,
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
    const [ocrResults, setOcrResults] = useState<OcrResultType[]>(props.ocrResults);

    const canvasRef = useRef<HTMLCanvasElement>(null);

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

    const TextScreen: FunctionComponent = () => {
        return (
            <form style={{marginTop: "5%", marginBottom: "5%"}}>
                {
                    ocrResults.map((result, resultIndex) => (
                        <React.Fragment key={resultIndex}>
                            {
                                result.textValues.map((textValue, valueIndex) => (
                                    <div key={valueIndex} style={{display: "grid", gridTemplateColumns: "20% 70%", columnGap: "10%", alignItems: "center"}}>
                                        <label style={{color: "white"}}>{valueIndex === 0 ? result.textKey : ""}</label>
                                        <input style={{color: "black", backgroundColor: "white", width: "100%", boxSizing: "border-box"}} type="text" value={textValue} />
                                    </div>
                                ))
                            }
                        </React.Fragment>
                    ))
                }
            </form>
        );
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

    return (
        <div className="overall-container">
            <div className="text-result-container">
                {
                    isImageScreen
                        ? <ImageScreen TextOverlay={TextOverlay} canvasRef={canvasRef}/>
                        : <TextScreen />
                }
            </div>
            <div className="text-result-button-container">
                <ReturnButton />
                {
                    isImageScreen
                        ? <TextButton />
                        : <ImageButton />
                }
            </div>
        </div>
    );

}