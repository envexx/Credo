import { paymentContext, validMessage } from "./context.js";

chrome.runtime.onInstalled.addListener(() => chrome.contextMenus.create({
  id: "proofpay-verify", title: "Verify with ProofPay", contexts: ["selection", "link", "page"]
}));
chrome.action.onClicked.addListener((tab) => tab.id && chrome.sidePanel.open({ tabId: tab.id }));
chrome.contextMenus.onClicked.addListener(async (info, tab) => {
  const context = paymentContext(info.selectionText || info.linkUrl || info.pageUrl || "");
  if (!context || !tab?.id) return;
  await chrome.storage.session.set({ paymentContext: { type: "PAYMENT_CONTEXT", ...context } });
  await chrome.sidePanel.open({ tabId: tab.id });
});
chrome.runtime.onMessage.addListener((message, _sender, reply) => {
  if (message?.type !== "GET_PAYMENT_CONTEXT") return;
  chrome.storage.session.get("paymentContext").then(({ paymentContext: value }) => reply(validMessage(value) ? value : null));
  return true;
});
