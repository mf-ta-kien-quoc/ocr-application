import {
    DocumentAnalysisClient, AzureKeyCredential, FormRecognizerRequestBody,
    AnalyzeResult, AnalyzedDocument
} from "@azure/ai-form-recognizer";
import { OcrResultType } from "../utils";
import { error } from "@techstark/opencv-js";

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

    let lineIndex = 1;
    for (const page of pollResult.pages) {
        if (!page.lines) continue;
        for (const line of page.lines) {
            if (!line.polygon || !line.content) continue;
            ocrResults.push({
                polygon: [...line.polygon],
                textKey: `Line ${lineIndex}`,
                textValue: line.content,
            });
            ++lineIndex;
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