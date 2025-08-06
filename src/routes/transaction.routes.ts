import Elysia, { t } from "elysia";
import bs58 from "bs58";
import {
	Transaction,
	TransactionType,
	TTransaction,
	TTransactions,
} from "../models/Transaction";
import { ErrorResponse, SuccessResponse, TResponse } from "../shcemas/_helpers";
import { useProperty } from "../hooks/useProperty";
import { connection, contractProgram } from "../lib/Contract";
import { BN } from "@coral-xyz/anchor";
import { LAMPORTS_PER_SOL, PublicKey } from "@solana/web3.js";
import { useProperties } from "../hooks/useProperties";
import { CacheProvider } from "../providers/cache.provider";

// Helper function to convert number to little-endian bytes
function toLittleEndianBytes(num: number, byteLength: number): Buffer {
	const buffer = Buffer.alloc(byteLength);
	buffer.writeUInt32LE(num, 0);
	return buffer;
}

export const TransactionRoutes = new Elysia({
	name: "TransactionRoutes",
	prefix: "/transaction",
})
	.use(CacheProvider)
	.get(
		"/user/:pubkey",
		async ({ params: { pubkey } }) => {
			return SuccessResponse(
				(
					await Transaction.find({
						pubkey,
					})
				).map((t) => t.toJSON()),
			);
		},
		{
			response: TResponse(TTransactions),
		},
	)
	.get(
		"/property/:id",
		async ({ params: { id } }) => {
			return SuccessResponse(
				(
					await Transaction.find({
						propertyId: id,
					})
				).map((t) => t.toJSON()),
			);
		},
		{
			response: TResponse(TTransactions),
		},
	)
	.post(
		"/tx/:propertyId",
		async ({ body, params, onchainTransactionCache, userPropertiesCache }) => {
			const property = await useProperty(params.propertyId);

			if (property == null) {
				return ErrorResponse({
					message: "Failed to find property",
				});
			}

			const tx = await contractProgram.methods
				.fundProperty(
					new BN(property.number),
					new BN(body.amount * LAMPORTS_PER_SOL),
				)
				.accounts({
					payer: new PublicKey(body.pubkey),
				})
				.transaction();

			tx.recentBlockhash = (await connection.getLatestBlockhash()).blockhash;
			tx.feePayer = new PublicKey(body.pubkey);
			const serializedTx = tx
				.serialize({ requireAllSignatures: false })
				.toString("base64");

			onchainTransactionCache.delete(body.pubkey);
			userPropertiesCache.delete(body.pubkey);

			return SuccessResponse(serializedTx);
		},
		{
			body: t.Object({
				pubkey: t.String(),
				amount: t.Number({ exclusiveMinimum: 0 }),
			}),
			response: TResponse(t.String()),
		},
	)
	.get("/txs/all", async () => {
		// Convert propertyNumber to little-endian bytes for memcmp filter

		const paymentRecords = await contractProgram.account.paymentRecord.all();

		const result = paymentRecords.map(({ publicKey, account }) => ({
			publicKey: publicKey.toBase58(),
			payer: account.payer.toBase58(),
			amount: account.amount.toString(),
			withdrawn: account.withdrawn,
			propertyId: account.propertyId.toString(),
		}));

		return SuccessResponse(result);
	})
	.get(
		"/txs/property/:pid",
		async ({ params: { pid } }) => {
			// Convert propertyNumber to little-endian bytes for memcmp filter
			const propertyIdBytes = toLittleEndianBytes(pid, 4);

			const paymentRecords = await contractProgram.account.paymentRecord.all([
				{
					memcmp: {
						offset: 8, // skip the 8-byte Anchor discriminator
						bytes: bs58.encode(propertyIdBytes),
					},
				},
			]);

			const result = paymentRecords.map(({ publicKey, account }) => ({
				publicKey: publicKey.toBase58(),
				payer: account.payer.toBase58(),
				amount: account.amount.toString(),
				withdrawn: account.withdrawn,
				propertyId: account.propertyId.toString(),
			}));

			return SuccessResponse(result);
		},
		{
			params: t.Object({
				pid: t.Number(),
			}),
		},
	)
	.get(
		"/txs/user/:pubkey",
		async ({ params: { pubkey }, onchainTransactionCache }) => {
			// const cachedTransactions = onchainTransactionCache.get(pubkey);
			// if (cachedTransactions) return SuccessResponse(cachedTransactions);

			// Convert propertyNumber to little-endian bytes for memcmp filter

			const paymentRecords = await contractProgram.account.paymentRecord.all([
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

			console.log(properties);
			console.log(paymentRecords);

			const result = paymentRecords
				.map(({ publicKey, account }) => ({
					publicKey: publicKey.toBase58(),
					payer: account.payer.toBase58(),
					amount: Number(account.amount),
					withdrawn: account.withdrawn,
					propertyId: account.propertyId,
					property: properties.find((p) => p.number === account.propertyId),
				}))
				.filter((t) => t.property !== null && t.property !== undefined);
			// onchainTransactionCache.set(pubkey, result);

			return SuccessResponse(result);
		},
	)
	.post(
		"/fund/:propertyId",
		async ({ body, params: { propertyId }, set }) => {
			const property = await useProperty(propertyId);

			if (property == null) {
				set.status = 404;
				return ErrorResponse({
					message: "Failed to find property",
				});
			}

			const { pubkey, amount } = body;
			const transaction = await Transaction.create({
				propertyId: property.id,
				propertyNum: property.number,
				type: TransactionType.FUND,
				txHash: pubkey,
				amount,
			});

			return SuccessResponse(transaction);
		},
		{
			body: t.Object({
				pubkey: t.String(),
				amount: t.Number({ exclusiveMinimum: 0 }),
				txHash: t.String({ minLength: 25 }),
			}),
			response: TResponse(TTransaction),
		},
	);
