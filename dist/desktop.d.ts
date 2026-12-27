/**
 * Freeze vendor electron-updater on patched installations so silent background updates
 * cannot overwrite app.asar and erase the patch on exit. Controlled by `blockAutoUpdate`
 * in addon_settings.json (defaults to true).
 */
export declare function applyAutoUpdateGuard(): boolean;
export declare function install(getLanguageServerPort: () => number): void;
//# sourceMappingURL=desktop.d.ts.map