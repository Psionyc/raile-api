import { AnchorProvider, Program, Wallet, web3 } from "@coral-xyz/anchor";
import { Connection, clusterApiUrl } from "@solana/web3.js";
import type { Contract } from "../assets/idl";
import IDL from "../assets/idl.json";
import { IProperty } from "../models/Property";

// Program ID from the IDL
export const PROGRAM_ID = "DEkbn1h5NNosc79LRySD8uxPGnQ8qg7YKnS79fmgJeAQ";

// Create a default connection
export const connection = new Connection(clusterApiUrl("devnet"));

// Create a dummy wallet for the provider
const dummyWallet = new Wallet(web3.Keypair.generate());

// Create a default provider
export const defaultProvider: AnchorProvider = new AnchorProvider(
	connection,
	dummyWallet,
	{ commitment: "confirmed" },
);

// Helper function to get the program instance
export const getProgram = (provider?: AnchorProvider): Program<Contract> => {
	return new Program(IDL, provider || defaultProvider) as Program<Contract>;
};

export type PaymentRecord = {
	propertyId: number | string;
	property: IProperty | undefined;
	payer: string;
	amount: number;
	withdrawn: boolean;
	publicKey: string;
};
