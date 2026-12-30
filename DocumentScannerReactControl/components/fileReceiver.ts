// Receives one file from Power Apps in chunks, the opposite of fileSender.ts.
//  Power Apps only sends the next chunk after inputChunkReceived shows the current one
//
// inputFileChunk looks like: uploadId|number|total|base64
// Every chunk except the last must have a length divisible by 4, so it can be decoded on its own

export class FileReceiver {

    // Value of the PCF output
    public chunkReceived = "";
    // Only set after the last chunk arrives
    public file: Blob | undefined;

    private notifyOutputChanged: () => void;

    private uploadId = "";
    private chunkNumber = 0;
    private chunks: Uint8Array<ArrayBuffer>[] = [];

    constructor(notifyOutputChanged: () => void) {
        this.notifyOutputChanged = notifyOutputChanged;
    }

    // Call this in every updateView
    public handleChunk(fileChunk: string): void {
        const [uploadId, number, total] = fileChunk.slice(0, 100).split("|");
        if (!uploadId || !number || !total) return;

        // Chunk 1 of another file => start over
        if (number === "1" && uploadId !== this.uploadId) {
            this.uploadId = uploadId;
            this.chunkNumber = 0;
            this.chunks = [];
            this.file = undefined;
        }

        // Skip a chunk that was already received
        if (uploadId !== this.uploadId || Number(number) !== this.chunkNumber + 1) return;

        const info = `${uploadId}|${number}`;
        this.chunks.push(getBytes(fileChunk.slice(`${info}|${total}|`.length)));
        this.chunkNumber += 1;

        if (this.chunkNumber >= Number(total)) {
            this.file = new Blob(this.chunks, { type: "application/pdf" });
            this.chunks = []; // Everything arrived, so free the memory
        }

        this.chunkReceived = info;
        // Let the current updateView finish first
        window.setTimeout(() => this.notifyOutputChanged(), 0);
    }

    // Call this when Attachments is empty
    public clearFile(): void {
        this.file = undefined;
    }

}

// base64 => bytes
function getBytes(base64: string): Uint8Array<ArrayBuffer> {
    const text = atob(base64);
    const bytes = new Uint8Array(text.length);
    for (let i = 0; i < text.length; ++i) {
        bytes[i] = text.charCodeAt(i);
    }
    return bytes;
}
