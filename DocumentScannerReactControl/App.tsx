import * as React from "react";
import { ChooseUpload } from "./components/ChooseUpload";
import { Camera } from "./components/Camera";
import { ImageCutter } from "./components/ImageCutter";
import { FinalResult } from "./components/FinalResult";
import { TextResult } from "./components/TextResult";

import { TestUpload } from "./components/TestUpload";

import { DocumentType, ImageSrcType, OcrResultType, OcrTextsOutputType } from "./components/utils";


enum Screen {
    ChooseUpload,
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
    prevScreens: Screen[],
    imageSrc?: ImageSrcType,
    cutImageSrc?: ImageSrcType,
    pdfPageImages?: ImageSrcType[],
    imageHeightWidth?: { width: number, height: number },
    corners?: { x: number, y: number }[],
    ocrResultsList?: OcrResultType[][],
    documentType?: DocumentType,
}

export class App extends React.Component<IAppProps, IAppState> {
    state: IAppState = {
        screen: Screen.ChooseUpload,
        prevScreens: [],
    }

    private getPrevSceensWhenContinue(): Screen[] {
        const newPrevScreens = [...this.state.prevScreens];
        newPrevScreens.push(this.state.screen);
        return newPrevScreens;
    }

    private getPrevScreensWhenReturn(): Screen[] {
        const newPrevScreens = [...this.state.prevScreens];
        newPrevScreens.pop();
        return newPrevScreens;
    }

    private handleContinueToCamera = () => {
        this.setState({
            screen: Screen.Camera,
            prevScreens: this.getPrevSceensWhenContinue(),
        });
    }

    private handleReturnToChooseUpload = () => {
        this.setState({
            screen: Screen.ChooseUpload,
            prevScreens: this.getPrevScreensWhenReturn(),
        });
    }

    private handleTakeImage = (
        imageSrc: ImageSrcType, 
        imageHeightWidth: { width: number, height: number },
        corners: { x: number, y: number }[]
    ) => {
        this.setState({
            screen: Screen.ImageCutter,
            prevScreens: this.getPrevSceensWhenContinue(),
            imageSrc: imageSrc,
            imageHeightWidth: imageHeightWidth,
            corners: corners,
        });
    }

    private handleReturnToCamera = () => {
        this.setState({
            screen: Screen.Camera,
            prevScreens: this.getPrevScreensWhenReturn(),
        });
    }

    private handleContinueToFinalResult = (
        corners: { x: number, y: number }[]
    ) => {
        this.setState({
            screen: Screen.FinalResult,
            prevScreens: this.getPrevSceensWhenContinue(),
            corners: corners,
        });
    }

    private handleReturnToImageCutter = () => {
        this.setState({
            screen: Screen.ImageCutter,
            prevScreens: this.getPrevScreensWhenReturn(),
            cutImageSrc: undefined,
        });
    }

    private handleToTextResult = (
        documentType: DocumentType,
        ocrResultsList: OcrResultType[][],
        cutImageSrc?: ImageSrcType,
        pdfPageImages?: ImageSrcType[],
    ) => {
        this.setState({
            screen: Screen.TextResult,
            prevScreens: this.getPrevSceensWhenContinue(),
            cutImageSrc: cutImageSrc,
            ocrResultsList: ocrResultsList,
            documentType: documentType,
            pdfPageImages: pdfPageImages,
        });
    }

    private handleReturnFromTextResult = () => {
        this.setState({
            screen: this.state.prevScreens[this.state.prevScreens.length - 1],
            prevScreens: this.getPrevScreensWhenReturn(),
        });
    }

    public render(): React.ReactNode {
        switch (this.state.screen) {
            case Screen.ChooseUpload:
                return (
                    <ChooseUpload 
                        onContinueToTextResult={(documentType, ocrResultsList, pdfPageImages) => {
                            this.handleToTextResult(documentType, ocrResultsList, undefined, pdfPageImages)
                        }}
                        onContinueToCamera={this.handleContinueToCamera}
                    />
                );
            case Screen.Camera:
                return (
                    <Camera 
                        onReturn={this.handleReturnToChooseUpload}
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
                        imageSrcs={
                            this.state.pdfPageImages
                            ?? (this.state.cutImageSrc ? [this.state.cutImageSrc] : [])
                        }
                        ocrResultsList={this.state.ocrResultsList!}
                        documentType={this.state.documentType!}
                        onReturn={this.handleReturnFromTextResult}
                        onContinue={this.props.onConfirmTexts}
                    />
                )
        }
    }
}