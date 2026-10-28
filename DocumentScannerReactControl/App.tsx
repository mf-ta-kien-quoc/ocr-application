import * as React from "react";
import { Camera } from "./components/Camera";
import { ImageCutter } from "./components/ImageCutter";
import { FinalResult } from "./components/FinalResult";

import { TestUpload } from "./components/TestUpload";
import { ImageSrcType } from "./components/opencv/utils";


enum Screen {
    Camera,
    ImageCutter,
    FinalResult,
}

export interface IAppProps {
}

export interface IAppState {
    screen: Screen,
    imageSrc?: ImageSrcType,
    imageHeightWidth?: { width: number, height: number },
    corners?: { x: number, y: number }[],
}

export class App extends React.Component<IAppProps, IAppState> {
    state: IAppState = {
        screen: Screen.Camera
    }

    private handleTakeImage = (
        imageSrc: ImageSrcType, 
        imageHeightWidth: { width: number, height: number },
        corners: { x: number, y: number }[]
    ) => {
        this.setState({
            screen: Screen.ImageCutter,
            imageSrc: imageSrc,
            imageHeightWidth: imageHeightWidth,
            corners: corners,
        });
    }

    private handleReturnToCamera = () => {
        this.setState({
            screen: Screen.Camera,
        });
    }

    private handleContinueToFinalResult = (
        imageSrc: ImageSrcType, 
        imageHeightWidth: { width: number, height: number },
        corners: { x: number, y: number }[]
    ) => {
        this.setState({
            screen: Screen.FinalResult,
            imageSrc: imageSrc,
            imageHeightWidth: imageHeightWidth,
            corners: corners,
        });
    }

    // TBD: Similar to handleTakeImage; group into one function?
    private handleReturnToImageCutter = (
        imageSrc: ImageSrcType, 
        imageHeightWidth: { width: number, height: number },
        corners: { x: number, y: number }[]
    ) => {
        this.setState({
            screen: Screen.ImageCutter,
            imageSrc: imageSrc,
            imageHeightWidth: imageHeightWidth,
            corners: corners,
        });
    }

    public render(): React.ReactNode {
        switch (this.state.screen) {
            case Screen.Camera:
                return (
                    <Camera 
                        onTakeImage={this.handleTakeImage}
                    />

                    // // TBD debug
                    // <TestUpload 
                    //     onTakeImage={this.handleTakeImage}
                    // />
                );
            case Screen.ImageCutter:
                return (
                    <ImageCutter
                        imageSrc={this.state.imageSrc!}
                        imageHeightWidth={this.state.imageHeightWidth!}
                        corners={this.state.corners!}
                        onReturn={this.handleReturnToCamera}
                        onContinue={this.handleContinueToFinalResult}
                    />
                );
            case Screen.FinalResult:
                return (
                    <FinalResult
                        imageSrc={this.state.imageSrc!}
                        imageHeightWidth={this.state.imageHeightWidth!}
                        corners={this.state.corners!}
                        onReturn={this.handleReturnToImageCutter}
                    />
                )
        }
    }
}