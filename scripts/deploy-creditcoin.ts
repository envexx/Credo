import { addressPattern, checked, forgeCreate, readJson, required, writeJson } from "./release-lib.ts";

const names = ["CREDITCOIN_RPC_URL", "CREDITCOIN_DEPLOYER_PRIVATE_KEY", "CREDITCOIN_OWNER_ADDRESS", "CREDITCOIN_REGISTRAR_ADDRESS", "CREDITCOIN_NATIVE_VERIFIER_ADDRESS", "SOURCE_CHAIN_KEY", "CREDITCOIN_ALLOWED_TOKEN_ADDRESS"];
const env = required(names);
const address = (name: string) => checked(env[name], addressPattern, name);
if (!/^\d+$/.test(env.SOURCE_CHAIN_KEY) || BigInt(env.SOURCE_CHAIN_KEY) === 0n) throw new Error("Invalid SOURCE_CHAIN_KEY");
const result = forgeCreate("src/ProofPaySettlement.sol:ProofPaySettlement", env.CREDITCOIN_RPC_URL, env.CREDITCOIN_DEPLOYER_PRIVATE_KEY, [address("CREDITCOIN_OWNER_ADDRESS"), address("CREDITCOIN_REGISTRAR_ADDRESS"), address("CREDITCOIN_NATIVE_VERIFIER_ADDRESS"), env.SOURCE_CHAIN_KEY, address("CREDITCOIN_ALLOWED_TOKEN_ADDRESS")]);
const deployment = readJson("deployments/testnet.json");
deployment.creditcoin = { status: "complete", network: "creditcoin-cc3", ...result };
deployment.status = deployment.source.status === "complete" ? "complete" : "partial";
delete deployment.reason;
writeJson("deployments/testnet.json", deployment);
console.log(JSON.stringify(deployment.creditcoin));
