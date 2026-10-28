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

export type ImageSrcType = string;