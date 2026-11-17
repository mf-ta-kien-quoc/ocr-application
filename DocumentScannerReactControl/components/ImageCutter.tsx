// TBD: Recheck functions, then comment on what each part does

import * as React from "react";
import { FunctionComponent, PointerEvent, useState, useEffect, useRef } from "react";
import { ImageSrcType } from "./opencv/utils";

export type ImageCutterProp = {
    imageSrc: ImageSrcType,
    imageHeightWidth: { width: number, height: number },
    corners: { x: number, y: number }[],
    onReturn: () => void,
    onContinue: (
        imageSrc: ImageSrcType,
        imageHeightWidth: { width: number, height: number },
        corners: { x: number, y: number }[]
    ) => void,
};

export const ImageCutter: FunctionComponent<ImageCutterProp> = (props) => {

    const [overlayCorners, setOverlayCorners] = useState<{ x: number, y: number }[]>(props.corners);
    const [isLoading, setIsLoading] = useState<boolean>(true);

    const canvasRef = useRef<HTMLCanvasElement>(null);
    const polygonRef = useRef<SVGPolygonElement>(null);
    const cornerRefs = useRef<(SVGCircleElement | null)[]>([]);

    useEffect(() => {
        
        if (!canvasRef.current)
            return;

        const bitmap = props.imageSrc;
        const canvas = canvasRef.current;
        const ctx = canvas.getContext("2d")!;

        canvas.width = bitmap.width;
        canvas.height = bitmap.height;
        ctx.drawImage(bitmap, 0, 0);

        setIsLoading(false);

    }, [canvasRef]);

    let draggingCorner: number | null = null;
    const handlePointerDown = (e: PointerEvent<SVGCircleElement>, index: number) => {
        e.preventDefault();

        draggingCorner = index;

        e.currentTarget.setPointerCapture(e.pointerId);
    }

    const handlePointerMove = (e: PointerEvent<SVGCircleElement>) => {
        if (draggingCorner == null) {
            return;
        }

        const svg = e.currentTarget.ownerSVGElement;
        if (!svg)
            return;

        const ctm = svg.getScreenCTM();
        if (!ctm)
            return;

        const point = svg.createSVGPoint();

        point.x = e.clientX;
        point.y = e.clientY;

        const svgPoint = point.matrixTransform(ctm.inverse());

        // Clamp the new coordinate inside the viewBox
        const newX = Math.min(Math.max(svgPoint.x, 0), props.imageHeightWidth.width);
        const newY = Math.min(Math.max(svgPoint.y, 0), props.imageHeightWidth.height);

        // Move the circle directly
        e.currentTarget.setAttribute("cx", newX.toString());
        e.currentTarget.setAttribute("cy", newY.toString());

        // Move the visible circle as well
        if (cornerRefs.current[draggingCorner]) {
            cornerRefs.current[draggingCorner]!.setAttribute("cx", newX.toString());
            cornerRefs.current[draggingCorner]!.setAttribute("cy", newY.toString());
        }

        // Update polygon directly
        const polygonPoints = overlayCorners.map((corner, i) => {
            if (i == draggingCorner) {
                return `${newX} ${newY}`;
            }

            return `${corner.x} ${corner.y}`;
        })

        polygonRef.current?.setAttribute("points", polygonPoints.join(" "));
    }

    const handlePointerUp = (e: PointerEvent<SVGCircleElement>) => {
        // Finally update React state
        if (draggingCorner == null) {
            return;
        }

        const svg = e.currentTarget.ownerSVGElement;
        if (!svg)
            return;

        const ctm = svg.getScreenCTM();
        if (!ctm)
            return;

        const point = svg.createSVGPoint();

        point.x = e.clientX;
        point.y = e.clientY;

        const svgPoint = point.matrixTransform(ctm.inverse());

        // Clamp the new coordinate inside the viewBox
        const newX = Math.min(Math.max(svgPoint.x, 0), props.imageHeightWidth.width);
        const newY = Math.min(Math.max(svgPoint.y, 0), props.imageHeightWidth.height);

        const newCorners = [...overlayCorners];
        newCorners[draggingCorner] = {
            x: newX,
            y: newY,
        };

        setOverlayCorners(newCorners);

        // Clean up
        draggingCorner = null;
        if (e.currentTarget.hasPointerCapture(e.pointerId)) {
            e.currentTarget.releasePointerCapture(e.pointerId);
        }
    }

    // TBD: This component is similar to Camera's Overlay
    //      => Could be combined into one?
    const Overlay: FunctionComponent = () => {

        // Radius of the corner circles
        // Scale with image's resolution
        const cornerRadius = (props.imageHeightWidth.width + props.imageHeightWidth.height) / 100;

        // Radius of the interactive, invisible circles
        const interactiveRadius = cornerRadius * 2;

        return (
            <svg
                className="image-cutter-overlay"
                viewBox={`0 0 ${props.imageHeightWidth.width} ${props.imageHeightWidth.height}`}
                preserveAspectRatio="xMidYMid meet"
            >
                <polygon
                    ref={polygonRef}
                    className="image-cutter-overlay-polygon"
                    points={overlayCorners.map(corner => `${corner.x},${corner.y}`).join(" ")}
                />
                {overlayCorners.map((corner, index) => (
                    <circle
                        key={index}
                        ref={element => cornerRefs.current[index] = element}
                        className="image-cutter-overlay-corner"
                        cx={corner.x}
                        cy={corner.y}
                        r={cornerRadius}
                    />
                ))}
                {overlayCorners.map((corner, index) => (
                    <circle
                        key={index}
                        cx={corner.x}
                        cy={corner.y}
                        r={interactiveRadius}
                        fill="transparent"

                        onPointerDown={(e) => handlePointerDown(e, index)}
                        onPointerMove={handlePointerMove}
                        onPointerUp={handlePointerUp}
                    />
                ))}
            </svg>
        )
    }

    // TBD: This component is similar to Camera's Loading
    //      => Could be combined into one?
    const Loading: FunctionComponent = () => {
        return (
            <div className="image-cutter-loading">
                Loading...
            </div>
        )
    }

    const ReturnButton: FunctionComponent = () => {
        return (
            <button
                className="image-cutter-button"
                onClick={props.onReturn}
            >
                Return
            </button>
        );
    }

    const ContinueButton: FunctionComponent = () => {
        return (
            <button
                className="image-cutter-button"
                onClick={e => props.onContinue(props.imageSrc, props.imageHeightWidth, overlayCorners)}
            >
                Continue
            </button>
        );
    }

    return (
        <div className="overall-container">
            <div className="image-cutter-container">
                {
                    isLoading
                        ? <Loading />
                        : null
                }
                <canvas
                    ref={canvasRef}
                    draggable={false}
                    className="image-cutter-image"
                />
                <Overlay />
            </div>
            <div className="image-cutter-button-container">
                <ReturnButton />
                <ContinueButton />
            </div>
        </div>
    )

}