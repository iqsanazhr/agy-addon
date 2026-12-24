# AGY Addon (`agy-addon`)

Custom Model Manager, Local Proxy, Subagent Routing, dan integrasi **OmniSwarm** untuk **Antigravity Desktop**.

Dirancang agar Antigravity Desktop dapat menggunakan model lokal maupun gateway custom (seperti [OmniSwarm](https://github.com/iqsanazhr/omniswarm) di `http://127.0.0.1:8081/v1`, OpenRouter, OpenAI, Anthropic, Ollama, dll.) lengkap dengan *streaming*, *reasoning/thinking*, *tool calling*, *hybrid cursor sessions*, dan *subagent routing*.

---

## Fitur Utama
- **OmniSwarm Ready:** Dukungan native untuk loopback gateway `http://127.0.0.1:8081/v1` termasuk `x-omni-session-id`, `x-omni-use-cursor: 1`, tampilan kuota live `/v1/quota`, dan *effort group* (`Low` / `Medium` / `High`).
- **Wildcard Subagent Routing (`"*"`):** Mendukung key wildcard `"*"` pada `subagentTypeMap` di `addon_settings.json` sehingga seluruh jenis subagent (`browser`, `research`, `self`, maupun custom subagent lainnya) otomatis diarahkan ke model default pilihan (mis. `models/omniswarm-helium-task`) tanpa memengaruhi pemilihan model custom eksplisit.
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
# Default semua subagent -> OmniSwarm Helium Task
Copy-Item "templates\omniswarm\addon_settings.json" "$env:USERPROFILE\.gemini\antigravity\addon_settings.json"
Copy-Item "templates\omniswarm\addon_settings.json" "C:\Apps\Antigravity-AddModel\addon_settings.json"

# Salin template daftar model OmniSwarm lalu ganti YOUR_OMNISWARM_API_KEY
Copy-Item "templates\omniswarm\custom_models.template.json" "$env:USERPROFILE\.gemini\antigravity\custom_models.json"
```

---

## Pengujian
```powershell
npm test
```
