# Vest Flow privacy

Version 0.16.1 · 5 December 2026

Vest Flow requests public instrument metadata from `api-gateway.hz.vestmarkets.com` and subscribes to public market data at `ws.hz.vestmarkets.com`. Vest receives connection information such as your IP address. The extension has no developer-operated relay or telemetry. It reads the market identifier from the Vest trading page URL. It does not read account balances, orders, credentials, wallet information or clipboard contents.

| Browser access | How Vest Flow uses it |
| --- | --- |
| Storage | Saves the last selected market, settings, alert state and display preferences locally. IndexedDB holds observed chart history for up to three days, including fine detail for the latest hour. |
| Scripting and Vest trading-page access | Adds the monitor on supported Vest trading tabs and restores it when a tab navigates to a market. |
| Alarms | Checks open market tabs and reconnects interrupted monitoring. |
| Notifications | Shows enabled desktop alerts and user-requested test alerts. |

Use **Pause this market** to stop its connection. Closing its last tab stops monitoring after a short grace period. Other open markets can continue. The popup can briefly connect to the selected market to show its status. Removing the extension deletes its local storage and history.

**Affiliate · UMR** copies the code UMR to the clipboard and opens a referral destination when clicked. UMR may receive a commission. The Advanced panel also offers a copy-only action. A referral is optional. Vest Flow never applies a referral automatically. External links and redirects receive normal connection information under their own policies.

For privacy questions, use the [Trader UMR contact page](https://www.trader-umr.com/contact/). Keep account and wallet information out of public issues.
