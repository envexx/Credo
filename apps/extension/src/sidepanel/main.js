import { captureUrl } from "../api.js";

const status = document.querySelector("#status");
const setStatus = (message, state = "") => { status.textContent = message; status.dataset.state = state; };
const context = await chrome.runtime.sendMessage({ type: "GET_PAYMENT_CONTEXT" });
if (context) {
  document.querySelector("#tx").textContent = `${context.txHash.slice(0, 10)}…${context.txHash.slice(-8)}`;
  const link = document.querySelector("#capture"); link.href = captureUrl(context); link.hidden = false;
  setStatus("Payment detected. Continue securely in your signed-in ProofPay workspace.", "success");
}
