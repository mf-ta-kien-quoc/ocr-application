import * as React from "react";
import { FunctionComponent, useState, useEffect, useRef, ChangeEvent } from "react";
import * as scanner from "./opencv/scanner";
import { ImageSrcType } from "./opencv/utils";

export type TestUploadProps = {
    onTakeImage: (
        imageSrc: ImageSrcType,
        imageHeightWidth: { width: number, height: number },
        corners: { x: number, y: number }[]
    ) => void;
};

export const TestUpload: FunctionComponent<TestUploadProps> = (props) => {

    const [overlayCorners, setOverlayCorners] = useState<{ x: number, y: number }[]>([
        { x: 0, y: 0 }, // Top-left
        { x: 0, y: 0 }, // Top-right
        { x: 0, y: 0 }, // Bottom-right
        { x: 0, y: 0 },  // Bottom-left
    ]);
    const [videoHeightWidth, setVideoHeighWidth] = useState<{
        width: number,
        height: number
    }>({
        width: 0,
        height: 0
    });

    const Overlay: FunctionComponent = () => {

        const cornerRadius = 10 // Radius of the corner cirlcles

        return (
            <svg
                className="camera-overlay"
                viewBox={`0 0 ${videoHeightWidth.width} ${videoHeightWidth.height}`}
                preserveAspectRatio="xMidYMid meet"
            >
                <polygon
                    className="camera-overlay-polygon"
                    points={overlayCorners.map(corner => `${corner.x},${corner.y}`).join(" ")}
                />
                {overlayCorners.map((corner, index) => (
                    <circle
                        key={index}
                        className="camera-overlay-corner"
                        cx={corner.x}
                        cy={corner.y}
                        r={cornerRadius}
                    />
                ))}
            </svg>
        )
    }

    const CameraButton: FunctionComponent = () => {
        return (
            <button>
                Take photo (do nothing right now)
            </button>
        );
    }

    function onUploadPhoto(e: ChangeEvent<HTMLInputElement>): void {
        const file: File = e.target.files![0];

        const image = new Image();
        const objectUrl = URL.createObjectURL(file);

        image.onload = () => {
            const canvas = document.createElement("canvas");
            const ctx = canvas.getContext("2d");

            if (!ctx) {
                URL.revokeObjectURL(objectUrl);
                return;
            }

            // Set dimensions to match the image
            canvas.width = image.naturalWidth;
            canvas.height = image.naturalHeight;
            setVideoHeighWidth({
                width: image.naturalWidth,
                height: image.naturalHeight,
            });

            // Draw the image onto the canvas
            ctx.drawImage(image, 0, 0);

            const targetWidth = 640;
            const targetHeight = 480;
            let resizeScale = 1;
            if (canvas.width > canvas.height) {
                resizeScale = Math.min(targetWidth / canvas.width, targetHeight / canvas.height);
            } else {
                resizeScale = Math.min(targetWidth / canvas.height, targetHeight / canvas.width);
            }
            resizeScale = Math.min(1, resizeScale);

            const resizedCorners = scanner.scanDocument(canvas);
            const corners = resizedCorners.map(corner => ({
                x: corner.x / resizeScale,
                y: corner.y / resizeScale
            }));

            // TBD: There's a possibility that scanDocument returns an array full of null
            //		Investigation ongoing
            if (corners[0])
                setOverlayCorners(corners);

            // Clean up?
            URL.revokeObjectURL(objectUrl);
        }

        image.onerror = () => {
            console.error("Failed to load the image.");
            URL.revokeObjectURL(objectUrl);
        };

        image.src = objectUrl;
    }

    return (
        <>
            <div style={{ height: "50px" }}>
                <input type="file" accept="image/*"
                    style={{
                        width: "auto",
                        height: "auto",
                        opacity: 1,
                        pointerEvents: "auto",
                    }}
                    onChange={onUploadPhoto}
                />
            </div>
            <div className="overall-container">
                <div className="image-cutter-container">
                    <canvas id="debug-edges" className="image-cutter-image"></canvas>
                    <Overlay />
                </div>
                <CameraButton />
            </div>
        </>
    );

}