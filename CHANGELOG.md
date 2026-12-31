# Changelog — Pax Ferrea Studio

## v6.11.0 — 2026-12-31 (Zero Invented Effects on Focus Import & Warning Report Modal)
### 🇮🇹 Novità principali (Italiano)
- **Zero effetti aggiunti automaticamente ai focus importati:** rimosso il fallback `add_political_power = 50` e `ai_will_do = { factor = 10 }` da `buildFocusCode()` e `buildModFilesMap()`. Se un focus importato ha `completion_reward` vuoto, resta vuoto esattamente come nel file originale.
- **Modale Avviso Importazione Focus (`showFocusImportWarnings`):** quando un file `.txt` importato contiene blocchi avanzati non gestibili visualmente (es. `allow_branch`, `offset`, `shared_focus`), Pax Ferrea Studio ora mostra un avviso chiaro spiegando quali blocchi sono stati conservati nel codice grezzo.

### 🇬🇧 What's New (English UK)
- **Zero invented effects on Focus import:** removed hardcoded `add_political_power = 50` and `ai_will_do = { factor = 10 }` fallbacks from `buildFocusCode()` and `buildModFilesMap()`. Empty `completion_reward` blocks stay empty just like in the original file.
- **Focus Import Warning Report (`showFocusImportWarnings`):** when an imported `.txt` contains advanced clauses that are not visually editable, a clear notice explains which blocks were preserved as raw code.

## v6.10.0 — 2026-12-31 (Universal Drag & Drop & Single-File Import Everywhere)
### 🇮🇹 Novità principali (Italiano)
- **Sistema Drag & Drop universale (`web/js/drag_drop.js`):** trascina **qualsiasi singolo file** ovunque dentro l'app per importarlo automaticamente con riconoscimento intelligente del tipo: **Focus (`.txt`)**, **Spiriti Nazionali (`.txt`)**, **Localizzazione (`.yml`)**, **Progetto o Tema (`.json`)** e **Immagini (`.png`/`.jpg`)**.
- **Drop zone chiare nel Mod Hub e import `.txt` singolo negli Spiriti:** nuova area cliccabile e trascinabile nel **Mod Hub** con indicazione esplicita di tutti i formati supportati, più pulsante **`↑ .txt`** diretto dentro **Spiriti Nazionali** per importare un singolo file `ideas/*.txt` dal PC.

### 🇬🇧 What's New (English UK)
- **Universal Drag & Drop system (`web/js/drag_drop.js`):** drag **any single file** anywhere into the app to auto-detect and import it immediately: **Focuses (`.txt`)**, **National Spirits (`.txt`)**, **Localisation (`.yml`)**, **Project or Theme (`.json`)**, and **Images (`.png`/`.jpg`)**.
- **Clear drop zone in Mod Hub & single `.txt` import in Spirits:** new clickable/droppable zone in **Mod Hub** clearly listing all supported single-file types, plus a direct **`↑ .txt`** button inside **National Spirits** to import a single `ideas/*.txt` file from your PC.

## v6.9.0 — 2026-12-31 (Fix Backwards Typing, Spirits Tab 1 Layout & Active Toggle Chips)
### 🇮🇹 Novità principali (Italiano)
- **Fix scrittura al contrario nei campi di ricerca:** corretto il ripristino del cursore (`setSelectionRange`) nella ricerca del **Catalogo Effetti** e negli **Spiriti Nazionali**, così scrivere parole procede sempre da sinistra verso destra.
- **Fix layout scheda «Identità & Icona» negli Spiriti Nazionali:** chiuso correttamente il contenitore a griglia così il campo **Icona Sprite**, **Costo di Rimozione**, **Attivo a inizio partita** e **Descrizione Localizzata** sono perfettamente allineati e a tutta larghezza.
- **Chip Condizioni ON/OFF in «Regole & Trigger»:** le condizioni di *Attivo solo se* (`available`) e *Si rimuove automaticamente se* (`cancel`) ora mostrano chiaramente lo stato attivo (evidenziate con `✓`) e si attivano/disattivano con un solo clic.

