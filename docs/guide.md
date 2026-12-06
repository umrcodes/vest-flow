# Using Vest Flow

Source: [Vest Flow on Trader UMR](https://www.trader-umr.com/products/vest-flow/). The screenshots and both trading diagrams below come from that walkthrough. The panel captures show version 0.16.0 on 11 November 2026. Vest has since renamed the market from NQ-PERP to NAS100-PERP.

[Install the beta](#install-and-update) · [Read the chart](#read-the-chart) · [Use deviation in a trade](#use-deviation-in-a-trade) · [Switch views](#switch-views) · [Set up alerts](#alerts-and-recorded-history)

## Read the chart

<img src="images/chart.png" width="377" alt="Annotated NQ-PERP chart at 06:59 New York time, with a positive premium and negative deviation. The six numbered controls and readings are explained below." />

| Number | What to look at | How to read it |
| --- | --- | --- |
| 1 | Premium | Vest Flow takes the midpoint between the best bid and ask and subtracts Vest’s published index. Here the midpoint is **9.63 points above** the index. |
| 2 | Deviation | Subtract the recent weighted average premium from the current premium. Here **+9.63 − (+17.37) = −7.74 points**. The market still trades above its index, but the gap is smaller than usual. |
| 3 | Deviation candles | Read the candles against the **right** scale. The dashed yellow line marks zero, where the premium equals its recent average. |
| 4 | Price line | The blue line tracks the Vest market price. Read it against the **left** scale. |
| 5 | Automatic alert distance | The panel calculated **±7.76 points** from recent premium swings and the alert settings in this capture. The distance changes as those inputs change. |
| 6 | Alert history | Select the bell to review earlier alerts for this market. |

At 06:59 New York time, someone considering a short could check the bid to see what price they could actually sell at. The panel shows the midpoint. The headline readings and latest candle refresh at different times, so their values can differ slightly.

## Use deviation in a trade

In the original walkthrough, UMR starts paying attention at deviations of **−12 or +12 points** on the Nasdaq market. That’s a personal reference for this instrument. The automatic alert distance is calculated separately. UMR hasn’t measured a standalone return from trading these readings.

| Your existing plan | Premium below its recent average | Premium above its recent average |
| --- | --- | --- |
| Planning a long | The relative price may be more attractive. Check the ask. | Check whether buying here would mean chasing the premium. |
| Planning a short | Check the bid before selling at a depressed premium. | The relative price may be more attractive. Check the bid. |
| Holding a long | Follow the planned stop and size limits. | Check whether the bid meets a planned profit target. |
| Holding a short | Check whether the ask meets a planned profit target. | Follow the planned stop and size limits. |

Once in a trade, compare the **premium now with the premium at entry**. All else equal, a rising premium helps a long and a falling premium helps a short. The index move, actual fills, spread, fees and slippage also affect the result. Deviation can fall as the average catches up, even if the premium stays high.

If your plan includes adding or trimming, a below-average premium may suit a planned long add or a partial short cover. An above-average premium may suit a planned short add or taking partial profits on a long. During warm-up or when readings are stale, wait for fresh observations before using deviation for a new entry. Manage open positions under the existing risk plan.

### Entry and exit reference

![Illustrated decision table for planned long and short entries and existing positions, with an illustrative Nasdaq premium example.](images/decision-table.webp)

### Walk through a decision

![Flowchart starting with a setup, a defined stop, fresh data and completed warm-up, then branching by planned entry or existing position.](images/trading-flowchart.webp)

For how Vest handles an order at the prices available, see [Vest’s order documentation](https://docs.vestmarkets.com/trading/order-types).

## Switch views

Drag the panel by its name to move it beside your chart or order ticket. Vest Flow remembers the position and view.

**Chart · 300 px wide.** Use the full chart above to see how the gap developed. Select the rounded rectangle in its header to switch to Compact.

**Compact · 278 px wide.** Keep the readings visible while freeing space for the order ticket. Here deviation is −7.62 points and premium is +9.75.

<img src="images/compact.png" width="324" alt="Compact panel with numbered arrows pointing to the minus button and the age of the market reading." />

1. Select the minus button at the far right to collapse the panel. The chart header has the same button.
2. Check the age beside the instrument to see how long ago the displayed reading arrived.

**Collapsed · 224 px wide.** Only the header stays on screen. Recording and enabled alerts continue for the open market.

<img src="images/collapsed.png" width="240" alt="Collapsed header with numbered arrows for feed status, Restore Compact and Restore Chart." />

1. Select the status dot to check the connection and market being monitored.
2. Select the rounded rectangle to restore Compact.
3. Select the chart icon to restore Chart.

## Alerts and recorded history

Open **Settings** using the sliders in Chart or Compact. Choose the chart’s history range, bar size, measure and theme. For alerts, choose **Sensitive**, **Balanced** or **Selective**, then set how long a deviation must persist. Enable desktop notifications or sound if desired. The bell in the header opens the market’s alert history.

Leave a Vest market tab open for about **10 minutes of fresh observations** while the default alert rules learn the average. A worker restart or rule change starts alert learning again. Each instrument keeps its own history, rules and pause state. Theme and notification preferences apply across markets.

Vest Flow keeps up to three days of observations, with five-second detail for the latest hour. The chart builds from the time monitoring starts. A background market tab can keep recording. Closing the last market tab stops monitoring after a short grace period. Browser closure, sleep and connection loss leave gaps in the record.

## Why compare with Vest’s index?

UMR originally compared Vest’s Nasdaq market with the NQ futures feed from a Sierra Chart Denali connection. In UMR’s experience, Vest’s Nasdaq index tracked that feed closely. The futures feed couldn’t be redistributed in the extension, so Vest Flow uses each instrument’s own published Vest index. You can see which market is being monitored from the status dot.

## Install and update

1. Download the Chrome ZIP from the [0.16.1 beta release](https://github.com/umrcodes/vest-flow/releases/tag/v0.16.1) and extract it into a permanent folder.
2. In Chrome or Edge 120 or newer, open `chrome://extensions` or `edge://extensions` and enable **Developer mode**.
3. Choose **Load unpacked** and select the folder containing `manifest.json`. If installing from a clone, select `extension/`.
4. Refresh an open Vest market tab, or choose **Open** in the extension’s toolbar popup. Select your instrument, open the panel’s **Settings** and scroll to the bottom to check the version. For this release it should read **0.16.1**.

<img src="images/settings.webp" width="300" alt="Settings panel showing the version number at the bottom. This earlier screenshot reads 0.16.0." />

**Updating in place** keeps your local history. Extract the new ZIP into the same folder, replace the old files, click **Reload** on the extension card and refresh the Vest tabs. Uninstalling removes the extension’s local history.

## Privacy and troubleshooting

Vest Flow reads public market prices from Vest. It requires no Vest login or trading permission. Settings and recorded history stay in the browser, and the extension sends no telemetry to UMR. The optional **Affiliate · UMR** link copies the referral code and opens Vest when clicked. UMR may earn a commission if you use it. [Privacy statement](../PRIVACY.md)

For a missing panel, gaps in the chart or overnight monitoring issues, start with the [tester guide and recovery steps](../extension/README.md). When [reporting an issue](https://github.com/umrcodes/vest-flow/issues), include the browser and extension versions, instrument, chart settings and what happened. Mention any sleep or connection interruption and remove account details from screenshots.
