# Pax Ferrea Studio — Open-Source Language Packs

Thank you for helping translate **Pax Ferrea Studio**!
Anyone can create, import, and share a new language pack with zero coding knowledge.

## How to Create a New Language
1. Copy `en.json` and rename it to your ISO language code (e.g. `fr.json`, `de.json`, `es.json`, `pl.json`, `ru.json`).
2. Edit the header fields:
   - `"code"`: short code (e.g. `"fr"`)
   - `"name"`: native language name (e.g. `"Français"`)
   - `"flag"`: flag emoji (e.g. `"🇫🇷"`)
   - `"author"`: your name or GitHub handle
3. Translate all values inside `"strings"`. Keep the key names on the left unchanged.
4. Open **Pax Ferrea Studio**, click **🌐+** in the top bar, and select **Import Language (.json)**.

## Contributing Back (Open Source)
Submit a Pull Request adding your `<code >.json` file to `languages/` on [RespectFoxy/PaxFerrea-Studio](https://github.com/RespectFoxy/PaxFerrea-Studio)!
