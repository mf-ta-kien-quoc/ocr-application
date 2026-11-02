// TBD: Major error: App will lag for a while if the camera is covered in black
// TBD: "Take Photo" lags for about a second before actually taking a photo; corners might change during that

import * as React from "react";
import { FunctionComponent, useState, useEffect, useRef } from "react";
import * as scanner from "./opencv/scanner";
import { CoordType, ImageSrcType } from "./opencv/utils";

export type CameraProps = {
	onTakeImage: (
		imageSrc: ImageSrcType,
		imageHeightWidth: { width: number, height: number },
		corners: { x: number, y: number }[]
	) => void;
};

export const Camera: FunctionComponent<CameraProps> = (props) => {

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

	const [startCameraError, setStartCameraError] = useState<string | null>(null);
	const [isLoading, setIsLoading] = useState<boolean>(false);

	const cameraVideoRef = useRef<HTMLVideoElement>(null);
	const cameraOverlayRef = useRef<SVGSVGElement>(null);

	const scanLoopRef = useRef<NodeJS.Timeout | null>(null);
	const mediaStreamRef = useRef<MediaStream | null>(null);

	async function startCamera(): Promise<void> {
		try {
			const stream: MediaStream = await navigator.mediaDevices.getUserMedia({
				video: {
					// Use the back camera if available
					facingMode: { ideal: "environment" },

					// Get the highest camera quality possible
					width: { ideal: 3840 },
					height: { ideal: 2160 },
					frameRate: { ideal: 30, max: 30 }
				},
				audio: false,
			});

			if (cameraVideoRef.current) {
				cameraVideoRef.current.srcObject = stream;
			}

			mediaStreamRef.current = stream;

		} catch (error) {
			console.error("Unable to access the camera: ", error);
			setStartCameraError("Camera permission was denied or the camera is unavailable.");
		}
	}

	useEffect(() => {

		startCamera();

		if (!cameraVideoRef.current)
			return;

		// Wait until the video stream has dimension, then assign them
		const cameraVideoElement = cameraVideoRef.current;
		cameraVideoElement.addEventListener("loadedmetadata", () => {
			setVideoHeighWidth({
				width: cameraVideoElement.videoWidth,
				height: cameraVideoElement.videoHeight
			});
		}, { once: true });

	}, []);

	useEffect(() => {

		// Capture the current video frame
		const canvas = document.createElement("canvas");
		const ctx = canvas.getContext("2d")!;
		const interval = 1000; // Capture every 1 second

		const targetWidth = 1280;
		const targetHeight = 720;
		// const targetWidth = 640;
		// const targetHeight = 480;
		let resizeScale = 1;

		// TBD: Should resolve async function before starting new loop
		// eslint-disable-next-line @typescript-eslint/no-misused-promises
		const scanLoop = setInterval(async () => { 
			if (!cameraVideoRef.current)
				return;

			if (
				canvas.width !== videoHeightWidth.width * resizeScale 
				|| canvas.height !== videoHeightWidth.height * resizeScale
			) {
				if (!videoHeightWidth.width || !videoHeightWidth.height)
					return;

				if (videoHeightWidth.width > videoHeightWidth.height) {
					resizeScale = Math.min(targetWidth / videoHeightWidth.width, targetHeight / videoHeightWidth.height);
				} else {
					resizeScale = Math.min(targetWidth / videoHeightWidth.height, targetHeight / videoHeightWidth.width);
				}
				resizeScale = Math.min(1, resizeScale);

				canvas.width = videoHeightWidth.width * resizeScale;
				canvas.height = videoHeightWidth.height * resizeScale;
			}

			if (!canvas.width || !canvas.height)
				return;

			const bitmap = await createImageBitmap(cameraVideoRef.current, {
				resizeWidth: canvas.width,
				resizeHeight: canvas.height,
				resizeQuality: "high"
			});
			ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);

			// TBD: Make scanDocument async, and cancel the previous loop if not 
			// 	finished in time when starting the next loop?
			//	Also, cancel unfinished loop when clearInterval
			// 	Also also, need to delete cv.Mat if scanner is stopped mid-way
			const resizedCorners = await scanner.scanDocumentAsync(canvas);
			const corners = resizedCorners.map(corner => ({
				x: corner.x / resizeScale,
				y: corner.y / resizeScale
			}));
			
			// TBD: There's a possibility that scanDocument returns an array full of null
			//		Investigation ongoing
			if (corners[0] && corners[0].x >= 0)
				if (!isLoading)
					setOverlayCorners(corners);
				
		}, interval);

		scanLoopRef.current = scanLoop;

		// Clean up function
		return () => {
			clearInterval(scanLoop);
		}

	}, [videoHeightWidth]);

	const Overlay: FunctionComponent = () => {

		// Radius of the corner cirlcles
		// Scale with camera's resolution
		const cornerRadius = (videoHeightWidth.width + videoHeightWidth.height) / 100;

		return (
			<svg
				ref={cameraOverlayRef}
				className="camera-overlay"
				viewBox={`0 0 ${videoHeightWidth.width} ${videoHeightWidth.height}`}
				preserveAspectRatio="xMidYMid meet"
			>
				<polygon
					className="camera-overlay-polygon"
					points={overlayCorners.map(corner => `${corner.x},${corner.y}`).join(" ")}
				/>
				{
					overlayCorners.map((corner, index) => (
						<circle
							key={index}
							className="camera-overlay-corner"
							cx={corner.x}
							cy={corner.y}
							r={cornerRadius}
						/>
					))
				}
			</svg>
		)
	}

	async function takePicture(): Promise<Blob | null> {
		const canvas = document.createElement("canvas");
		const ctx = canvas.getContext("2d")!;

		if (!cameraVideoRef.current)
			return null;

		canvas.width = videoHeightWidth.width;
		canvas.height = videoHeightWidth.height;

		if (!canvas.width || !canvas.height)
			return null;

		ctx.drawImage(cameraVideoRef.current, 0, 0, canvas.width, canvas.height);

		return new Promise((resolve) => {
			canvas.toBlob(resolve);
		});
	}

	function pauseOnTakingPicture(): void {
		if (cameraVideoRef.current) {
			cameraVideoRef.current.pause();
		}

		if (scanLoopRef.current) {
			clearInterval(scanLoopRef.current);
		}
	}

	async function takePictureAndSendToNextScreen(): Promise<void> {

		const promiseTakePicture = takePicture();

		setIsLoading(true);
		pauseOnTakingPicture();

		const imageSrcBlob = await promiseTakePicture;

		// TBD: Transfer bitmap between components instead of blob/url string, see if it's faster?
		if (imageSrcBlob != null) {
			const imageSrcUrl = URL.createObjectURL(imageSrcBlob);
			props.onTakeImage(imageSrcUrl, videoHeightWidth, overlayCorners);
		}
			
		setIsLoading(false);
	}

	const Loading: FunctionComponent = () => {
		return (
			<div className="camera-loading">
				Loading...
			</div>
		)
	}

	const CameraButton: FunctionComponent = () => {
		return (
			<button
				className="camera-button"
				onClick={() => void takePictureAndSendToNextScreen()}
			>
				Take photo
			</button>
		);
	}

	return (
		<div className="overall-container">
			<div className="camera-container">
				{
					startCameraError
						? <div className="camera-error">{startCameraError}</div>
						: null
				}
				<video
					ref={cameraVideoRef}
					autoPlay={true}
					playsInline={true}
					muted={true}
					className="camera-video"
				/>
				<Overlay />
				{
					isLoading
						? <Loading />
						: null
				}
			</div>
			<CameraButton />

			{/* TBD Debug */}
			{/* <div className="image-cutter-container">
				<canvas id="debug-edges" className="image-cutter-image"></canvas>
			</div> */}

		</div>
	);
}