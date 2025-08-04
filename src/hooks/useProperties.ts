import { Property, type IProperty } from "../models/Property";
import { propertiesCache } from "../providers/cache.provider";

/**
 * Fetches all properties from the database with simple in-memory LRU caching.
 * If the list was cached within the TTL window it is returned directly,
 * otherwise it is fetched from MongoDB, cached, and returned.
 */
export async function useProperties(): Promise<IProperty[]> {
    const cached = propertiesCache.get("all");
    if (cached) return cached;

    const props = (await Property.find()).map((p) => p.toJSON());
    propertiesCache.set("all", props);
    return props;
}