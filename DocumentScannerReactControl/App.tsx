import * as React from "react";
import { ChooseUpload } from "./components/ChooseUpload";
import { Camera } from "./components/Camera";
import { ImageCutter } from "./components/ImageCutter";
import { FinalResult } from "./components/FinalResult";
import { TextResult } from "./components/TextResult";

import { TestUpload } from "./components/TestUpload";

import { DocumentType, ImageSrcType, OcrResultType, OcrTextsOutputType } from "./components/utils";
import { getJpegBlobAsync } from "./components/fileSender";


enum Screen {
    ChooseUpload,
    Camera,
    ImageCutter,
    FinalResult,
    TextResult,
}

export interface IAppProps {
    onConfirmTexts: (textData: OcrTextsOutputType, file?: Blob) => Promise<void>;
    isInputFileAttached: boolean;
    inputFile?: Blob;
    onChangeStartScreen: (isStartScreen: boolean) => void;
}

export interface IAppState {
    screen: Screen,
    prevScreens: Screen[],
    imageSrc?: ImageSrcType,
    cutImageSrc?: ImageSrcType,
    pdfPageImages?: ImageSrcType[],
    pdfFile?: Blob,
    imageHeightWidth?: { width: number, height: number },
    corners?: { x: number, y: number }[],
    ocrResultsList?: OcrResultType[][],
    documentType?: DocumentType,
    isSending: boolean,
}

export class App extends React.Component<IAppProps, IAppState> {
    state: IAppState = {
        screen: Screen.ChooseUpload,
        prevScreens: [],
        isSending: false,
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
        pdfFile?: Blob,
    ) => {
        this.setState({
            screen: Screen.TextResult,
            prevScreens: this.getPrevSceensWhenContinue(),
            cutImageSrc: cutImageSrc,
            ocrResultsList: ocrResultsList,
            documentType: documentType,
            pdfPageImages: pdfPageImages,
            pdfFile: pdfFile,
        });
    }

    private handleReturnFromTextResult = () => {
        this.setState({
            screen: this.state.prevScreens[this.state.prevScreens.length - 1],
            prevScreens: this.getPrevScreensWhenReturn(),
        });
    }

    // The original file is the PDF, or the cut image as a JPEG
    private handleConfirmTextsAsync = async (textData: OcrTextsOutputType) => {

        if (this.state.isSending) return;
        this.setState({ isSending: true });
        // Let the loading screen show before the image takes over the phone
        await new Promise(resolve => window.setTimeout(resolve, 50));

        let file = this.state.pdfFile;
        try {
            if (!file && this.state.cutImageSrc) file = await getJpegBlobAsync(this.state.cutImageSrc);
        } catch (error) {
            console.error("Unable to make the original image:", error);
        }
        
        await this.props.onConfirmTexts(textData, file);
        this.setState({ isSending: false });

    }

    public render(): React.ReactNode {
        switch (this.state.screen) {
            case Screen.ChooseUpload:
                return (
                    <ChooseUpload 
                        isInputFileAttached={this.props.isInputFileAttached}
                        inputFile={this.props.inputFile}
                        onChangeStartScreen={this.props.onChangeStartScreen}
                        onContinueToTextResult={(documentType, ocrResultsList, pdfPageImages, pdfFile) => {
                            this.handleToTextResult(documentType, ocrResultsList, undefined, pdfPageImages, pdfFile)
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
                        onContinue={textData => void this.handleConfirmTextsAsync(textData)}
                        isSending={this.state.isSending}
                    />
                )
        }
    }
}