### 🇬🇧 What's New (English UK)
- **Fixed backwards typing in search boxes:** preserved caret position via `setSelectionRange` in the **Effect Composer** and **National Spirits** search fields so typing always moves left-to-right.
- **Fixed National Spirits «Identity & Icon» layout:** closed the grid container properly so **Icon Sprite**, **Removal Cost**, **Active at Game Start**, and **Localized Description** align cleanly at full width.
- **Interactive ON/OFF Condition Toggle Chips:** `available` and `cancel` condition chips in **Rules & Triggers** now highlight clearly with `✓` when active and toggle on/off in 1 click.

## v6.8.0 — 2026-12-31 (Visual Icon-Rich Rules, Conditions & Plain-Language National Spirits)
### 🇮🇹 Novità principali (Italiano)
- **Addio campi vuoti tecnici in Spiriti Nazionali:** la scheda **Regole & Trigger** è stata ridisegnata con **card visuali a icone** e **interruttori a 3 stati (`—` / `✓ Sì` / `✕ No`)** per ogni permesso diplomatico (creare fazioni, entrare in fazioni, inviare volontari, creare puppet, dichiarare guerra, imporre governo, abbassare tensione), spiegate in linguaggio semplice.
- **Condizioni e Rimozione spiegate e visuali:** preset rapidi a 1 clic per `available` e `cancel` (*Solo in Guerra*, *Solo in Pace*, *In Fazione*, *Indipendente*, ideologie) e selettore visuale **Permanente (-1) / 150 PP / Altro** con spiegazione chiara di cos'è il *Costo di Rimozione*.
- **Effetti `on_add` e `on_remove` guidati:** collegati direttamente al Catalogo Effetti (50+), mentre il codice grezzo resta ordinatamente accessibile nel pannello collassabile *Avanzato*.

### 🇬🇧 What's New (English UK)
- **No more empty technical textareas in National Spirits:** the **Rules & Triggers** tab now uses **icon-rich visual cards** with **3-state switches (`—` / `✓ Yes` / `✕ No`)** for every diplomatic rule, each explained in plain language.
- **Visual conditions & explained Removal Cost:** 1-click preset chips for `available` and `cancel` (*Only at War*, *Only at Peace*, *In Faction*, *Independent*, ideologies) plus a visual **Permanent (-1) / 150 PP / Custom** selector explaining how Removal Cost works in HOI4.
- **Guided `on_add` / `on_remove` effects:** wired directly to the 50+ Effect Composer, with raw trigger/rule code neatly tucked inside a collapsible *Advanced* section.

## v6.7.0 — 2026-12-31 (60+ Categorized Spirit Modifiers & Authentic In-Game HOI4 Preview)
### 🇮🇹 Novità principali (Italiano)
- **Catalogo Modificatori Spiriti Nazionali ampliato (60+ modificatori in 8 categorie):** Politica, Economia, Ricerca, Esercito, Aria & Marina, Diplomazia e Occupazione, con filtro rapido di ricerca e guida chiara sui valori percentuali.
- **Anteprima HOI4 realistica:** i modificatori vengono ora mostrati in linguaggio naturale (es. `Stabilità: +10.0%`, `Beni di Consumo: -5.0%`) con **colorazione autentica** (verde quando positivo per il giocatore, anche per costi negativi come *Beni di Consumo*, *Logoramento* o *Tempo Addestramento*).

### 🇬🇧 What's New (English UK)
- **Expanded National Spirits Modifier Catalog (60+ modifiers in 8 categories):** Politics, Economy, Research, Army, Air & Navy, Diplomacy, and Occupation, with live search filtering and plain-language percentage guidance.
- **Authentic HOI4 in-game preview:** modifiers now render as human-readable effects (e.g. `Stability Factor: +10.0%`, `Consumer Goods Factor: -5.0%`) with **true HOI4 colour semantics** (green when beneficial, including negative cost modifiers like *Consumer Goods*, *Attrition*, and *Training Time*).

