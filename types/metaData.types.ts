export interface ImageMetaData {
    imageUrl: string;
    tags?: string[];
    [key: string]: any;
}

export interface ImageData { 
    ocrText: string;
    description: string;
}

export interface IndexData {
    id: string;
    data: string;
    metadata: ImageMetaData;
}

export interface ProcessingStatus {
    current: number;
    total: number;
    status: 'idle' | 'processing' | 'completed' | 'error';
    message?: string;
}