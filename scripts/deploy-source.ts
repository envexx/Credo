import { addressPattern, checked, forgeCreate, readJson, required, writeJson } from "./release-lib.ts";

const env = required(["SOURCE_RPC_URL", "SOURCE_DEPLOYER_PRIVATE_KEY", "SOURCE_USDC_ADDRESS"]);
const result = forgeCreate("src/BatchPay.sol:BatchPay", env.SOURCE_RPC_URL, env.SOURCE_DEPLOYER_PRIVATE_KEY, [checked(env.SOURCE_USDC_ADDRESS, addressPattern, "SOURCE_USDC_ADDRESS")]);
const deployment = readJson("deployments/testnet.json");
deployment.source = { status: "complete", network: "ethereum-sepolia", ...result };
deployment.status = deployment.creditcoin.status === "complete" ? "complete" : "partial";
delete deployment.reason;
writeJson("deployments/testnet.json", deployment);
console.log(JSON.stringify(deployment.source));
