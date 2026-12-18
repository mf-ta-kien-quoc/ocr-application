import {
    DocumentAnalysisClient, AzureKeyCredential, FormRecognizerRequestBody,
    AnalyzeResult, AnalyzedDocument
} from "@azure/ai-form-recognizer";
import { OcrResultType } from "../utils";

export async function readGeneralDocumentAsync(
    document: FormRecognizerRequestBody
): Promise<{ errorMsg?: string, ocrResults: OcrResultType[] }> {
    const ocrResults: OcrResultType[] = [];

    const pollResultOrError = await getPollResultAsync("prebuilt-read", document);

    if (pollResultOrError.errorMsg) {
        return { errorMsg: pollResultOrError.errorMsg, ocrResults: ocrResults }
    }

    const pollResult = pollResultOrError.pollResult;

    if (!pollResult) return { ocrResults: ocrResults };
    if (!pollResult.pages) return { ocrResults: ocrResults };

    for (const page of pollResult.pages) {
        if (!page.lines) continue;

        const linesResult: OcrResultType = {
            textKey: "Lines",
            polygons: [],
            textValues: [],
        };

        for (const line of page.lines) {
            if (!line.polygon || !line.content) continue;
            linesResult.polygons.push([...line.polygon]);
            linesResult.textValues.push(line.content);
        }

        ocrResults.push(linesResult);
    }

    return { ocrResults: ocrResults };
}

export async function readBusinessCardAsync(
    document: FormRecognizerRequestBody
): Promise<{ errorMsg?: string, ocrResults: OcrResultType[] }> {
    const ocrResults: OcrResultType[] = [];

    const pollResultOrError = await getPollResultAsync("prebuilt-businessCard", document);

    if (pollResultOrError.errorMsg) {
        return { errorMsg: pollResultOrError.errorMsg, ocrResults: ocrResults }
    }

    const pollResult = pollResultOrError.pollResult;
    console.log(pollResult);

    if (!pollResult) return { ocrResults: ocrResults };
    if (!pollResult.documents) return { ocrResults: ocrResults };

    const fieldsKeyValue: Record<string, string> = {
        ContactNames: "Contact Names",
        CompanyNames: "Company Names",
        JobTitles: "Job Titles",
        Departments: "Departments",
        Addresses: "Addresses",
        WorkPhones: "Work Phones",
        MobilePhones: "Mobile Phones",
        OtherPhones: "Other Phones",
        Emails: "Emails"
    }
    for (const pollDocument of pollResult.documents) {
        const fields = pollDocument.fields;
        for (const key in fieldsKeyValue) {

            const result: OcrResultType = {
                textKey: fieldsKeyValue[key],
                polygons: [],
                textValues: [],
            };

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

            ocrResults.push(result);
        }
    }

    return { ocrResults: ocrResults };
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
        if (error instanceof Error) {
            if (error.stack) return { errorMsg: `"Document Intelligence API Error: ${error.stack}` }
            else return { errorMsg: `"Document Intelligence API Error: ${error.message}` }
        } else {
            return { errorMsg: "Document Intelligence API Error: Something happened!" }
        }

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