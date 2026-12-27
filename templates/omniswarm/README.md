# OmniSwarm Templates for Antigravity Add-Model

Template siap pakai untuk menghubungkan **Antigravity Add-Model** (`agy-addon`) ke gateway lokal **OmniSwarm** (`http://127.0.0.1:8081/v1`, repo: https://github.com/iqsanazhr/omniswarm).

## Isi Folder
- `addon_settings.json` — Mengarahkan **semua jenis subagent** (`*`, `browser`, `research`, `self`), semua tier (`inherit`, `flash_lite`, `flash`, `pro`), serta `nativeOverflowModel` secara default ke **`models/omniswarm-helium-task`**.
- `custom_models.template.json` — Daftar model OmniSwarm (`Auto`, `Helium` Low/Medium/High, `Neon` Low/Medium/High, `Helium Task`, `Neon Task`) tanpa kredensial/API key.

## Cara Pakai (Windows)
1. Build & deploy addon ke folder instalasi Antigravity Add-Model Anda (tutup Antigravity dulu):
   ```powershell
   npm install
   npm run build
   node scripts/deploy.mjs --patch-language-server --resources "C:\Apps\Antigravity-AddModel\resources"
   ```
2. Salin `addon_settings.json` ke profil Antigravity (dan/atau folder aplikasi):
   ```powershell
   Copy-Item "templates\omniswarm\addon_settings.json" "$env:USERPROFILE\.gemini\antigravity\addon_settings.json"
   Copy-Item "templates\omniswarm\addon_settings.json" "C:\Apps\Antigravity-AddModel\addon_settings.json"
   ```
3. Salin `custom_models.template.json` menjadi `$env:USERPROFILE\.gemini\antigravity\custom_models.json`, lalu ganti semua `"YOUR_OMNISWARM_API_KEY"` dengan API key/secret token lokal OmniSwarm Anda (dari `%LOCALAPPDATA%\GeminiOmni\config.json` atau `secret-token.txt`).
4. Jalankan **OmniSwarm** dan buka kembali **Antigravity**.

## Catatan Penting Multi-Provider & Tooling (`Muse 1.3 Spark`)
- **Tooling Agentic Penuh (baca/edit file, terminal, multi-tool):** Didukung penuh pada **Gemini (`Helium` / `Neon`)**, **Claude (`Sonnet 5.6` / `Haiku 5.5` / `Opus` / `Fable`)**, dan **OpenAI (`GPT-6` / `GPT-6 Mini`)**.
- **Muse (`muse-1.3-spark` / Meta Hatch) — Chat, Kode Murni & JSON Saja:** Muse berjalan pada VM agen persisten Meta dengan guardrail *anti-tool-proxy* bawaan dan memori lintas-chat (`memory/*.md`), sehingga menolak mengeluarkan *tool-call* untuk agen eksternal. OmniSwarm secara otomatis melewati injeksi XML `<omni_call>` untuk `muse-*` agar memori Muse tetap bersih dan cepat dipakai untuk chat, penulisan, review kode, dan JSON biasa.
