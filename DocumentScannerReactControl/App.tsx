import * as React from "react";
import { Camera } from "./components/Camera";
import { ImageCutter } from "./components/ImageCutter";
import { FinalResult } from "./components/FinalResult";
import { TextResult } from "./components/TextResult";

import { TestUpload } from "./components/TestUpload";
import { ImageSrcType, OcrResultType, OcrTextsOutputType } from "./components/utils";


enum Screen {
    Camera,
    ImageCutter,
    FinalResult,
    TextResult,
}

export interface IAppProps {
    onConfirmTexts: (textData: OcrTextsOutputType) => void;
}

export interface IAppState {
    screen: Screen,
    imageSrc?: ImageSrcType,
    cutImageSrc?: ImageSrcType,
    imageHeightWidth?: { width: number, height: number },
    corners?: { x: number, y: number }[],
    ocrResults?: OcrResultType[],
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
        corners: { x: number, y: number }[]
    ) => {
        this.setState({
            screen: Screen.FinalResult,
            corners: corners,
        });
    }

    private handleReturnToImageCutter = () => {
        this.setState({
            screen: Screen.ImageCutter,
            cutImageSrc: undefined,
        });
    }

    private handleToTextResult = (
        cutImageSrc: ImageSrcType,
        ocrResults: OcrResultType[],
    ) => {
        this.setState({
            screen: Screen.TextResult,
            cutImageSrc: cutImageSrc,
            ocrResults: ocrResults,
        });
    }

    private handleReturnToFinalResult = () => {
        this.setState({
            screen: Screen.FinalResult,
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
                        corners={this.state.corners!}
                        cutImageSrc={this.state.cutImageSrc}
                        onReturn={this.handleReturnToImageCutter}
                        onFinishOcr={this.handleToTextResult}
                    />
                )
            case Screen.TextResult:
                return (
                    <TextResult
                        cutImageSrc={this.state.cutImageSrc!}
                        ocrResults={this.state.ocrResults!}
                        onReturn={this.handleReturnToFinalResult}
                        onContinue={this.props.onConfirmTexts}
                    />
                )
        }
    }
}