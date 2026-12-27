"use strict";
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __importStar = (this && this.__importStar) || (function () {
    var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function (o) {
            var ar = [];
            for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
            return ar;
        };
        return ownKeys(o);
    };
    return function (mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        __setModuleDefault(result, mod);
        return result;
    };
})();
Object.defineProperty(exports, "__esModule", { value: true });
exports.applyAutoUpdateGuard = applyAutoUpdateGuard;
exports.install = install;
/** Custom-model integration installed alongside the current vendor desktop runtime. */
const electron_1 = require("electron");
const fs = __importStar(require("node:fs"));
const path = __importStar(require("node:path"));
const addonSettings_1 = require("./addonSettings");
const customIpc_1 = require("./customIpc");
const proxy_1 = require("./proxy");
const patchWatch_1 = require("./patchWatch");
/**
 * Freeze vendor electron-updater on patched installations so silent background updates
 * cannot overwrite app.asar and erase the patch on exit. Controlled by `blockAutoUpdate`
 * in addon_settings.json (defaults to true).
 */
function applyAutoUpdateGuard() {
    try {
        const primaryPath = path.join(electron_1.app.getPath('home'), '.gemini', 'antigravity', addonSettings_1.ADDON_SETTINGS_FILE);
        const appFallbackPath = path.join(path.dirname(process.execPath), addonSettings_1.ADDON_SETTINGS_FILE);
        const resolved = fs.existsSync(primaryPath) || !fs.existsSync(appFallbackPath) ? primaryPath : appFallbackPath;
        const settings = (0, addonSettings_1.readAddonSettings)(fs, resolved);
        if (settings.blockAutoUpdate === false)
            return false;
        // eslint-disable-next-line @typescript-eslint/no-require-imports
        const updaterMod = require('electron-updater');
        const au = updaterMod?.autoUpdater;
        if (!au)
            return false;
        au.autoDownload = false;
        au.autoInstallOnAppQuit = false;
        au.checkForUpdates = async () => null;
        au.checkForUpdatesAndNotify = async () => null;
        au.downloadUpdate = async () => [];
        console.log('[Model Patch] Update protection active: silent vendor auto-updates are frozen.');
        return true;
    }
    catch {
        return false;
    }
}
let installed = false;
function install(getLanguageServerPort) {
    if (installed)
        return;
    installed = true;
    applyAutoUpdateGuard();
    (0, proxy_1.setLanguageServerPortResolver)(getLanguageServerPort);
    (0, customIpc_1.registerCustomModelHandlers)();
    // Registered before the vendor's ready callback, without replacing its startup,
    // updater, WSL integration, certificate policy, or window configuration.
    void electron_1.app.whenReady().then(() => {
        // Linux: tell the user when a package upgrade removed the patch under the running app (#115).
        (0, patchWatch_1.startPatchWatch)();
        electron_1.session.defaultSession.webRequest.onBeforeRequest((details, callback) => {
            const proxyPort = (0, proxy_1.getProxyPort)();
            const lsPort = getLanguageServerPort();
            if (!proxyPort || !lsPort)
                return callback({});
            const url = new URL(details.url);
            if (!['http:', 'https:'].includes(url.protocol) ||
                !['127.0.0.1', 'localhost'].includes(url.hostname) ||
                Number(url.port) !== lsPort) {
                return callback({});
            }
            if (/(?:\/|\.)LanguageServerService\/SetCloudCodeURL$/.test(url.pathname)) {
                callback({ cancel: true });
            }
            else if (/(?:\/|\.)LanguageServerService\/GetAvailableModels$/.test(url.pathname)) {
                callback({
                    redirectURL: `http://127.0.0.1:${proxyPort}/GetAvailableModels?ls=${encodeURIComponent(details.url)}`,
                });
            }
            else
                callback({});
        });
    });
    electron_1.app.on('browser-window-created', (_event, win) => {
        win.webContents.on('did-fail-load', (_event, code, description, _url, isMainFrame) => {
            if (!isMainFrame || code === -3 || win.isDestroyed())
                return;
            console.error('[Model Patch] Desktop page failed to load:', code, description);
            electron_1.dialog.showErrorBox('Antigravity could not load', `${description} (${code})\n\nCheck the Electron and language-server logs. ` +
                'If this began after an update, reinstall a clean vendor build and run the patch preflight again.');
        });
        win.webContents.on('preload-error', (_event, _preload, error) => {
            console.error('[Model Patch] Preload failed:', error);
        });
    });
    electron_1.app.on('will-quit', () => {
        void (0, proxy_1.stopProxy)();
    });
}
//# sourceMappingURL=desktop.js.map