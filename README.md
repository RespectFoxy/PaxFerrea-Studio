# Pax Ferrea Studio

> **Suite desktop unificata e standalone per il modding completo di *Hearts of Iron IV***  
> Ideata da **RespectFoxy** · Sviluppata con **AntiGravity**

**Pax Ferrea Studio** riunisce in un'unica applicazione nativa veloce, fluida e bella i concetti di *Pax Ferrea Focus Studio* e *HOI4 GFX Studio*, espandendoli con anteprime live per ogni elemento della mod (Focus Tree, GFX/GUI, Icon Composer, Nazioni, Ideologie, Parlamento, Eventi, Decisioni e Localizzazioni `.yml`).

## Caratteristiche principali
- **Avvio istantaneo, zero dipendenze esterne:** `PaxFerreaStudio.exe` funziona da solo su Windows 10/11 (usa solo .NET Framework 4.8 integrato in Windows e le librerie WebView2 incluse). Non serve installare Python o Node.js.
- **Interfaccia accessibile e personalizzabile:**
  - Modalità **Semplice** e **Avanzata** per ogni strumento.
  - **6 temi curati** (*Imperial Brass*, *Obsidian Cyan*, *Emerald Command*, *Crimson Syndicate*, *Daylight Parchment*, *High Contrast AAA*) + colore accento, font, scala, bordi, densità e riduzione animazioni.
  - **Guida interattiva** passo-passo, cassetto guida `?` in ogni schermata e Command Palette (`Ctrl+K`).
  - Doppia lingua **Italiano / English**.
- **Modding completo con anteprime live:**
  - **Focus Studio:** canvas pan/zoom fluido, drag-and-drop, connettori SVG, card HOI4 live, import/export `common/national_focus/*.txt`.
  - **GFX & GUI Studio:** ispettore visuale `.gui`, browser `.gfx`/`.dds`/`.tga`/`.png` con decoder nativo C#, **Icon Composer** con export PNG e TGA 32-bit.
  - **Nazione, Ideologie & Parlamento:** anteprima pannello Politica HOI4, torta partiti interattiva, emiciclo parlamentare SVG.
  - **Eventi & Decisioni:** anteprima finestra evento/giornale e carte decisioni.
  - **Localizzazione `.yml`:** editor con preview colori `§G`/`§R`/`§Y` ed export **UTF-8 con BOM**.
- **Importazione & Esportazione completa:** progetti `.pfstudio.json`, scrittura sicura sulla tua mod (vanilla sempre in sola lettura) ed esportazione in archivio `.zip` pronto per HOI4.
- **Aggiornamenti automatici via GitHub Releases:** verifica e scarica nuove versioni direttamente da `RespectFoxy/PaxFerrea-Studio`.

## Installazione
1. Scarica **`PaxFerreaStudio_Setup.exe`** dalla pagina [Releases](https://github.com/RespectFoxy/PaxFerrea-Studio/releases).
2. Avvia l'installer guidato (include licenza MIT, disclaimer legale Paradox, crediti e scelta della cartella).
3. In alternativa, scarica **`PaxFerreaStudio_Portable.zip`**, estrailo e avvia `PaxFerreaStudio.exe`.

## Come compilare dai sorgenti (solo per sviluppatori)
```powershell
python build_all.py
```
Genera automaticamente:
- `dist/portable/PaxFerreaStudio.exe`
- `dist/PaxFerreaStudio_Portable.zip`
- `dist/PaxFerreaStudio_Setup.exe`

## Crediti & Licenza
- **RespectFoxy** — Ideazione, Direzione Creativa & Design
- **AntiGravity** — Architettura Software & Sviluppo

Distribuito sotto licenza [MIT](./LICENSE). Consulta il [Disclaimer Legale](./DISCLAIMER.md).

## 🛡️ Guida all'installazione (Avviso Windows SmartScreen)

Se al primo avvio di `PaxFerreaStudio_Setup.exe` Windows mostra la schermata blu **«PC protetto da Windows»** (*Windows Defender SmartScreen*):

- **Perché succede:** è del tutto normale per le app indipendenti open-source (licenza MIT) che non acquistano un certificato commerciale di firma digitale (*Code Signing*).
- **Come procedere in 2 clic:**
  1. Clicca su **«Ulteriori informazioni»**
  2. Clicca su **«Esegui comunque»**