## v6.6.0 — 2026-12-31 (Dedicated National Spirits Studio)
### 🇮🇹 Novità principali (Italiano)
- **Nuova sezione dedicata «Spiriti Nazionali» (`web/js/spirits_studio.js`):** una vera e propria schermata indipendente per la singola nazione dove puoi creare, duplicare, eliminare, localizzare (`nome` e `descrizione` con colori/icone HOI4), assegnare **icone GFX reali** tramite il picker, impostare `removal_cost` e flag `activeAtStart` (`add_ideas`), aggiungere **35+ modificatori visuali** senza codice, regole nazione (`rule`), trigger (`allowed`, `available`, `cancel`), effetti `on_add` / `on_remove` collegati al Catalogo Effetti 50+ e anteprima live in stile HOI4 + codice `common/ideas/` e `.yml`.

### 🇬🇧 What's New (English UK)
- **New Dedicated «National Spirits» Studio (`web/js/spirits_studio.js`):** a standalone section for the active nation to create, duplicate, delete, localize (`name` & `desc` with HOI4 colour/icon toolbar), assign **real GFX icons**, set `removal_cost` and `activeAtStart` (`add_ideas`), add **35+ visual modifiers** with zero code, country rules (`rule`), triggers (`allowed`, `available`, `cancel`), `on_add` / `on_remove` effects wired to the 50+ Effect Composer, and live HOI4 preview + `common/ideas/` & `.yml` code preview.

## v6.5.1 — 2026-12-31 (Universal Automatic Undo / Redo Engine Fix)
### 🇮🇹 Novità principali (Italiano)
- **Fix definitivo Undo / Redo (`Indietro` / `Avanti` / `Ctrl+Z` / `Ctrl+Y`):** ogni singolo salvataggio (`PFS.save()`) in **Focus Studio, Nazione, Leader, Partiti, Eventi, Decisioni, Note AI e Localizzazione** ora registra automaticamente lo stato nello storico (fino a 60 passi), senza mai lasciare vuoti gli stack di annullamento/ripristino.

### 🇬🇧 What's New (English UK)
- **Universal Undo / Redo fix (`Undo` / `Redo` / `Ctrl+Z` / `Ctrl+Y`):** every `PFS.save()` across **Focus Studio, Nation, Leaders, Parties, Events, Decisions, Dev Notes, and Localisation** now automatically records history snapshots (up to 60 steps), fixing empty Undo/Redo stacks across the entire app.

## v6.5.0 — 2026-12-31 (Private Link-Only Invites, Editable Invite Instructions & Final Focus Crispness Fix)
### 🇮🇹 Novità principali (Italiano)
- **Privacy & Inviti solo tramite link privato:** rimosso qualsiasi nome di cartella preimpostato dal codice (`My_Shared_HOI4_Mod`). Chi scarica Pax Ferrea Studio da GitHub **non ha alcun accesso automatico** alle tue mod su Drive.
- **Pannello Istruzioni Invito Personalizzabili:** in **Collabora → Live & Invito** puoi inserire il tuo link privato Google Drive, modificare liberamente il testo delle istruzioni per gli amici (con reminder "Aggiungi scorciatoia a Drive" per 0 byte di quota) e copiarlo con 1 clic.
- **Fix definitivo nitidezza Focus in hover:** rimossi `z-index` in hover sul nodo, `backdrop-filter: blur` dalla toolbar e `scale(1)` a zoom 100% per impedire a WebView2 di sfocare i focus.

### 🇬🇧 What's New (English UK)
- **Private link-only collaboration & zero auto-access:** removed hardcoded default folder names (`My_Shared_HOI4_Mod`). Downloading Pax Ferrea Studio from GitHub **never grants automatic access** to your Drive mods.
- **Editable Invite Instructions panel:** in **Collaborate → Live & Invite**, paste your private Google Drive link, customise the invite message freely (including the 0-byte "Add shortcut to Drive" reminder), and copy in 1 click.
- **Final Focus hover sharpness fix:** removed hover `z-index` layer promotion, toolbar `backdrop-filter: blur`, and redundant `scale(1)` at 100% zoom so WebView2 renders focus text crisp at all times.

