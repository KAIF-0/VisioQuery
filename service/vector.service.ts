import type { Index } from '@upstash/vector';
import { index } from './../config/vector.config';
import type { IndexData, ImageMetaData } from '../types/metaData.types';

class VectorService {
    private index: Index;
    private readonly NAMESPACE = 'image-vision-query';
    private readonly BATCH_SIZE = 100;

    constructor(index: Index) {
        this.index = index;
    }

    async upsertImageMetaData(indexData: IndexData[]): Promise<void> {
        for (let i = 0; i < indexData.length; i += this.BATCH_SIZE) {
            const batch = indexData.slice(i, i + this.BATCH_SIZE);
            await this.index.upsert(batch, {
                namespace: this.NAMESPACE
            });
        }
    }

    async querySimilarImages(topK: number = 5, query: string): Promise<ImageMetaData[]> {
        const relevantData = await this.index.query({
            data: query,
            topK,
            includeData: true,
            includeMetadata: true,
        }, {
            namespace: this.NAMESPACE
        });
        
        const results: ImageMetaData[] = relevantData
            .filter(result => result.metadata)
            .map(result => result.metadata as ImageMetaData);
        
        return results;
    }
}

export const vectorService = new VectorService(index);