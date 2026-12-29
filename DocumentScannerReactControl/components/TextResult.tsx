import * as React from "react";
import { FunctionComponent, useState, useEffect, useRef } from "react";
import { DocumentType, ImageSrcType, OcrResultType, OcrResultTypeType, OcrTextsOutputItemType, OcrTextsOutputType } from "./utils";

// Put the declration of ImageScreen outside of TextResult
//  so that <canvas> is not unmounted when TextResult rerender
type ImageScreenProps = {
    TextOverlay: FunctionComponent,
    canvasRef: React.RefObject<HTMLCanvasElement>
}
const ImageScreen: FunctionComponent<ImageScreenProps> = ({ TextOverlay, canvasRef }) => {
    return (
        <>
            <canvas
                ref={canvasRef}
                className="text-result-image"
            />
            <TextOverlay />
        </>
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
}

export type TextResultProp = {
    cutImageSrc?: ImageSrcType,
    ocrResultsList: OcrResultType[][],
    documentType: DocumentType,
    onReturn: () => void,
    onContinue: (textData: OcrTextsOutputType) => void,
}

export const TextResult: FunctionComponent<TextResultProp> = (props) => {

    const [isImageScreen, setIsImageScreen] = useState<boolean>(false);
    const [canvasHeightWidth, setCanvasHeightWidth] = useState<{
        width: number,
        height: number
    }>({
        width: 0,
        height: 0,
    });
    const [ocrTextsOutput, setOcrTextsOutput] = useState<OcrTextsOutputType>({
        type: "other",
        list: [],
    });

    const canvasRef = useRef<HTMLCanvasElement>(null);

    useEffect(() => {

        const output: OcrTextsOutputType = {
            type: props.documentType,
            list: []
        };

        for (const ocrResults of props.ocrResultsList) {
            const outputItem: OcrTextsOutputItemType = {};
            for (const result of ocrResults) {
                outputItem[result.textKey] = [result.textValues.join(";\n")];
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

    useEffect(() => {

        if (!props.cutImageSrc)
            return;

        if (!canvasRef.current)
            return;

        // No need to set up image canvas if it is not shown
        if (!isImageScreen)
            return;

        const bitmap = props.cutImageSrc;
        const canvas = canvasRef.current;
        const ctx = canvas.getContext("2d")!;

        canvas.width = bitmap.width;
        canvas.height = bitmap.height;
        ctx.drawImage(bitmap, 0, 0);

        setCanvasHeightWidth({
            width: canvas.width,
            height: canvas.height,
        });

    }, [isImageScreen]);

    const TextOverlay: FunctionComponent = () => {
        return (
            <svg
                className="text-result-overlay"
                viewBox={`0 0 ${canvasHeightWidth.width} ${canvasHeightWidth.height}`}
                preserveAspectRatio="xMidYMid meet"
            >
                {
                    // TBD: Assuming no multi-page result for image for now
                    props.ocrResultsList[0].map((result, resultIndex) =>
                        result.polygons.map((polygon, polygonIndex) => (
                            <polygon
                                key={`${resultIndex}-${polygonIndex}`}
                                className="text-result-overlay-polygon"
                                points={polygon.map(corner => `${corner.x},${corner.y}`).join(" ")}
                            />
                        )
                        ))
                }
            </svg>
        )
    }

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
                disabled={!props.cutImageSrc}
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
        <div className="overall-container">
            <div className="text-result-container">
                {
                    isImageScreen
                        ? <ImageScreen
                            TextOverlay={TextOverlay}
                            canvasRef={canvasRef}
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