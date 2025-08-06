import { Property, type IProperty } from "../models/Property";
import { propertiesCache } from "../providers/cache.provider";

/**
 * Fetches all properties from the database with simple in-memory LRU caching.
 * If the list was cached within the TTL window it is returned directly,
 * otherwise it is fetched from MongoDB, cached, and returned.
 * @param options Options for fetching properties
 */
export async function useProperties(options?: {
	bypassCache?: boolean;
}): Promise<IProperty[]> {
	if (!options?.bypassCache) {
		const cached = propertiesCache.get("all");
		if (cached) return cached;
	}

	try {
		const props = (await Property.find()).map((p) => p.toJSON<IProperty>());
		propertiesCache.set("all", props);
		return props;
	} catch (error) {
		console.error("Error fetching properties:", error);
		throw new Error("Failed to fetch properties");
	}
}
