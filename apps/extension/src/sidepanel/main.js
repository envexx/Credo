import { obligations, proofUrl, submit } from "../api.js";

const status = document.querySelector("#status");
const form = document.querySelector("form");
const select = document.querySelector("#obligation");
const button = form.querySelector("button");
const setStatus = (message, state = "") => { status.textContent = message; status.dataset.state = state; };
const context = await chrome.runtime.sendMessage({ type: "GET_PAYMENT_CONTEXT" });
if (context) {
  try {
    const data = await obligations();
    document.querySelector("#organization").append(new Option(data.organization.name, data.organization.id));
    data.obligations.forEach((item, index) => select.append(new Option(item.label, String(index))));
    document.querySelector("#tx").value = context.txHash;
    if (!data.obligations.length) throw new Error("No open obligation");
    form.hidden = false; setStatus("Payment detected. Choose its obligation.", "success");
    form.addEventListener("submit", async (event) => {
      event.preventDefault(); button.disabled = true; button.querySelector("span").textContent = "Submitting proof…";
      try {
        const obligation = data.obligations[Number(select.value)];
        await submit(obligation, { sourceChainKey: context.sourceChainKey, sourceTxHash: context.txHash });
        setStatus("Proof submitted to the verification queue.", "success"); form.hidden = true;
        const link = document.querySelector("#proof"); link.href = proofUrl(obligation); link.hidden = false;
      } catch (error) { setStatus(error.message, "error"); button.disabled = false; button.querySelector("span").textContent = "Submit proof"; }
    });
  } catch (error) { setStatus(error.message === "Unauthorized" ? "Sign in to ProofPay first." : error.message, "error"); }
}
