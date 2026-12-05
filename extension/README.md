# Vest Flow by UMR — tester guide (0.16.1)

An independent Chrome/Edge extension that shows Vest **Premium**, **Deviation**, recorded charts and optional alerts. It uses public market data. No Python, local server, account connection or trading permission is needed.

This is a test build, not a published store release. An overnight tab memory crash has been reported; its cause and long-duration reliability remain unverified. Start with a short, supervised session and one or two markets. This is a testing recommendation, not an enforced market limit.

## Install the test ZIP

1. Use Chrome or Edge version 120 or later. Extract the ZIP into a permanent folder; keep all its files together.
2. Open your browser's Extensions page, enable Developer mode, choose **Load unpacked**, and select the extracted folder containing manifest.json.
3. Pin **Vest Flow by UMR** to the toolbar if useful. Open [Vest](https://next.vestmarkets.com) and choose an instrument. The panel follows that tab's market.
4. Open the panel's Settings and check **0.16.1** at the bottom. You can drag the header or select a light theme under Appearance.

To update an existing unpacked installation, replace the files in its same folder, use **Reload** on its Extensions card, then refresh each Vest tab. Keep the same folder and extension installation to retain saved data. Uninstalling removes the extension's local data.

## Choose the panel size

| View | Width | How to use it |
|---|---:|---|
| Chart | 300px | Prices, deviation, premium, bars and chart; sized to fit roughly inside Vest's right-hand sidebar. |
| Compact | 278px | Both values and status, without the chart. Use the rounded-rectangle button in chart view. |
| Collapsed | 224px | Header only. Use the minus button from either larger view. The live/status dot remains available. |

The collapsed header has separate buttons to reopen Compact or Chart. Every view remains draggable and remembers its selection after reload. Collapsing hides the display; monitoring and enabled alerts continue for the open market, while hidden-chart history requests stop.

## Read the two values

| Value | What it means |
|---|---|
| Premium | Vest's midpoint price minus its published index. Positive means above the index; negative means below it. |
| Deviation | The premium minus its recent weighted average. Positive means a larger premium than that average; negative means a smaller one. |
| Alert distance | How far Deviation must stay from its average before an alert can qualify. The hold time also has to pass. |
| Average premium | The recent learned comparison level, which adapts gradually and softens large jumps. |

All values are in price points. The bars under the two values use independent scales. The chart's faint Price line has its own axis. Use the **?** help beside each value and the chart's timeframe/measure controls for more detail.

The status dot and reading age show whether values are current or retained. During a delay, the last verified values can stay visible in their original colours. Retained values are not live signals and do not generate new alerts.

## Settings and alerts

- **Appearance:** dark/light theme. The header control switches between chart and compact views.
- **Alerts:** Sensitive, Balanced or Selective changes the adaptive alert distance; Hold time controls how long a deviation must persist. Apply saves this market's rules and restarts learning. Discard restores its saved rules.
- **Advanced:** optional minimum distance, average tuning, monitor controls, explanatory help and the affiliate disclosure. Defaults are exploratory, not optimized trading signals.
- Desktop notifications and sound are optional. Use **Test alert** to check them. Browser/Windows notification settings can suppress banners; tab sound needs a click or keypress in that tab first.

With default rules, alerts need about **10 minutes of fresh observations** to learn the average. A worker restart or rule change restarts learning even when a saved chart is available. Each instrument has separate rules, history and pause state; theme and notification preferences are shared.

## What gets recorded

History contains only observations received while monitoring is active. Selecting a longer range does not download missing prices.

| View or action | Behaviour |
|---|---|
| History | Up to 3 days of recorded history; 5-second detail covers the latest hour. |
| Hidden but open Vest tab | Recording and desktop alerts continue; chart updates and tab sound stop until return. |
| Close the last tab for a market | That market stops after roughly 60–90 seconds. |
| Pause monitor | Stops that market's connection. Other open markets are independent. |
| Browser closed, device asleep or offline | No collection during the missing period. Gaps remain empty. |
| Browser/worker restart | Saved chart can return; live alert learning starts again. |

## If it is missing or stops updating

1. Refresh the Vest trading tab. Confirm the extension is enabled and Settings shows the expected version.
2. If the panel is missing, open the extension's toolbar popup and use **Open selected market**.
3. Check Advanced → Monitor status, your connection and your computer clock. Resume the monitor if paused. A closed or unsupported market may have no usable public index.
4. If it remains stuck, reload the extension on the Extensions page and refresh Vest. Avoid uninstalling as a first step because it removes saved data.
5. If the tab becomes slow or crashes, stop the test, disable the extension and report the duration and open markets. Refresh the tab; do not assume the extension or Vest has been identified as the cause.

## Optional referral and privacy

UMR participates in Vest's affiliate program and may earn a commission from referrals. **Affiliate · UMR** copies UMR and opens the Vest affiliate destination when clicked. The footer identifies the referral before you click. The full disclosure is in Advanced → Vest referral and the toolbar popup.

Referrals are optional and are not required to use any monitor feature. Check the current discount, eligible purchases and expiry on Vest before paying; no fixed discount rate is promised. The extension does not apply a code, set referral cookies, replace existing links or open referral sites automatically.

Settings and observed history stay in your browser. The extension reads the market URL and public prices; it does not read credentials, balances, positions, orders or the clipboard. It sends no telemetry to the developer. Direct API requests and clicked external links disclose normal connection metadata to their destinations.

[Website](https://trader-umr.com) · [X / feedback](https://twitter.com/trader_umr) · [Terms](https://trader-umr.com/terms)

## Send useful feedback

Include the following when reporting a problem:

- Extension and browser versions, instrument, chart range/bar size and chart/compact mode.
- Steps to reproduce, expected result and actual result.
- Approximate test duration, number of open Vest tabs and whether the device slept or went offline.
- Status-dot description and reading age; a cropped panel screenshot if helpful.

Remove account details and personal information from screenshots. Never send passwords, wallet details, cookies or browser-profile files.

This build has not established overnight reliability, natural OS notification/audio delivery on every device, or Chrome Web Store approval. Use it as an observational tool, not as an instruction to trade.

## License and artwork

Copyright © 2026 UMR. The code and original price-trace artwork are distributed under the GNU General Public License, version 3 only (GPL-3.0-only). The ZIP includes the full `LICENSE` and third-party artwork information in `NOTICES.md`. The [source repository](https://github.com/umrcodes/vest-flow) includes the build instructions.
