import { obligations, proofUrl, submit } from "../api.js";

const status = document.querySelector("#status");
const form = document.querySelector("form");
const select = document.querySelector("#obligation");
const context = await chrome.runtime.sendMessage({ type: "GET_PAYMENT_CONTEXT" });
if (context) {
  try {
    const data = await obligations();
    document.querySelector("#organization").append(new Option(data.organization.name, data.organization.id));
    data.obligations.forEach((item, index) => select.append(new Option(item.label, String(index))));
    document.querySelector("#tx").value = context.txHash;
    if (!data.obligations.length) throw new Error("No open obligation");
    form.hidden = false; status.textContent = "Payment detected. Choose its obligation.";
    form.addEventListener("submit", async (event) => {
      event.preventDefault(); form.querySelector("button").disabled = true;
      try {
        const obligation = data.obligations[Number(select.value)];
        await submit(obligation, { sourceChainKey: context.sourceChainKey, sourceTxHash: context.txHash });
        status.textContent = "Proof submitted."; form.hidden = true;
        const link = document.querySelector("#proof"); link.href = proofUrl(obligation); link.hidden = false;
      } catch (error) { status.textContent = error.message; form.querySelector("button").disabled = false; }
    });
  } catch (error) { status.textContent = error.message === "Unauthorized" ? "Sign in to ProofPay first." : error.message; }
}
