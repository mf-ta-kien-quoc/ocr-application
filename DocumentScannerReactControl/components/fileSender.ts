// Sends one file to Power Apps in chunks. The next chunk only goes out
//  after Power Apps replies to the current one, by copying fileInfo into chunkReceived

const chunkSize = 900000; // Characters. A "Multiple" property holds up to 1,048,576
const replyTimeout = 10000; // Milliseconds
const maxAttempts = 3;

export class FileSender {

    // Values of the PCF outputs
    public fileChunk = "";
    public fileInfo = "";

    private notifyOutputChanged: () => void;

    private base64 = "";
    private extension = "";
    private saveId = "";
    private chunkNumber = 0;
    private attempt = 0;
    private isWaiting = false;
    private timer: number | undefined;
    private onFinish: (() => void) | undefined;

    constructor(notifyOutputChanged: () => void) {
        this.notifyOutputChanged = notifyOutputChanged;
    }

    // An empty base64 means there is no file, so only the texts are saved
    public start(base64: string, extension: string): Promise<void> {
        this.base64 = base64;
        this.extension = extension;
        this.saveId = Date.now().toString();
        this.chunkNumber = base64 ? 1 : 0;
        this.attempt = 1;
        this.send();

        return new Promise(resolve => { this.onFinish = resolve; });
    }

    // Call this in every updateView
    public handleReply(chunkReceived: string): void {
        if (!this.isWaiting || chunkReceived !== this.fileInfo) return;

        this.stopWaiting();
        this.onFinish?.(); // Power Apps has started, so its own layer takes over
        if (this.chunkNumber >= this.getTotal()) {
            this.base64 = ""; // Everything arrived, so free the memory
            return;
        }

        this.chunkNumber += 1;
        this.attempt = 1;
        // Let the current updateView finish first
        this.timer = window.setTimeout(() => this.send(), 0);
    }

    public stopWaiting(): void {
        window.clearTimeout(this.timer);
        this.isWaiting = false;
    }

    private getTotal(): number {
        return Math.ceil(this.base64.length / chunkSize);
    }

    private send(): void {
        this.stopWaiting();

        const start = (this.chunkNumber - 1) * chunkSize;
        this.fileChunk = this.chunkNumber > 0 ? this.base64.slice(start, start + chunkSize) : "";
        this.fileInfo = JSON.stringify({
            saveId: this.saveId,
            number: this.chunkNumber,
            total: this.chunkNumber > 0 ? this.getTotal() : 0,
            size: this.base64.length,
            extension: this.extension,
            attempt: this.attempt, // Makes a resent chunk count as a change
        });

        this.isWaiting = true;
        this.timer = window.setTimeout(() => this.handleNoReply(), replyTimeout);
        this.notifyOutputChanged();
    }

    private handleNoReply(): void {
        if (this.attempt < maxAttempts) {
            this.attempt += 1;
            this.send();
        } else if (this.chunkNumber > 0) {
            // Give up on the file. Number 0 tells Power Apps to save the texts without it
            console.error(`No reply from Power Apps for chunk ${this.chunkNumber}`);
            this.chunkNumber = 0;
            this.attempt = 1;
            this.send();
        } else {
            this.stopWaiting();
            this.onFinish?.();
        }
    }

}

// Blob => base64, without the "data:...;base64," part in front
export function getBase64Async(blob: Blob): Promise<string> {
    return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => {
            const dataUrl = reader.result as string;
            resolve(dataUrl.slice(dataUrl.indexOf(",") + 1));
        };
        reader.onerror = () => reject(new Error("Unable to read the file"));
        reader.readAsDataURL(blob);
    });
}

// JPEG is much smaller than the PNG used for OCR
export function getJpegBlobAsync(image: ImageBitmap): Promise<Blob> {
    const canvas = document.createElement("canvas");
    canvas.width = image.width;
    canvas.height = image.height;
    canvas.getContext("2d")!.drawImage(image, 0, 0);

    return new Promise((resolve, reject) => {
        canvas.toBlob(blob => {
            // Free the canvas memory right away (iPhone keeps it for a while otherwise)
            canvas.width = 0;
            canvas.height = 0;
            if (blob) resolve(blob);
            else reject(new Error("Unable to make a JPEG"));
        }, "image/jpeg", 0.9);
    });
}
