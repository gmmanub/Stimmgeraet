# Lizenzen der eingebauten Bibliotheken und Modelle

Jede Bibliothek bzw. jedes Modell, das in der App steckt, steht hier mit Version und Lizenz (Regel Pflichtenheft Abschnitt 3). Alles läuft auf dem Gerät, nichts davon kostet Geld.

| Was | Wofür | Version | Lizenz | Datei |
|---|---|---|---|---|
| Signalsmith Stretch (Geraint Luff, Signalsmith Audio) | Abspielen langsamer/schneller ohne Tonhöhenänderung | 1.3.2 (npm `signalsmith-stretch`) | MIT | `lib/signalsmith-stretch.js` |
| Basic Pitch (Spotify) | Ton-Erkennung in Akkorde (Strummen + Melodie), Ersatz für guitab | im Bündel nicht vermerkt – beim nächsten Neubau des Bündels eintragen | Apache-2.0 | `bp/bp.js`, `bp/model/` |
| TensorFlow.js (Google), im Basic-Pitch-Bündel | Rechnet das Basic-Pitch-Modell | 4.22.0 | Apache-2.0 | `bp/bp.js` |
| ONNX Runtime Web (Microsoft) | Rechnet das guitab-Modell | 1.31.1 | MIT | `lib/ort/`, Rechenkern (14 MB) wird beim ersten „Tab“ oder Zupfen von cdn.jsdelivr.net geladen |
| guitab, Code (Daniele Morotti) | Ton-Erkennung für Band-Spuren und Zupfen in Akkorde | Stand 31.10.2026 (`b2537dc`) | MIT, Copyright (c) 2026 Daniele Morotti | `lib/guitab/` (unverändert, `dsp.json` ohne ungenutzte Teile) |
| guitab, Modell E25 (Daniele Morotti, `danmor/guitab`) | Ton-Erkennung für Band-Spuren und Zupfen in Akkorde | E25 | **CC BY-NC-SA 4.0: nur nicht-kommerziell**, Namensnennung | nicht im Repo, wird beim ersten „Tab“ oder Zupfen von huggingface.co geladen. Vor einem Verkauf der App ersetzen (nur `js/tab-arbeiter.js`) |
| M PLUS Rounded 1c (The Rounded M+ Project Authors) | Schrift der App | 1.060, Auszug (Latein, Satzzeichen, Pfeile, ♪ ♭ ♯) aus `google/fonts` | SIL Open Font License 1.1 | `schrift/`, Lizenztext `schrift/OFL.txt` |

Lizenztexte: CC BY-NC-SA 4.0 – https://creativecommons.org/licenses/by-nc-sa/4.0/ · MIT – https://opensource.org/license/mit · Apache-2.0 – https://www.apache.org/licenses/LICENSE-2.0