## v6.4.0 — 2026-12-31 (Zero Hover Blur on Focus Nodes & Modder / AI Dev Notes Board)
### 🇮🇹 Novità principali (Italiano)
- **Fix sfocatura sui Focus al passaggio del mouse:** rimossi `filter: brightness(...)`, `will-change: transform` e `translate3d` frazionario nel canvas Focus Studio; ora il testo e le icone rimangono perfettamente nitidi anche in hover e durante il trascinamento.
- **Bacheca Note Scrivibili & Leggibili (`Note AI`):** nuovo pulsante nella barra di ogni sezione per aggiungere, leggere, completare ed eliminare note su funzioni mancanti, bug o richieste per qualsiasi sezione (Focus, Nazione, Eventi, Decisioni, Mappa, GUI/GFX), con sincronizzazione live, copia rapida in Markdown ed esportazione `.md` per l'AI.

### 🇬🇧 What's New (English UK)
- **Fixed Focus hover blur:** removed `filter: brightness(...)`, `will-change: transform`, and subpixel `translate3d` from the Focus Studio canvas so text and icons stay razor-sharp on hover and drag.
- **Writable & Readable Modder / AI Dev Notes Board (`Dev Notes`):** new button in every section action bar to add, read, check off, and delete notes for missing features or requests across any section, with live sync, one-click Markdown copy, and `.md` export for AI handoff.

## v6.3.0 — 2026-12-31 (Visual HOI4 Effect Composer — 50+ Effects & Chaining)
### 🇮🇹 Novità principali (Italiano)
- **Catalogo Effetti HOI4 Completo senza codice (`web/js/effect_catalog.js`):** nuovo composer visuale accessibile con 1 clic da **Focus**, **Opzioni Evento** e **Decisioni**, con **50+ effetti reali di Hearts of Iron IV** divisi in **8 categorie** (Politica & Leader, Spiriti Nazionali, Economia & Ricerca, Militare & Equipaggiamento, Diplomazia & Guerra, Territori & Stati, Eventi/Focus/Decisioni, Logica & Scope).
- **Intreccio guidato (Chaining & Wrapper):** collega focus a eventi (`country_event`, `news_event`), decisioni (`activate_decision`), altri focus (`complete_national_focus`, `uncomplete_national_focus`), leader dal tuo Roster e partiti localizzati; include wrapper visuali `if = { limit = { ... } }`, `TAG = { ... }` e `hidden_effect = { ... }` con anteprima live Clausewitz.

### 🇬🇧 What's New (English UK)
- **Complete Zero-Code HOI4 Effect Composer (`web/js/effect_catalog.js`):** new visual catalog accessible in 1 click from **Focuses**, **Event Options**, and **Decisions**, featuring **50+ real Hearts of Iron IV effects** across **8 categories** (Politics & Leaders, National Spirits, Economy & Research, Military & Equipment, Diplomacy & War, Territory & States, Events/Focus/Decisions, Logic & Scopes).
- **Visual Chaining & Wrappers:** link focuses to events (`country_event`, `news_event`), decisions (`activate_decision`), other focuses (`complete_national_focus`, `uncomplete_national_focus`), Roster leaders, and localized parties; includes visual wrappers for `if = { limit = { ... } }`, `TAG = { ... }`, and `hidden_effect = { ... }` with live Clausewitz preview.

## v6.2.2 — 2026-12-31 (External PC File & Folder Import for Focus Trees)
### 🇮🇹 Novità principali (Italiano)
- **Importazione Focus esterni dal PC o da cartelle personalizzate:** la finestra **Importa Albero Focus (.txt)** ora si apre sempre (anche se la Mod è vuota) e offre i pulsanti **Sfoglia File dal PC (.txt)** e **Sfoglia Cartella Esterna** oltre ai file della Mod/Vanilla, con filtro di ricerca e supporto diretto a file caricati da qualsiasi percorso sul PC.

### 🇬🇧 What's New (English UK)
- **External PC File & Folder Import for Focus Trees:** the **Import Focus Tree (.txt)** modal now always opens (even when the Mod has no focus files yet) and adds **Browse File from PC (.txt)** and **Browse External Folder** buttons alongside Mod/Vanilla files, with live search filtering and direct external `.txt` parsing.

