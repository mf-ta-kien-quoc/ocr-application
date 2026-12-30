import {
    DocumentAnalysisClient, AzureKeyCredential, FormRecognizerRequestBody,
    AnalyzeResult, AnalyzedDocument
} from "@azure/ai-form-recognizer";
import { OcrResultType, OcrResultTypeType, ReceiptType } from "../utils";
import { getReceiptTypeAsync } from "./openAi";

let docIntApiKey = "";
let docIntApiEndpoint = "";

export function setDocIntApiSettings(
    docIntKey: string,
    docIntEndpoint: string
): void {
    docIntApiKey = docIntKey.trim();
    docIntApiEndpoint = docIntEndpoint.trim();
}

// TBD: Unused for now
export async function readGeneralDocumentAsync(
    document: FormRecognizerRequestBody
): Promise<{ errorMsg?: string, ocrResultsList: OcrResultType[][] }> {
    const ocrResultsList: OcrResultType[][] = [];

    const pollResultOrError = await getPollResultAsync("prebuilt-read", document);

    if (pollResultOrError.errorMsg) {
        return { errorMsg: pollResultOrError.errorMsg, ocrResultsList: ocrResultsList }
    }

    const pollResult = pollResultOrError.pollResult;

    if (!pollResult) return { ocrResultsList: ocrResultsList };
    if (!pollResult.pages) return { ocrResultsList: ocrResultsList };

    for (const page of pollResult.pages) {
        if (!page.lines) continue;

        const ocrResults: OcrResultType[] = [];

        const linesResult: OcrResultType = {
            textKey: "Lines",
            type: "string",
            polygons: [],
            pageNumbers: [],
            textValues: [],
        };

        for (const line of page.lines) {
            if (!line.polygon || !line.content) continue;
            linesResult.polygons.push([...line.polygon]);
            linesResult.pageNumbers.push(page.pageNumber);
            linesResult.textValues.push(line.content);
        }

        ocrResults.push(linesResult);

        ocrResultsList.push(ocrResults);
    }

    return { ocrResultsList: ocrResultsList };
}

export async function readBusinessCardAsync(
    document: FormRecognizerRequestBody
): Promise<{ errorMsg?: string, ocrResultsList: OcrResultType[][] }> {

    // return {
    //     ocrResultsList: [[
    //         {
    //             polygons: [],
    //             type: "string",
    //             textKey: "Contact Names",
    //             textValues: ["John Doe"],
    //         },
    //         {
    //             polygons: [],
    //             type: "string",
    //             textKey: "Company Names",
    //             textValues: ["Dummy Company"],
    //         },
    //         {
    //             polygons: [],
    //             type: "string",
    //             textKey: "Job Titles",
    //             textValues: ["Employee"],
    //         },
    //         {
    //             polygons: [],
    //             type: "string",
    //             textKey: "Departments",
    //             textValues: ["Group A"],
    //         },
    //         {
    //             polygons: [],
    //             type: "string",
    //             textKey: "Addresses",
    //             textValues: ["00, Dummy Street"],
    //         },
    //         {
    //             polygons: [],
    //             type: "string",
    //             textKey: "Phone Numbers",
    //             textValues: ["+0123456789", "+0357912468"],
    //         },
    //         {
    //             polygons: [],
    //             type: "string",
    //             textKey: "Emails",
    //             textValues: ["john.doe@email.tmp"],
    //         },
    //     ]]
    // }

    const ocrResultsList: OcrResultType[][] = [];

    const pollResultOrError = await getPollResultAsync("prebuilt-businessCard", document);

    if (pollResultOrError.errorMsg) {
        return { errorMsg: pollResultOrError.errorMsg, ocrResultsList: ocrResultsList }
    }

    const pollResult = pollResultOrError.pollResult;
    console.log(pollResult);

    if (!pollResult) return { ocrResultsList: ocrResultsList };
    if (!pollResult.documents) return { ocrResultsList: ocrResultsList };

    const fieldsKeyValue: Record<string, string> = {
        ContactNames: "Contact Names",
        CompanyNames: "Company Names",
        JobTitles: "Job Titles",
        Departments: "Departments",
        Addresses: "Addresses",
        WorkPhones: "Phone Numbers",
        MobilePhones: "Phone Numbers",
        OtherPhones: "Phone Numbers",
        Emails: "Emails"
    }
    for (const pollDocument of pollResult.documents) {
        const ocrResults: OcrResultType[] = [];

        const fields = pollDocument.fields;
        for (const key in fieldsKeyValue) {

            // Fields with the same display name are lumped together
            // Example: WorkPhones, MobilePhones and OtherPhones are all "Phone Numbers"
            let result: OcrResultType | null = null;
            for (const prevResult of ocrResults) {
                if (prevResult.textKey === fieldsKeyValue[key]) {
                    result = prevResult;
                    break;
                }
            }
            if (!result) {
                result = {
                    textKey: fieldsKeyValue[key],
                    type: "string",
                    polygons: [],
                    pageNumbers: [],
                    textValues: [],
                };

                ocrResults.push(result);
            }

            if (fields[key]) {
                const fieldObj: any = fields[key]; // eslint-disable-line @typescript-eslint/no-explicit-any
                const array: any[] = fieldObj.values; // eslint-disable-line @typescript-eslint/no-explicit-any

                for (const item of array) {
                    result.polygons.push([...item.boundingRegions[0].polygon]);
                    result.pageNumbers.push(item.boundingRegions[0].pageNumber);
                    result.textValues.push(item.content);
                }
            } else {
                result.textValues.push("");
            }
        }

        ocrResultsList.push(ocrResults);
    }

    return { ocrResultsList: ocrResultsList };
}

