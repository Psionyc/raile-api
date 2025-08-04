import Elysia from "elysia";
import { IProperties, IProperty, Property, TProperties, TProperty } from "../models/Property";
import { ErrorResponse, SuccessResponse, TResponse } from "../shcemas/_helpers";
import { CacheProvider } from "../providers/cache.provider";
import { useProperty } from "../hooks/useProperty";
import { getProgram } from "../lib/Contract";
import { useProperties } from "../hooks/useProperties";

export const PropertyRoutes = new Elysia({
	name: "PropertyRoutes",
	prefix: "/property",
})
	.use(CacheProvider)
	.get(
		"/",
		async ({ propertiesCache }) => {
			const cachedProperties = propertiesCache.get("all");
			if (cachedProperties) return SuccessResponse(cachedProperties);

			const properties = await Property.find().select(
				"name stars price location images _id amountRaised",
			);

			const result = properties.map((p) => p.toJSON());
			propertiesCache.set("all", result);

			return SuccessResponse(result);
		},
		{
			response: TResponse(TProperties),
		},
	)
	.get(
		"/:id",
		async ({ params, set }) => {
			const property = await useProperty(params.id);

			if (property == null) {
				set.status = 404;
				return ErrorResponse({
					message: "Failed to find property",
				});
			}

			return SuccessResponse(property);
		},
		{
			response: TResponse(TProperty),
		},
	)
	.post(
		"/",
		async ({ body, propertiesCache }) => {
			const properties = await Property.create(body);
			propertiesCache.clear();
			const result = properties.map((p) => p.toJSON());

			return SuccessResponse(result);
		},
		{
			response: TResponse(TProperties),
			body: TProperties,
		},
	)
	.get("/user/:pubkey", async ({ params: { pubkey } , userPropertiesCache}) => {

		const cachedProperties = userPropertiesCache.get(pubkey);
		if (cachedProperties) return SuccessResponse(cachedProperties);

		const program = getProgram();

		// Convert propertyNumber to little-endian bytes for memcmp filter

		const paymentRecords = await program.account.paymentRecord.all([
			{
				memcmp: {
					offset: 8 + 4, // skip 8-byte discriminator + 4 bytes for property_id (u32)
					bytes: pubkey,
				},
			},
		]);

		const properties = await useProperties();

		if (!properties)
			return ErrorResponse({ message: "Failed to find properties" });

		const result : IProperty[] = paymentRecords
			.map(({ account }) => properties.find((p) => p.number === account.propertyId))
			.filter((property): property is IProperty => property !== undefined);


		userPropertiesCache.set(pubkey, result);
		

		return SuccessResponse(result);
	});
