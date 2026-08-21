import { addressPattern, checked, forgeCreate, hashPattern, readJson, required, writeJson } from "./release-lib.ts";

const names = ["CREDITCOIN_RPC_URL", "CREDITCOIN_DEPLOYER_PRIVATE_KEY", "CREDITCOIN_OWNER_ADDRESS", "CREDITCOIN_REGISTRAR_ADDRESS", "CREDITCOIN_NATIVE_VERIFIER_ADDRESS", "SOURCE_CHAIN_KEY", "CREDITCOIN_ALLOWED_TOKEN_ADDRESS"];
const env = required(names);
const address = (name: string) => checked(env[name], addressPattern, name);
if (!/^\d+$/.test(env.SOURCE_CHAIN_KEY) || BigInt(env.SOURCE_CHAIN_KEY) === 0n) throw new Error("Invalid SOURCE_CHAIN_KEY");
const decoderName = "@gluwa/usc-contracts/contracts/decoding/EvmV1Decoder.sol:EvmV1Decoder";
const decoder = process.env.CREDITCOIN_DECODER_ADDRESS && process.env.CREDITCOIN_DECODER_TX_HASH
  ? { address: checked(process.env.CREDITCOIN_DECODER_ADDRESS, addressPattern, "CREDITCOIN_DECODER_ADDRESS"), txHash: checked(process.env.CREDITCOIN_DECODER_TX_HASH, hashPattern, "CREDITCOIN_DECODER_TX_HASH") }
  : forgeCreate(decoderName, env.CREDITCOIN_RPC_URL, env.CREDITCOIN_DEPLOYER_PRIVATE_KEY);
const result = forgeCreate("src/ProofPaySettlement.sol:ProofPaySettlement", env.CREDITCOIN_RPC_URL, env.CREDITCOIN_DEPLOYER_PRIVATE_KEY, [address("CREDITCOIN_OWNER_ADDRESS"), address("CREDITCOIN_REGISTRAR_ADDRESS"), address("CREDITCOIN_NATIVE_VERIFIER_ADDRESS"), env.SOURCE_CHAIN_KEY, address("CREDITCOIN_ALLOWED_TOKEN_ADDRESS")], [`${decoderName}:${decoder.address}`]);
const deployment = readJson("deployments/testnet.json");
deployment.creditcoin = { status: "complete", network: "creditcoin-cc3", decoder, ...result };
deployment.status = deployment.source.status === "complete" ? "complete" : "partial";
delete deployment.reason;
writeJson("deployments/testnet.json", deployment);
console.log(JSON.stringify(deployment.creditcoin));