export async function readReceiptAsync(
    document: FormRecognizerRequestBody
): Promise<{ errorMsg?: string, ocrResultsList: OcrResultType[][] }> {

    // return {
    //     ocrResultsList: [[
    //         {
    //             polygons: [],
    //             type: "string",
    //             textKey: "Company Name",
    //             textValues: ["Dummy Company"],
    //         },
    //         {
    //             polygons: [],
    //             type: "Date",
    //             textKey: "Transaction Date",
    //             textValues: ["2025-12-24"],
    //         },
    //         {
    //             polygons: [],
    //             type: "number",
    //             textKey: "Total Cost",
    //             textValues: ["20000"],
    //         },
    //     ]]
    // }

    const ocrResultsList: OcrResultType[][] = [];

    const pollResultOrError = await getPollResultAsync("prebuilt-receipt", document);

    if (pollResultOrError.errorMsg) {
        return { errorMsg: pollResultOrError.errorMsg, ocrResultsList: ocrResultsList }
    }

    const pollResult = pollResultOrError.pollResult;
    console.log(pollResult);

    if (!pollResult) return { ocrResultsList: ocrResultsList };
    if (!pollResult.documents) return { ocrResultsList: ocrResultsList };

    const fieldInfos: {
        key: string,
        text: string,
        type: OcrResultTypeType
    }[] = [
            {
                key: "MerchantName",
                text: "Company Name",
                type: "string",
            },
            {
                key: "Total",
                text: "Total Cost",
                type: "number",
            },
            {
                key: "TransactionDate",
                text: "Transaction Date",
                type: "Date",
            }
        ]

    // One OpenAI call per page, all at the same time
    const documentTypes: Record<number, ReceiptType> = {};
    await Promise.all((pollResult.pages ?? []).map(async page => {
        const lines = (page.lines ?? []).map(line => line.content);
        documentTypes[page.pageNumber] = await getReceiptTypeAsync(lines);
    }));

    for (const pollDocument of pollResult.documents) {
        const pageNumber = pollDocument.boundingRegions?.[0]?.pageNumber ?? 1;
        const ocrResults: OcrResultType[] = [
            {
                textKey: "Receipt Type",
                type: "ReceiptType",
                polygons: [],
                pageNumbers: [],
                textValues: [documentTypes[pageNumber] ?? "unknown"],
            }
        ];

        const fields = pollDocument.fields;
        for (const info of fieldInfos) {

            const result: OcrResultType = {
                textKey: info.text,
                type: info.type,
                polygons: [],
                pageNumbers: [],
                textValues: [],
            };

            if (fields[info.key]) {

                const fieldObj: any = fields[info.key]; // eslint-disable-line @typescript-eslint/no-explicit-any

                let value: string;
                if (info.type === "Date") {
                    value = fieldObj.value ? (new Date(fieldObj.value)).toISOString().split('T')[0] : fieldObj.content
                } else {
                    value = fieldObj.value ? String(fieldObj.value) : fieldObj.content
                }

                result.polygons.push([...fieldObj.boundingRegions[0].polygon]);
                result.pageNumbers.push(fieldObj.boundingRegions[0].pageNumber);
                result.textValues.push(value);

            } else {
                result.textValues.push("");
            }

            ocrResults.push(result);
        }

        ocrResultsList.push(ocrResults);
    }

    return { ocrResultsList: ocrResultsList };
}

async function getPollResultAsync(
    modelId: string,
    document: FormRecognizerRequestBody
): Promise<{ errorMsg?: string, pollResult?: AnalyzeResult<AnalyzedDocument> }> {

    if (!docIntApiKey || !docIntApiEndpoint) {
        return { errorMsg: "OCRのAPIキーまたはエンドポイントが設定されていません。" };
    }

    try {

        const client = getClient();
        const poller = await client.beginAnalyzeDocument(modelId, document);

        const pollResult = await poller.pollUntilDone();

        return { pollResult: pollResult }

    } catch (error) {
        console.error("Document Intelligence API Error:", error);
        // if (error instanceof Error) {
        //     if (error.stack) return { errorMsg: `"Document Intelligence API Error: ${error.stack}` }
        //     else return { errorMsg: `"Document Intelligence API Error: ${error.message}` }
        // } else {
        //     return { errorMsg: "Document Intelligence API Error: Something happened!" }
        // }
        return { errorMsg: "書類の読み取り中に問題が発生しました。" }
    }

}

function getClient(): DocumentAnalysisClient {

    const credential = new AzureKeyCredential(docIntApiKey);
    const client = new DocumentAnalysisClient(docIntApiEndpoint, credential);

    return client;
}