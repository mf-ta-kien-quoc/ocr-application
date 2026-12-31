import * as React from "react";
import { FunctionComponent, useState, useEffect, useRef } from "react";
import { 
    DocumentType, ImageSrcType, OcrResultType, OcrResultTypeType, OcrTextsOutputItemType, 
    OcrTextsOutputType, ReceiptType, receiptTypes
} from "./utils";

type ImageScreenProps = {
    imageSrcs: ImageSrcType[],
    ocrResultsList: OcrResultType[][],
}
const ImageScreen: FunctionComponent<ImageScreenProps> = (props) => {
    return (
        <>
            {
                props.imageSrcs.map((imageSrc, imageIndex) => (
                    <ImagePage
                        key={imageIndex}
                        imageSrc={imageSrc}
                        pageNumber={imageIndex + 1}
                        ocrResultsList={props.ocrResultsList}
                    />
                ))
            }
        </>
    );
}

// One page of the document, with its texts highlighted
type ImagePageProps = {
    imageSrc: ImageSrcType,
    pageNumber: number,
    ocrResultsList: OcrResultType[][],
}
const ImagePage: FunctionComponent<ImagePageProps> = (props) => {
    
    const canvasRef = useRef<HTMLCanvasElement>(null);

    useEffect(() => {

        if (!canvasRef.current)
            return;

        const canvas = canvasRef.current;
        canvas.width = props.imageSrc.width;
        canvas.height = props.imageSrc.height;
        canvas.getContext("2d")!.drawImage(props.imageSrc, 0, 0);

    }, [props.imageSrc]);

    // The text of one document can be on different pages
    const polygons = props.ocrResultsList.flat().flatMap(result => 
        result.polygons.filter((polygon, polygonIndex) => result.pageNumbers[polygonIndex] === props.pageNumber)
    );

    return (
        <div className="text-result-page">
            <canvas
                ref={canvasRef}
                className="text-result-image"
            />
            <svg
                className="text-result-overlay"
                viewBox={`0 0 ${props.imageSrc.width} ${props.imageSrc.height}`}
                preserveAspectRatio="xMidYMid meet"
            >
                {
                    polygons.map((polygon, polygonIndex) => (
                        <polygon
                            key={polygonIndex}
                            className="text-result-overlay-polygon"
                            points={polygon.map(corner => `${corner.x},${corner.y}`).join(" ")}
                        />
                    ))
                }
            </svg>
        </div>
    );

}

// Put the declaration of TextScreen outside of TextResult
//  so that it is not remounted everytime a field is edited, thus loses focus
type TextScreenProps = {
    ocrTextsOutput: OcrTextsOutputType,
    valueTypes: Record<string, OcrResultTypeType>,
    updateOcrTextsOutput: (index: number, key: string, newValue: string) => void,
}
const TextScreen: FunctionComponent<TextScreenProps> = (props) => {
    return (
        <div className="text-result-form">
            {
                props.ocrTextsOutput.list.map((item, itemIndex) => (
                    <React.Fragment key={itemIndex}>
                        {
                            Object.keys(item).map((key, keyIndex) => (
                                <div key={keyIndex} className="text-result-row">
                                    <label className="text-result-label">
                                        {translatedFields[key]}
                                    </label>
                                    <Input 
                                        type={props.valueTypes[key]}
                                        ocrTextsOutput={props.ocrTextsOutput}
                                        itemIndex={itemIndex}
                                        keyName={key}
                                        updateOcrTextsOutput={props.updateOcrTextsOutput}
                                    />
                                </div>
                            ))
                        }
                        <hr className="text-result-dividing-line" />
                    </React.Fragment>
                ))

            }
        </div>
    );
}

