export type LineType = {
    rho: number,
    theta: number,
};

export type IntersectionType = { 
    id: number, 
    lines: LineType[], 
    coord: CoordType,
};

export type CoordType = {
    x: number,
    y: number,
}

export type ArrayMatType = {
    cols: number,
    rows: number,
    data: number[][],
}

export type OcrResultTypeType = "string" | "number" | "Date" | "ReceiptType"
export type OcrResultType = {
    textKey: string,
    type: OcrResultTypeType,
    polygons: CoordType[][],
    pageNumbers: number[], // Page of each polygon, starting with 1
    textValues: string[],
}

// Types of 会計帳票, in the order shown in the 書類 select
export const receiptTypes = ["unknown", "invoice", "receipt", "deliveryNote", "shippingNotice"] as const;
export type ReceiptType = typeof receiptTypes[number];

export type DocumentType = "businessCard" | "receipt" | "other";

export type OcrTextsOutputItemType = Record<string, string[]>;
export type OcrTextsOutputType = {
    type: DocumentType,
    list: OcrTextsOutputItemType[];
}

export type ImageSrcType = ImageBitmap;

// Async intervals
const asyncIntervals: boolean[] = [];

const runAsyncInterval = async (callback: () => Promise<void>, interval: number, intervalIndex: number) => {
    await callback();
    if (asyncIntervals[intervalIndex]) {
        setTimeout(() => void runAsyncInterval(callback, interval, intervalIndex), interval);
    }
};

export const setAsyncInterval = (callback: () => Promise<void>, interval: number): number => {
    const intervalIndex = asyncIntervals.length;
    asyncIntervals.push(true);
    runAsyncInterval(callback, interval, intervalIndex);
    return intervalIndex;
};

export const clearAsyncInterval = (intervalIndex: number): void => {
    if (asyncIntervals[intervalIndex]) {
        asyncIntervals[intervalIndex] = false;
    }
};

// Calculate distance between 2 points
export function dist(start: CoordType, end: CoordType): number {
    return Math.sqrt((start.x - end.x) * (start.x - end.x) + (start.y - end.y) * (start.y - end.y));
}