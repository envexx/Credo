import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";
import { spawnSync } from "node:child_process";

export const addressPattern = /^0x[0-9a-fA-F]{40}$/;
export const hashPattern = /^0x[0-9a-fA-F]{64}$/;

export function required(names: string[]) {
  return Object.fromEntries(names.map((name) => {
    const value = process.env[name]?.trim();
    if (!value) throw new Error(`Missing required environment variable: ${name}`);
    return [name, value];
  }));
}

export function checked(value: string, pattern: RegExp, name: string) {
  if (!pattern.test(value)) throw new Error(`Invalid ${name}`);
  return value.toLowerCase();
}

export function writeJson(path: string, value: unknown) {
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, `${JSON.stringify(value, null, 2)}\n`);
}

export function readJson(path: string) {
  return JSON.parse(readFileSync(path, "utf8"));
}

export function forgeCreate(contract: string, rpcUrl: string, privateKey: string, constructorArgs: string[] = [], libraries: string[] = []) {
  const args = ["create", "--root", "contracts", contract, "--rpc-url", rpcUrl, "--private-key", privateKey, "--broadcast", "--json"];
  if (libraries.length) args.push("--libraries", ...libraries);
  if (constructorArgs.length) args.push("--constructor-args", ...constructorArgs);
  const result = spawnSync("forge", args, { encoding: "utf8" });
  if (result.error) throw result.error;
  if (result.status !== 0) throw new Error(result.stderr.trim() || "forge create failed");
  const output = JSON.parse(result.stdout);
  return {
    address: checked(output.deployedTo, addressPattern, "deployed address"),
    txHash: checked(output.transactionHash, hashPattern, "deployment transaction hash"),
  };
}