type InputProps = {
    type: OcrResultTypeType,
    ocrTextsOutput: OcrTextsOutputType,
    itemIndex: number,
    keyName: string,
    updateOcrTextsOutput: (index: number, key: string, newValue: string) => void,
}
const Input: FunctionComponent<InputProps> = (props) => {
    switch (props.type) {
        case "string":
            return (
                <TextInput
                    ocrTextsOutput={props.ocrTextsOutput}
                    itemIndex={props.itemIndex}
                    keyName={props.keyName}
                    updateOcrTextsOutput={props.updateOcrTextsOutput}
                />
            )
        case "number":
            return (
                <NumberInput
                    ocrTextsOutput={props.ocrTextsOutput}
                    itemIndex={props.itemIndex}
                    keyName={props.keyName}
                    updateOcrTextsOutput={props.updateOcrTextsOutput}
                />
            )
        case "Date":
            return (
                <DateInput
                    ocrTextsOutput={props.ocrTextsOutput}
                    itemIndex={props.itemIndex}
                    keyName={props.keyName}
                    updateOcrTextsOutput={props.updateOcrTextsOutput}
                />
            )
        case "ReceiptType":
            return (
                <ReceiptTypeInput
                    ocrTextsOutput={props.ocrTextsOutput}
                    itemIndex={props.itemIndex}
                    keyName={props.keyName}
                    updateOcrTextsOutput={props.updateOcrTextsOutput}
                />
            )
        default:
            return null;

    }
}

type TextInputProps = {
    ocrTextsOutput: OcrTextsOutputType,
    itemIndex: number,
    keyName: string,
    updateOcrTextsOutput: (index: number, key: string, newValue: string) => void,
}
const TextInput: FunctionComponent<TextInputProps> = (props) => {
    return (
        <textarea
            className="text-result-input auto-resize"
            value={props.ocrTextsOutput.list[props.itemIndex][props.keyName]}
            onChange={e => props.updateOcrTextsOutput(props.itemIndex, props.keyName, e.target.value)}
        />
    )
}

type NumberInputProps = {
    ocrTextsOutput: OcrTextsOutputType,
    itemIndex: number,
    keyName: string,
    updateOcrTextsOutput: (index: number, key: string, newValue: string) => void,
}
const NumberInput: FunctionComponent<NumberInputProps> = (props) => {
    return (
        <input
            className="text-result-input"
            type="number"
            value={props.ocrTextsOutput.list[props.itemIndex][props.keyName]}
            onChange={e => props.updateOcrTextsOutput(props.itemIndex, props.keyName, e.target.value)}
        />
    )
}

// TBD: Normalize string Date value first? (So that it becomes one format even when 
//  the value is not changed in edit screen?)
type DateInputProps = {
    ocrTextsOutput: OcrTextsOutputType,
    itemIndex: number,
    keyName: string,
    updateOcrTextsOutput: (index: number, key: string, newValue: string) => void,
}
const DateInput: FunctionComponent<DateInputProps> = (props) => {
    return (
        <input
            className="text-result-input"
            type="date"
            value={props.ocrTextsOutput.list[props.itemIndex][props.keyName]}
            onChange={e => props.updateOcrTextsOutput(props.itemIndex, props.keyName, e.target.value)}
        />
    )
}

const receiptTypeNames: Record<ReceiptType, string> = {
    unknown: "---",
    invoice: "請求書",
    receipt: "領収書",
    deliveryNote: "納品書",
    shippingNotice: "出荷案内書",
}

type ReceiptTypeInputProps = {
    ocrTextsOutput: OcrTextsOutputType,
    itemIndex: number,
    keyName: string,
    updateOcrTextsOutput: (index: number, key: string, newValue: string) => void,
}
const ReceiptTypeInput: FunctionComponent<ReceiptTypeInputProps> = (props) => {
    return (
        <select
            className="text-result-input"
            value={props.ocrTextsOutput.list[props.itemIndex][props.keyName][0]}
            onChange={e => props.updateOcrTextsOutput(props.itemIndex, props.keyName, e.target.value)}
        >
            {
                receiptTypes.map(type => (
                    <option key={type} value={type}>{receiptTypeNames[type]}</option>
                ))
            }
        </select>
    )
}

