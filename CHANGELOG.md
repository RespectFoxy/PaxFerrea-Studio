# Changelog — Pax Ferrea Studio

## v1.0.0 — 2026-12-31 (Prima Release Unificata)
- **Launcher nativo standalone (`PaxFerreaStudio.exe`)**: compilato per Windows 10/11 con .NET Framework 4.8 + WebView2 Per-Monitor V2 HiDPI. Zero dipendenze esterne (non richiede Python né Node.js all'avvio).
- **Backend C# integrato**: parser Clausewitz AST (`.txt`, `.gui`, `.gfx`, `.mod`), decoder/encoder immagini **TGA 32-bit** e **DDS (DXT1/DXT3/DXT5/BGRA)**, lettore/scrittore `.yml` in **UTF-8 con BOM**, protezione vanilla read-only, esportazione mod `.zip`.
- **Focus Studio unificato**: canvas pan/zoom a 60fps, drag-and-drop con snap-to-grid, connettori prerequisiti e mutually exclusive, anteprima Focus Card HOI4 live, import/export `.txt`.
- **GFX & GUI Studio unificato**: browser `.gfx`/`.dds`/`.tga`/`.png` con slicer frame, ispettore visuale `.gui` interattivo e **Icon Composer** (cornici, filtri, anteprima shine, export PNG/TGA 32-bit + codice `.gfx`, bridge "Applica al Focus selezionato").
- **Nazione, Ideologie & Parlamento**: pannello Politica HOI4 live con torta partiti animata, bandiera, ritratto leader, RGB mappa, spiriti nazionali ed emiciclo parlamento SVG.
- **Eventi & Decisioni**: anteprima live finestra Evento/Giornale e carte Decisioni con formattazione `§G`/`§R`/`§Y`.
- **Localizzazione `.yml`**: tabella editor con preview colori HOI4 e export UTF-8 BOM.
- **Personalizzazione & Accessibilità**: 6 temi integrati + accento, font, scala UI, raggio bordi, densità, riduzione animazioni, lingua IT/EN, Guided Tour interattivo, guida contestuale `?` e Command Palette `Ctrl+K`.
- **Installer legale completo (`PaxFerreaStudio_Setup.exe`)** e **Uninstaller** con licenza MIT, disclaimer Paradox, crediti trasparenti (**RespectFoxy & AntiGravity**) e registrazione in App installate di Windows.
- **Auto-Update GitHub Releases**: collegato a `https://github.com/RespectFoxy/PaxFerrea-Studio`.
