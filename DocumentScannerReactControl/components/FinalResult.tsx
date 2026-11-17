import * as React from "react";
import { FunctionComponent, useState, useEffect, useRef } from "react";
import * as utils from "./opencv/finalResultUtils";
import { ImageSrcType } from "./opencv/utils";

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

    const canvasRef = useRef<HTMLCanvasElement>(null);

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
        utils.perspectiveTransform(canvas, finalImageCanvas, props.corners);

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
            >
                Return
            </button>
        )
    }

    const rotateCanvas = () => {
        if (!canvasRef.current)
            return;

        utils.rotate90Clockwise(canvasRef.current);
    }

    const RotateButton: FunctionComponent = () => {
        return (
            <button
                onClick={rotateCanvas}
                className="final-result-button"
            >
                Rotate
            </button>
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
            </div>
            <div className="final-result-button-container">
                <ReturnButton />
                <RotateButton />
            </div>
        </div>
    );

}