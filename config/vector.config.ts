import { ENV } from './env.config';
import { Index } from "@upstash/vector";
import { SemanticCache } from "@upstash/semantic-cache";

export const index = new Index({
    url: ENV.UPSTASH_VECTOR_REST_URL!,
    token: ENV.UPSTASH_VECTOR_REST_TOKEN!
});

//semantic caching
export const semanticCache = new SemanticCache({ index, minProximity: 0.95 });