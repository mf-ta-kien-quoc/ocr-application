import * as React from "react";
import { FunctionComponent, useState, useRef } from "react";
import { OcrResultType, DocumentType, ImageSrcType } from "./utils";
import { PDFDocument } from "pdf-lib";
import { PdfPageImageType, getPdfPageImagesAsync, convertInchesToPixels } from "./ocr/pdfUtils";
import { readGeneralDocumentAsync, readBusinessCardAsync, readReceiptAsync } from "./ocr/documentIntelligence";

const pdfSizeLimitMb = 4;
const pdfSizeLimit = pdfSizeLimitMb * 1024 * 1024;
const pdfPageLimit = 2;

export type ChooseUploadProps = {
    onContinueToCamera: () => void,
    onContinueToTextResult: (
        documentType: DocumentType,
        ocrResultsList: OcrResultType[][],
        pdfPageImages: ImageSrcType[],
        pdfFile: Blob,
    ) => void,
}

export const ChooseUpload: FunctionComponent<ChooseUploadProps> = (props) => {

    const [isLoading, setIsLoading] = useState<boolean>(false);
    const [isChoosingDocumentType, setIsChoosingDocumentType] = useState<boolean>(false);
    const [documentType, setDocumentType] = useState<DocumentType>("businessCard");
    const [errorMessage, setErrorMessage] = useState<string>("");

    const pdfUploadRef = useRef<HTMLInputElement>(null);

    const Loading: FunctionComponent = () => {
        return (
            <div className="final-result-loading">
                読み込み中...
            </div>
        )
    }

    // TBD: This component is similar to FinalResult's ErrorNotice
    //      => Could be combined into one?
    const ErrorNotice: FunctionComponent = () => {
        if (!errorMessage) return null
        return (
            <div className="error-notice-overlay">
                <div className="error-notice-text-area">
                    {errorMessage}
                </div>
                <div className="error-notice-button-container">
                    <button
                        className="error-notice-button"
                        onClick={e => setErrorMessage("")}
                    >
                        戻る
                    </button>
                </div>

            </div>
        )
    }

    // TBD: This component is similar to FinalResult's ChoosingDocumentTypeNotice
    //      => Could be combined into one?
    const ChoosingDocumentTypeNotice: FunctionComponent = () => {
        if (!isChoosingDocumentType) return null
        return (
            <div className="choose-doc-type-notice-overlay">
                <div className="choose-doc-type-notice-text-area">
                    <div>書類の種類を選んでください:</div>
                    <select
                        value={documentType}
                        onChange={e => setDocumentType(e.target.value as DocumentType)}
                        className="choose-doc-type-notice-select"
                    >
                        <option value="businessCard">名刺</option>
                        <option value="receipt">会計帳票</option>
                    </select>
                </div>
                <div className="choose-doc-type-notice-button-container">
                    <button
                        className="choose-doc-type-notice-button"
                        onClick={e => setIsChoosingDocumentType(false)}
                    >
                        戻る
                    </button>
                    <button
                        className="choose-doc-type-notice-button"
                        onClick={e => pdfUploadRef.current?.click()}
                    >
                        次へ
                    </button>
                </div>
            </div>
        )
    }

    async function readPdfDocumentAsync(e: React.ChangeEvent<HTMLInputElement>): Promise<void> {
        const file: File | null = e.target.files ? e.target.files[0] : null
        if (!file) return;

        setIsChoosingDocumentType(false);
        setIsLoading(true);

        const isValidPdf = await checkValidPdf(file, pdfSizeLimit, pdfPageLimit);

        const arrayBuffer = await file.arrayBuffer();

        if (isValidPdf) {
            let ocrResultsOrError;
            switch (documentType) {
                case "businessCard":
                    ocrResultsOrError = await readBusinessCardAsync(arrayBuffer);
                    break;
                case "receipt":
                    ocrResultsOrError = await readReceiptAsync(arrayBuffer);
                    break;
                default:
                    ocrResultsOrError = await readGeneralDocumentAsync(arrayBuffer);
            }

            if (ocrResultsOrError.errorMsg) {
                setErrorMessage(ocrResultsOrError.errorMsg);
                setIsLoading(false);
            } else {
                const ocrResultsList = ocrResultsOrError.ocrResultsList;
                const pageImages = await tryGetPdfPageImagesAsync(arrayBuffer);
                console.log(pageImages);

                props.onContinueToTextResult(
                    documentType, 
                    convertInchesToPixels(ocrResultsList, pageImages),
                    pageImages.map(page => page.image),
                    new Blob([arrayBuffer], { type: "application/pdf" }),
                );
                setIsLoading(false);
            }
        }
    }

    // The texts can still be checked without the images,
    //  so failing to draw them only disables the Image button
    async function tryGetPdfPageImagesAsync(arrayBuffer: ArrayBuffer): Promise<PdfPageImageType[]> {
        try {
            return await getPdfPageImagesAsync(arrayBuffer);
        } catch (error) {
            console.error("Unable to draw PDF pages:", error);
            return [];
        }
    }

    async function checkValidPdf(file: File, sizeLimit: number, pageLimit: number): Promise<boolean> {
        if (file.size > sizeLimit) {
            setIsLoading(false);
            setErrorMessage(`ファイルサイズは${pdfSizeLimitMb}MB以下にしてください`);
            return false;
        }

        const arrayBuffer = await file.arrayBuffer();

        let pdf: PDFDocument;
        try {
            pdf = await PDFDocument.load(arrayBuffer);
        } catch (error) {
            setIsLoading(false);
            setErrorMessage("PDFファイルを選択してください");
            return false;
        }

        const pageCount = pdf.getPageCount();
        if (pageCount > pageLimit) {
            setIsLoading(false);
            setErrorMessage(`PDFは${pdfPageLimit}ページ以内にしてください`);
            return false;
        }

        return true;
    }

    return (
        <div className="overall-container">
            <div className="choose-upload-container version-info-container">

                <input
                    type="file"
                    ref={pdfUploadRef}
                    accept="application/pdf"
                    onChange={e => void readPdfDocumentAsync(e)}
                    style={{ display: "none" }}
                />

                {
                    isLoading
                        ? <Loading />
                        : null
                }

                <ErrorNotice />
                <ChoosingDocumentTypeNotice />
                <button
                    className="choose-upload-button"
                    onClick={props.onContinueToCamera}
                    disabled={isLoading || isChoosingDocumentType}
                >
                    カメラで撮影
                </button>
                <button
                    className="choose-upload-button"
                    onClick={e => setIsChoosingDocumentType(true)}
                    disabled={isLoading || isChoosingDocumentType}
                >
                    PDFファイルをアップロード
                </button>

                <div className="version-info" style={{ color: "white" }}>
                    {`v0.14.13`}
                </div>

            </div>
        </div>
    )

}