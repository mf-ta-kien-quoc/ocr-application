import {
    DocumentAnalysisClient, AzureKeyCredential, FormRecognizerRequestBody,
    AnalyzeResult, AnalyzedDocument
} from "@azure/ai-form-recognizer";
import { OcrResultType, OcrResultTypeType } from "../utils";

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
            textValues: [],
        };

        for (const line of page.lines) {
            if (!line.polygon || !line.content) continue;
            linesResult.polygons.push([...line.polygon]);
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
                    textValues: [],
                };

                ocrResults.push(result);
            }

            if (fields[key]) {
                const fieldObj: any = fields[key]; // eslint-disable-line @typescript-eslint/no-explicit-any
                const array: any[] = fieldObj.values; // eslint-disable-line @typescript-eslint/no-explicit-any

                for (const item of array) {
                    result.polygons.push([...item.boundingRegions[0].polygon]);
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
    for (const pollDocument of pollResult.documents) {
        const ocrResults: OcrResultType[] = [];

        const fields = pollDocument.fields;
        for (const info of fieldInfos) {

            const result: OcrResultType = {
                textKey: info.text,
                type: info.type,
                polygons: [],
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
    // const key = process.env.DI_KEY ?? "";
    // const endpoint = process.env.DI_ENDPOINT ?? "";

    // TBD: Using hardcoded key and endpoint for now
    const key = "<Document Intelligence API Key>";
    const endpoint = "<Document Intelligence API Endpoint>";

    const credential = new AzureKeyCredential(key);
    const client = new DocumentAnalysisClient(endpoint, credential);

    return client;
}