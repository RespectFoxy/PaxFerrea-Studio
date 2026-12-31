# Changelog — Pax Ferrea Studio

## v6.0.0 — 2026-12-31 (Total UI Overhaul, Full Customisation, Pro Icons & 100% EN i18n)
### 🇮🇹 Novità principali (Italiano)
- **Overhaul grafico totale e fix sidebar compressa:** layout della barra laterale compressa (`68px`) ridisegnato con logo e pulsante menu impilati verticalmente e pulsanti centrati, eliminando definitivamente i tagli visivi sui bordi.
- **Studio completo di Temi & Personalizzazione:** 8 temi integrati (inclusi i nuovi **Paradox Classic** e **Steel Command**), palette colori completamente personalizzabile, selettore stile icone, posizione sidebar (**Sinistra / Destra**) e larghezza regolabile, densità UI (**Compatta / Bilanciata / Ampia**), stile superfici (**Vetro / Solido / Piatto**), texture di sfondo (**Griglia Tattica / Punti / Blueprint / Nessuna**), immagine di sfondo personalizzata con opacità e sfocatura, tipografia, scala, raggio bordi e import/export preset `.json`.
- **Nuovo sistema di icone serio (`web/js/icons.js`):** sostituite le emoji dell'interfaccia principale con un set uniforme di icone vettoriali SVG e sprite reali di **Hearts of Iron IV** (`Ibrido` / `HOI4 Autentico` / `Vettoriale Minimal`), più bandierine SVG nitide `IT`/`EN`.
- **Traduzione Inglese (EN) al 100%:** `languages/it.json` e `languages/en.json` estesi e sincronizzati (201 chiavi ciascuno) + `web/js/i18n_en.js` con observer sull'intero `document.body` per tradurre menu, tooltip, placeholder, modali, drawer e notifiche toast.

### 🇬🇧 What's New (English UK)
- **Total UI Overhaul & Collapsed Sidebar Fix:** redesigned the collapsed sidebar (`68px`) with stacked brand logo/toggle and centered navigation buttons, eliminating edge clipping.
- **Full Appearance & Customisation Studio:** 8 built-in themes (including new **Paradox Classic** and **Steel Command**), custom colour palette pickers, icon style switcher, sidebar position (**Left / Right**) and width slider, UI density (**Compact / Comfortable / Spacious**), surface styles (**Glass / Solid / Flat**), background textures (**Tactical Grid / Dots / Blueprint / None**), custom wallpaper image with opacity and blur sliders, typography, scale, corner radius, and `.json` theme preset import/export.
- **New Serious Icon System (`web/js/icons.js`):** replaced main UI emojis with a cohesive SVG vector icon set integrated with authentic **Hearts of Iron IV** Vanilla sprites (`Hybrid` / `Authentic HOI4` / `Minimal Vector`), plus crisp inline SVG `IT`/`GB` language flags.
- **100% English (EN) Localisation:** expanded and synced `languages/it.json` and `languages/en.json` (201 keys each) plus `web/js/i18n_en.js` full-body observer translating menus, tooltips, placeholders, modals, drawers, and toast notifications.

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
