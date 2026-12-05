# Vest Flow by UMR

Vest Flow is a read-only Chrome and Edge extension for Vest Markets. It plots the difference between the market midpoint and its index, shows how far that difference is from its recent average, and can alert on sustained deviations. It uses Vest’s public market feeds directly. Settings and recorded history stay in the browser.

<img src="https://www.trader-umr.com/_astro/vest-flow-0160-nq-ticket.CdOR7vvZ.png" width="506" alt="Vest Flow beside the Vest order ticket, showing a premium of +9.63 points and a deviation of −7.74 points." />

The midpoint was 9.63 points above the index. That premium was 7.74 points below its recent average. Both screenshots on this page show version 0.16.0 from 11 November 2026. Vest now lists the market shown as NAS100-PERP.

## Install the beta

Download the versioned Chrome ZIP from [Releases](https://github.com/umrcodes/vest-flow/releases), extract it, and choose **Load unpacked** on the Extensions page in Chrome or Edge 120 or newer with **Developer mode** enabled. From a clone, select the `extension/` folder directly.

Open the toolbar popup and choose **Open** to visit the selected market. The first selection follows Vest’s current display name for its Nasdaq market. In 0.16.1, older NQ-PERP selections resolve to the current NAS100-PERP route. Opening another supported market makes that market available in the panel.

To update, extract the ZIP into the same installation folder, reload the extension and refresh your Vest tabs. The [user guide](extension/README.md) covers the chart, alerts, recording, troubleshooting and the known overnight stability report. This is beta software. A reading does not predict returns.

### Compact view

<img src="https://www.trader-umr.com/_astro/vest-flow-0160-nq-compact.x4zOepvF_Z1YSzX1.webp" width="278" alt="Compact Vest Flow panel showing deviation and premium side by side, with the chart hidden." />

## Test and package

From the repository root, with Node.js 24 and Python 3.11 or newer:

```sh
node --test "tests/test_*.cjs"
python -m unittest discover -s tests -p "test_package.py"
python tools/package.py
```

The packager writes the installable ZIP and a SHA-256 checksum to `dist/`. It uses the Python standard library. The extension runs without Python, Node.js, an account or API credentials.

## Privacy, referrals and license

UMR may earn a commission if you use the optional **Affiliate · UMR** link. Clicking it copies the referral code and opens Vest. See the [privacy statement](PRIVACY.md) for storage, permissions and external requests.

Copyright © 2026 UMR. Vest Flow’s code and original price-trace artwork are licensed under the [GNU General Public License, version 3 only](LICENSE) (`GPL-3.0-only`). The [artwork notice](NOTICES.md) identifies the separate Vest logo and trademarks. Vest Flow is an independent project. For support, [open an issue](https://github.com/umrcodes/vest-flow/issues) with the extension version and steps to reproduce. Remove account details from screenshots.