## v6.2.1 — 2026-12-31 (Auto-Synced Installer Versions & Installer UI Polish)
### 🇮🇹 Novità principali (Italiano)
- **Versioni sincronizzate automaticamente in tutti gli eseguibili:** aggiunto `sync_csharp_versions()` in `build_all.py` per aggiornare automaticamente `AssemblyVersion`, `AssemblyFileVersion` e `APP_VER` in `PaxFerreaStudio.exe`, `PaxFerreaStudio_Setup.exe` e `Uninstall_PaxFerreaStudio.exe` direttamente da `version.json` (niente più versioni vecchie nell'installer!).
- **Fix grafici dell'installer & disinstaller:** rimosse le emoji rotte nei font WinForms (`SetupWizard.cs`), migliorato l'allineamento verticale degli step nella barra laterale su HiDPI, estesa la traduzione bilingue IT/EN agli step Crediti/Destinazione e aggiunta la versione dinamica anche in `Uninstaller.cs`.

### 🇬🇧 What's New (English UK)
- **Auto-synced versions across all executables:** added `sync_csharp_versions()` in `build_all.py` to automatically update `AssemblyVersion`, `AssemblyFileVersion`, and `APP_VER` in `PaxFerreaStudio.exe`, `PaxFerreaStudio_Setup.exe`, and `Uninstall_PaxFerreaStudio.exe` from `version.json` (no more stale installer versions!).
- **Installer & Uninstaller UI fixes:** removed broken WinForms emojis from `SetupWizard.cs`, fixed HiDPI vertical alignment of sidebar step labels, extended bilingual IT/EN copy to Credits/Destination steps, and added dynamic versioning to `Uninstaller.cs`.

## v6.2.0 — 2026-12-31 (Per-Nation Sync Locks, Fast Real-Time Collab, Portrait Fix & Zero-Bloat Drive Backups)
### 🇮🇹 Novità principali (Italiano)
- **Lucchetti granulari per nazione (`focus:DIE`, `nation:ALB`, ecc.):** modificare una nazione **non blocca più** chi lavora su una nazione diversa! Il blocco si attiva solo se due utenti aprono esattamente la stessa sezione della stessa nazione.
- **Sync in tempo reale & merge per nazione:** ogni modifica viene sincronizzata automaticamente in background (`Auto-sync`) e le modifiche ricevute su nazioni diverse vengono salvate nella cache senza mai cambiare la nazione su cui stai lavorando.
- **Fix sparizione amici in Collabora:** rimossa la deduplicazione errata per nome (`user_name`) che faceva sparire i collaboratori con lo stesso nome; ora la presenza usa solo `user_id` con timeout sicuro per Google Drive (`180s`).
- **Connessione molto più veloce:** aggiunto guard `heartbeatInFlight` (niente più richieste accodate), polling adattivo (`2.5s` / `4.5s`) e retry disco rapido (`40ms`).
- **Zero riempimento di Google Drive:** tutti i backup automatici (`_pax_ferrea_backups` e `_backup`) sono stati spostati in locale in `%LOCALAPPDATA%\PaxFerreaStudio\backups\`; escluse cartelle pesanti/inutili dalla copia su Drive (`tools`, `docs`, `.asset`, `build`, `dist`, ecc.) e aggiunta protezione anti-duplicazione se la cartella `.pf_collab` esiste già.
- **Auto-caricamento ritratti leader (es. Otto von Habsburg / `DIE`):** la schermata Nazione idrata automaticamente `leaders`, `party_variants` e ritratti dalla Mod anche per nazioni già salvate in cache.

### 🇬🇧 What's New (English UK)
- **Granular per-nation sync locks (`focus:DIE`, `nation:ALB`, etc.):** editing one nation **no longer locks** collaborators working on a different nation! Locks only apply when two users open the exact same section of the exact same nation.
- **Real-time auto-sync & per-nation merge:** edits sync automatically in the background (`Auto-sync`), and incoming updates for other nations merge cleanly into cache without interrupting your active nation.
- **Fixed disappearing friends in Collaborate:** removed faulty `user_name` deduplication that hid collaborators sharing the same display name; presence now deduplicates strictly by `user_id` with a Drive-safe `180s` timeout.
- **Much faster connection:** added `heartbeatInFlight` guard (prevents request pile-up), adaptive polling (`2.5s` / `4.5s`), and faster disk retry (`40ms`).
- **Zero Google Drive bloat:** all automatic backups (`_pax_ferrea_backups` and `_backup`) now save locally under `%LOCALAPPDATA%\PaxFerreaStudio\backups\`; excluded heavy/unneeded directories from Drive copy (`tools`, `docs`, `.asset`, `build`, `dist`, etc.) and prevented re-copying when `.pf_collab` already exists.
- **Auto-hydrate cached leader portraits (e.g. Otto von Habsburg / `DIE`):** the Nation screen automatically fetches and populates `leaders`, `party_variants`, and portraits from the Mod for cached nations.

## v6.1.1 — 2026-12-31 (Hotfix: Instant Synchronous i18n Loading)
### 🇮🇹 Novità principali (Italiano)
- **Fix chiavi di localizzazione grezze all'avvio (`title_hub`, `hub_hero_desc`, ecc.):** ora `build_all.py` genera automaticamente il bundle sincrono `web/js/i18n_builtin.js` da `languages/it.json` e `languages/en.json` e lo carica prima di `store.js`, garantendo che tutte le 201 chiavi siano disponibili istantaneamente fin dal primo frame senza mai mostrare chiavi grezze.

### 🇬🇧 What's New (English UK)
- **Fix raw localisation keys on startup (`title_hub`, `hub_hero_desc`, etc.):** `build_all.py` now automatically generates the synchronous `web/js/i18n_builtin.js` bundle from `languages/it.json` and `languages/en.json` and loads it before `store.js`, ensuring all 201 keys are available immediately from the very first frame.

## v6.1.0 — 2026-12-31 (Multi-Leader Roster, Localized Parties & Political Effect Builder)
### 🇮🇹 Novità principali (Italiano)
- **Anteprima Pannello Politica HOI4 autentica:** mostra il **ritratto reale 156×210** del leader attuale (caricato dalla Mod o da HOI4 Vanilla), nome lungo/breve del partito al governo, ideologia, sotto-ideologia e tratti. Aggiunti due selettori live per **simulare qualsiasi leader o partito** senza alterare i dati iniziali.
- **Roster Multi-Leader & Editor completo (`common/characters/`):** carica automaticamente tutti i personaggi `country_leader` dal file `common/characters/` e consente di creare leader illimitati per ogni ideologia, con ID, nome localizzato, gruppo/sotto-ideologia, tratti, data di scadenza, biografia, flag `recruit_character` (inizio partita vs solo evento/focus) e **ritratto TGA 156×210 dedicato** per ogni singolo leader.
- **Gestore Partiti Localizzati Multipli:** crea più varianti localizzate per ogni ideologia (es. 10 partiti democratici diversi) con chiavi brevi e lunghe esportate automaticamente in UTF-8 con BOM (`.yml`).
- **Inserimento rapido di Effetti Politici in Eventi, Decisioni e Focus:** barra visuale integrata in tutte e tre le sezioni per inserire con 1 clic `promote_character`, `recruit_character`, `retire_character`, `set_party_name`, `set_politics` e `add_popularity`.
- **Editor Opzioni Evento completo:** aggiunta gestione di più opzioni per ogni evento con testo localizzato ed effetti politici dedicati.

### 🇬🇧 What's New (English UK)
- **Authentic HOI4 Politics Panel Preview:** displays the real **156×210 portrait** of the active leader (from Mod or Vanilla), ruling party long/short name, ideology, sub-ideology, and traits. Includes live simulation dropdowns to preview **any leader or localized party** without changing starting data.
- **Multi-Leader Roster & Full Editor (`common/characters/`):** automatically parses `country_leader` characters from `common/characters/` and lets you create unlimited leaders per ideology with ID, localized name, ideology group/sub-ideology, traits, expire date, bio, `recruit_character` toggle (game start vs event/focus-only), and a **dedicated 156×210 TGA portrait** per leader.
- **Multiple Localized Parties Manager:** create unlimited localized party variants per ideology (e.g. 10 different Democratic parties) with short/long keys automatically exported to UTF-8 BOM `.yml`.
- **1-Click Political Effect Builder in Events, Decisions & Focuses:** visual inserter bar in all three editors to add `promote_character`, `recruit_character`, `retire_character`, `set_party_name`, `set_politics`, and `add_popularity`.
- **Full Event Options Editor:** create and edit multiple options per event with localized labels and dedicated political effects.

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