const translatedFields: Record<string, string> = {
    // Business Card
    "Contact Names": "氏名",
    "Company Names": "会社名",
    "Job Titles": "役職",
    "Departments": "部署",
    "Addresses": "住所",
    "Phone Numbers": "電話",
    "Emails": "メール",

    // Receipt
    "Company Name": "会社名",
    "Total Cost": "金額",
    "Transaction Date": "日付",
    "Receipt Type": "書類",
}

export type TextResultProp = {
    imageSrcs: ImageSrcType[],
    ocrResultsList: OcrResultType[][],
    documentType: DocumentType,
    onReturn: () => void,
    onContinue: (textData: OcrTextsOutputType) => void,
    isSending: boolean,
}

export const TextResult: FunctionComponent<TextResultProp> = (props) => {

    const [isImageScreen, setIsImageScreen] = useState<boolean>(false);
    const [ocrTextsOutput, setOcrTextsOutput] = useState<OcrTextsOutputType>({
        type: "other",
        list: [],
    });

    useEffect(() => {

        const output: OcrTextsOutputType = {
            type: props.documentType,
            list: []
        };

        for (const ocrResults of props.ocrResultsList) {
            const outputItem: OcrTextsOutputItemType = {};
            for (const result of ocrResults) {
                outputItem[result.textKey] = [result.textValues.filter(s => s.trim() !== "").join(";\n")];
            }
            output.list.push(outputItem);
        }

        setOcrTextsOutput(output);

    }, []);

    useEffect(() => {

        if (isImageScreen) return;

        document.querySelectorAll("textarea.auto-resize").forEach(element => {
            const textArea: HTMLTextAreaElement = element as HTMLTextAreaElement;
            textArea.style.height = "auto";
            // Allow textarea to shrink when content is deleted
            textArea.style.height = `${textArea.scrollHeight}px`;
        });

    }, [ocrTextsOutput, isImageScreen]);

    function updateOcrTextsOutput(
        index: number,
        key: string,
        newValue: string,
    ): void {

        const newOutputList = [...ocrTextsOutput.list];
        newOutputList[index][key] = [newValue];
        setOcrTextsOutput({
            type: ocrTextsOutput.type,
            list: newOutputList
        });

    }

    const ReturnButton: FunctionComponent = () => {
        return (
            <button
                onClick={e => props.onReturn()}
                className="text-result-button"
            >
                戻る
            </button>
        )
    }

    const TextButton: FunctionComponent = () => {
        return (
            <button
                onClick={() => setIsImageScreen(false)}
                className="text-result-button"
            >
                テキスト
            </button>
        )
    }

    const ImageButton: FunctionComponent = () => {
        return (
            <button
                onClick={() => setIsImageScreen(true)}
                className="text-result-button"
                disabled={props.imageSrcs.length === 0}
            >
                画像
            </button>
        )
    }

    const ContinueButton: FunctionComponent = () => {
        return (
            <button
                onClick={e => props.onContinue(ocrTextsOutput)}
                className="text-result-button"
                disabled={props.isSending}
            >
                保存
            </button>
        )
    }

    function getValueTypes(): Record<string, OcrResultTypeType> {

        const valueTypes: Record<string, OcrResultTypeType> = {};

        for (const result of props.ocrResultsList[0]) {
            valueTypes[result.textKey] = result.type;
        }

        return valueTypes;

    }

    return (
        <div className="overall-container" style={{ position: "relative" }}>
            {
                props.isSending
                    ? <div className="text-result-loading">保存中...</div>
                    : null
            }
            <div className="text-result-container">
                {
                    isImageScreen
                        ? <ImageScreen
                            imageSrcs={props.imageSrcs}
                            ocrResultsList={props.ocrResultsList}
                        />
                        : <TextScreen
                            ocrTextsOutput={ocrTextsOutput}
                            valueTypes={getValueTypes()}
                            updateOcrTextsOutput={updateOcrTextsOutput}
                        />
                }
            </div>
            <div className="text-result-button-container">
                <ReturnButton />
                {
                    isImageScreen
                        ? <TextButton />
                        : <ImageButton />
                }
                <ContinueButton />
            </div>
        </div>
    );

}