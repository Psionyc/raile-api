import Elysia from "elysia";
import { LRUCache } from "lru-cache";
import type { IProperty } from "../models/Property";
import { PaymentRecord } from "../lib/Contract";

type Pubkey = string;

export const propertiesCache = new LRUCache<"all", IProperty[]>({
	max: 1000,
	ttl: 1000 * 60 * 60,
});

export const userPropertiesCache = new LRUCache<Pubkey, IProperty[]>({
	max: 1000,
	ttl: 60 * 60 * 0.5,
});

export const propertyCache = new LRUCache<string, IProperty>({
	max: 1000,
	ttl: 1000 * 60 * 60,
});

export const priceCache = new LRUCache<string, number>({
	max: 1000,
	ttl: 1000 * 60 * 1,
});

export const onchainTransactionCache = new LRUCache<Pubkey, PaymentRecord[]>({
	max: 1000,
	ttl: 1000 * 60 * 0.5,
});

export const CacheProvider = new Elysia({ name: "CacheProvider" }).decorate({
	propertiesCache,
	propertyCache,
	priceCache,
	userPropertiesCache,
	onchainTransactionCache,
});
