import {
    DocumentAnalysisClient, AzureKeyCredential, FormRecognizerRequestBody,
    AnalyzeResult, AnalyzedDocument
} from "@azure/ai-form-recognizer";
import { OcrResultType } from "../opencv/utils";

// TBD: Catch API error and notify user via app notification or something
export async function readDocumentImage(document: FormRecognizerRequestBody): Promise<OcrResultType[]> {
    let ocrResults: OcrResultType[] = [];
    let pollResult: AnalyzeResult<AnalyzedDocument> | null = null;

    try {
        
        const client = getClient();
        const poller = await client.beginAnalyzeDocument("prebuilt-read", document);

        pollResult = await poller.pollUntilDone();
        console.log("Result:", pollResult);

    } catch (error) {
        console.error("Document Intelligence API Error:", error);
    }

    if (!pollResult) return ocrResults;
    if (!pollResult.pages) return ocrResults;

    for (const page of pollResult.pages) {
        if (!page.lines) continue;
        for (const line of page.lines) {
            if (!line.polygon || !line.content) continue;
            ocrResults.push({
                position: [...line.polygon],
                line: line.content,
            });
        }
    }

    return ocrResults;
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