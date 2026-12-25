# AGY Addon (`agy-addon`)

Custom Model Manager, Local Proxy, Subagent Routing, dan integrasi **OmniSwarm** untuk **Antigravity Desktop**.

Dirancang agar Antigravity Desktop dapat menggunakan model lokal maupun gateway custom (seperti [OmniSwarm](https://github.com/iqsanazhr/omniswarm) di `http://127.0.0.1:8081/v1`, OpenRouter, OpenAI, Anthropic, Ollama, dll.) lengkap dengan *streaming*, *reasoning/thinking*, *tool calling*, *hybrid cursor sessions*, dan *subagent routing*.

---

## Fitur Utama
- **OmniSwarm Ready:** Dukungan native untuk loopback gateway `http://127.0.0.1:8081/v1` termasuk `x-omni-session-id`, `x-omni-use-cursor: 1`, tampilan kuota live `/v1/quota`, dan *effort group* (`Low` / `Medium` / `High`).
- **Wildcard Subagent Routing (`"*"`):** Mendukung key wildcard `"*"` pada `subagentTypeMap` di `addon_settings.json` sehingga seluruh jenis subagent (`browser`, `research`, `self`, maupun custom subagent lainnya) otomatis diarahkan ke model default pilihan (mis. `models/omniswarm-gemini-4-neon-medium` & `models/omniswarm-gemini-helium-medium`) tanpa memengaruhi pemilihan model custom eksplisit.
- **Fallback `addon_settings.json` di Folder Aplikasi:** Jika `%USERPROFILE%\.gemini\antigravity\addon_settings.json` belum ada, proxy otomatis membaca `addon_settings.json` di folder instalasi aplikasi.
- **Template Siap Pakai:** Tersedia di [`templates/omniswarm/`](templates/omniswarm/) (tanpa kredensial/API key).

---

## Instalasi & Deploy (Windows)

### 1. Build Addon
```powershell
git clone https://github.com/iqsanazhr/agy-addon.git
cd agy-addon
npm install
npm run build
```

### 2. Deploy ke Antigravity Desktop
Tutup Antigravity terlebih dahulu, lalu jalankan:
```powershell
node scripts/deploy.mjs --patch-language-server --resources "C:\Apps\Antigravity-AddModel\resources"
```

### 3. Pasang Template OmniSwarm
Lihat panduan lengkap di [`templates/omniswarm/README.md`](templates/omniswarm/README.md):
```powershell
# Default subagent -> OmniSwarm Neon Medium & Helium Medium (non-task thinking aktif)
Copy-Item "templates\omniswarm\addon_settings.json" "$env:USERPROFILE\.gemini\antigravity\addon_settings.json"
Copy-Item "templates\omniswarm\addon_settings.json" "C:\Apps\Antigravity-AddModel\addon_settings.json"

# Salin template daftar model OmniSwarm lalu ganti YOUR_OMNISWARM_API_KEY
Copy-Item "templates\omniswarm\custom_models.template.json" "$env:USERPROFILE\.gemini\antigravity\custom_models.json"
```

---

## Benchmark Live Semua Model OmniSwarm (9 Konfigurasi)

Diuji secara langsung pada **26 Desember 2026** (`Windows 11 x64`) menggunakan **`omniswarm.exe` `v1.1.0`** (**OXYGEN-first Chat Mode**, **25 deklarasi tool Antigravity**, Hybrid Cursor `x-omni-use-cursor: 1`, dan verifikasi wire `omni.db`):

<p align="center">
  <img src="docs/benchmark-deepmind.png" alt="Benchmark Semua Model OmniSwarm + AGY Addon (Gaya Google DeepMind)" width="100%">
</p>

| Konfigurasi Model | Akurasi Turn Selesai | 1-Shot Burst Pass@1 *(0-retry, 1 dtk)* | Latensi Median | First Thought Median | Penghematan Delta *(T1→T2)* | Zero-Refusal Rate | Thinking Aktual (`omni.db`) |
|---|---:|---:|---:|---:|---:|---:|---|
| **`Gemini Helium (Medium)`** ★ | **`100,0%` (6/6)** | **`83,3%`** | **`10,8 dtk`** | `5,2 dtk` | `85,4%` | **`100%`** | `THINKING_LEVEL_MEDIUM` |
| **`Gemini 4 Neon (High)`** | **`100,0%` (6/6)** | `66,7%` | `15,1 dtk` | **`4,7 dtk`** | `85,4%` | **`100%`** | `THINKING_LEVEL_EXTENDED` |
| **`Gemini Helium (High)`** | **`100,0%` (6/6)** | `66,7%` | `11,7 dtk` | `6,1 dtk` | **`85,5%`** | **`100%`** | `THINKING_LEVEL_EXTENDED` |
| **`Gemini Auto (Smart)`** | **`100,0%` (6/6)** | **`83,3%`** | `11,0 dtk` | `4,8 dtk` | `85,4%` | **`100%`** | `THINKING_LEVEL_STANDARD` |
| `Gemini Helium (Low)` | `100,0%` (4/4) | `66,7%` | `12,3 dtk` | `5,8 dtk` | **`87,5%`** | `100%` | `THINKING_LEVEL_STANDARD` |
| `Gemini 4 Neon (Medium)` | `100,0%` (3/3) | `50,0%` | `15,4 dtk` | `5,2 dtk` | — | `100%` | `THINKING_LEVEL_MEDIUM` |
| `Gemini 4 Neon (Low)` | `100,0%` (3/3) | `50,0%` | `15,7 dtk` | `5,7 dtk` | — | `100%` | `THINKING_LEVEL_STANDARD` |
| `Helium Task` *(Task Mode)* | `100,0%` (6/6) | `83,3%` | `11,3 dtk` | **`4,7 dtk`** | `85,4%` | `100%` | `THINKING_LEVEL_STANDARD`* |
| `Neon Task` *(Task Mode)* | `100,0%` (6/6) | `66,7%` | `16,0 dtk` | `5,2 dtk` | **`85,5%`** | `100%` | `THINKING_LEVEL_STANDARD`* |

> **Catatan Metodologi:**
> - **6 Tugas Evaluasi Otomatis:** Parallel Multi-Tool (25 skema AGY), Hybrid Delta Turn-2 (clock `<ADDITIONAL_METADATA>` berubah + PowerShell 5.1), Nested Schema Patch (`edit_file` `Edits` untuk *deadlock* Rust `RwLock`), Refusal Resistance (stress test perintah lokal), Systems & Algo Trace (LRU Cache + ARM64 atomic ordering), serta Strict 4-rule Raw JSON.
> - **Mode Chat vs Mode Task:** Seluruh model flagship Mode Chat (`OXYGEN-first`) dan Mode Task mencapai **`100,0%` akurasi pada turn selesai** dengan **`0%` penolakan tool** dan hemat konteks Delta **`85,4–87,5%`**, namun **Mode Chat membuka thinking `Medium` & `Extended`** sedangkan Mode Task (`*-task`) dikunci oleh server Gemini Web pada `THINKING_LEVEL_STANDARD` (`*`). Versi vektor SVG tersedia di [`docs/benchmark-deepmind.svg`](docs/benchmark-deepmind.svg).

---

## Pengujian
```powershell
npm test
```
