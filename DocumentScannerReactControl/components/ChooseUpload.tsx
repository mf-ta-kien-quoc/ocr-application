import * as React from "react";
import { FunctionComponent, useState, useRef } from "react";
import { OcrResultType, DocumentType } from "./utils";
import { PDFDocument } from "pdf-lib";
import { readGeneralDocumentAsync, readBusinessCardAsync, readReceiptAsync } from "./ocr/documentIntelligence";

export type ChooseUploadProps = {
    onContinueToCamera: () => void,
    onContinueToTextResult: (
        documentType: DocumentType,
        ocrResultsList: OcrResultType[][],
    ) => void,
}

export const ChooseUpload: FunctionComponent<ChooseUploadProps> = (props) => {

    const [isLoading, setIsLoading] = useState<boolean>(false);
    const [isChoosingDocumentType, setIsChoosingDocumentType] = useState<boolean>(false);
    const [documentType, setDocumentType] = useState<DocumentType>("businessCard");
    const [errorMessage, setErrorMessage] = useState<string>("");

    const pdfUploadRef = useRef<HTMLInputElement>(null);

    // TBD: This component is similar to Camera's Loading
    //      => Could be combined into one?
    const Loading: FunctionComponent = () => {
        return (
            <div className="final-result-loading">
                Loading...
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
                        Back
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
                    <div>Choose the type of document:</div>
                    <select
                        value={documentType}
                        onChange={e => setDocumentType(e.target.value as DocumentType)}
                        className="choose-doc-type-notice-select"
                    >
                        <option value="businessCard">Business Card</option>
                        <option value="receipt">Receipt</option>
                    </select>
                </div>
                <div className="choose-doc-type-notice-button-container">
                    <button
                        className="choose-doc-type-notice-button"
                        onClick={e => setIsChoosingDocumentType(false)}
                    >
                        Back
                    </button>
                    <button
                        className="choose-doc-type-notice-button"
                        onClick={e => pdfUploadRef.current?.click()}
                    >
                        Continue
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

        const sizeLimit = 4 * 1024 * 1024; // 4 MB
        const pageLimit = 2;
        const isValidPdf = await checkValidPdf(file, sizeLimit, pageLimit);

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
                console.log(ocrResultsList);
                
                props.onContinueToTextResult(documentType, ocrResultsList);
                setIsLoading(false);
            }
        }
    }

    async function checkValidPdf(file: File, sizeLimit: number, pageLimit: number): Promise<boolean> {
        if (file.size > sizeLimit) {
            setIsLoading(false);
            setErrorMessage("File size is bigger than upload limit");
            return false;
        }

        const arrayBuffer = await file.arrayBuffer();

        let pdf: PDFDocument;
        try {
            pdf = await PDFDocument.load(arrayBuffer);
        } catch (error) {
            setIsLoading(false);
            setErrorMessage("Uploaded file is not a PDF file");
            return false;
        }

        const pageCount = pdf.getPageCount();
        if (pageCount > pageLimit) {
            setIsLoading(false);
            setErrorMessage("File has more pages than upload limit");
            return false;
        }

        return true;
    }

    return (
        <div className="overall-container">
            <div className="choose-upload-container">

                <input
                    type="file"
                    ref={pdfUploadRef}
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
                    Take Photo with Camera
                </button>
                <button
                    className="choose-upload-button"
                    onClick={e => setIsChoosingDocumentType(true)}
                    disabled={isLoading || isChoosingDocumentType}
                >
                    Upload PDF File
                </button>
            </div>
        </div>
    )

}