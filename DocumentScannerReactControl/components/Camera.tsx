import * as React from "react";
import { FunctionComponent, useState, useEffect, useRef } from "react";
import * as scanner from "./opencv/scanner";
import { ImageSrcType, setAsyncInterval, clearAsyncInterval } from "./utils";

export type CameraProps = {
	onReturn: () => void,
	onTakeImage: (
		imageSrc: ImageSrcType,
		imageHeightWidth: { width: number, height: number },
		corners: { x: number, y: number }[]
	) => void,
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

	const isLoadingRef = useRef<boolean>(isLoading);
	useEffect(() => {
		isLoadingRef.current = isLoading;
	}, [isLoading]);

	const cameraVideoRef = useRef<HTMLVideoElement>(null);
	const cameraOverlayRef = useRef<SVGSVGElement>(null);

	const scanLoopIdRef = useRef<number | null>(null);
	const mediaStreamRef = useRef<MediaStream | null>(null);
	const cornerRadiusRef = useRef<number>(0);

	async function startCameraAsync(): Promise<void> {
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

		startCameraAsync();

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

		const scanLoopId = setAsyncInterval(async () => {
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

			// Radius of the corner cirlcles
			// Scale with camera's resolution
			cornerRadiusRef.current = (videoHeightWidth.width + videoHeightWidth.height) / 100;
			// Then rescale again because the image to be analyzed is smaller
			const cornerRadius = cornerRadiusRef.current * resizeScale;

			const resizedCorners = await scanner.scanDocumentAsync(canvas, cornerRadius * 2);
			const corners = resizedCorners.map(corner => ({
				x: corner.x / resizeScale,
				y: corner.y / resizeScale
			}));

			// TBD: There's a possibility that scanDocument returns an array full of null
			//		Investigation ongoing
			if (corners[0] && corners[0].x >= 0)
				if (!isLoadingRef.current) // Can't use state directly here, since the state's value is a snapshot at the moment the function is created
					setOverlayCorners(corners);

		}, interval);

		scanLoopIdRef.current = scanLoopId;

		// Clean up function
		return () => {
			clearAsyncInterval(scanLoopId);
		}

	}, [videoHeightWidth]);

	const Overlay: FunctionComponent = () => {

		// Radius of the corner cirlcles
		// Scale with camera's resolution
		const cornerRadius = cornerRadiusRef.current;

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

	async function takePictureAsync(): Promise<ImageBitmap | null> {
		if (!cameraVideoRef.current)
			return null;

		if (!videoHeightWidth.width || !videoHeightWidth.height)
			return null;

		return await createImageBitmap(cameraVideoRef.current);
	}

	function pauseOnTakingPicture(): void {
		if (cameraVideoRef.current) {
			cameraVideoRef.current.pause();
		}

		if (scanLoopIdRef.current) {
			clearAsyncInterval(scanLoopIdRef.current);
		}
	}

	async function takePictureAndSendToNextScreenAsync(): Promise<void> {

		const promiseTakePicture = takePictureAsync();

		setIsLoading(true);
		pauseOnTakingPicture();

		const imageBitmap = await promiseTakePicture;

		// TBD: Transfer bitmap between components instead of blob/url string, see if it's faster?
		if (imageBitmap != null) {
			props.onTakeImage(imageBitmap, videoHeightWidth, overlayCorners);
		}

	}

	const Loading: FunctionComponent = () => {
		return (
			<div className="camera-loading">
				Loading...
			</div>
		)
	}

	const ReturnButton: FunctionComponent = () => {
		return (
			<button
				className="camera-button-side"
				style={{ position: "relative" }}
				onClick={props.onReturn}
				disabled={isLoading}
			>
				Back
				<div className="version-info">
					{`v0.14.0`}
				</div>
			</button>
		);
	}

	const TakePhotoButton: FunctionComponent = () => {
		return (
			<button
				className="camera-button-main"
				onClick={() => void takePictureAndSendToNextScreenAsync()}
				disabled={isLoading}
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

			<div className="camera-button-container">
				<ReturnButton />
				<TakePhotoButton />
			</div>


			{/* TBD Debug */}
			{/* <div className="image-cutter-container">
				<canvas id="debug-edges" className="image-cutter-image"></canvas>
			</div> */}

		</div>
	);
}