/** Transport-independent addon actions shared by Electron IPC and the local IDE manager. */
import type { createModelManager } from './modelManagement';
import { getDiagnostics, clearDiagnostics, getRecentModelNames } from './diagnostics';
import * as fs from 'node:fs';
import * as path from 'node:path';
import { ADDON_SETTINGS_FILE, parseAddonSettings, readAddonSettings } from './addonSettings';
import { writeJsonAtomic } from './modelStore';
import { allocateModelIdentities } from './modelIdentity';
import { nativeCatalogCapabilities, nativeModelExperiments, type CustomModelConfig } from './proxy/modelUtils';
import { getContextInformation } from './chatContext';
import { decodeSecret } from './modelStore';

export function createModelActions(
  manager: ReturnType<typeof createModelManager>,
): Record<string, (...args: unknown[]) => unknown> {
  return {
    'storage:get-custom-models': () => {
      const models = manager.store.list();
      const uniqueModels: typeof models = [];
      const seenNames = new Set<string>();
      for (const model of models) {
        if (typeof model.name === 'string' && model.name && !seenNames.has(model.name)) {
          seenNames.add(model.name);
          uniqueModels.push(model);
        }
      }
      // The proxy and both management transports share the same persistent
      // native identity registry. Do not regenerate enum IDs in the renderer.
      let identities: ReturnType<typeof allocateModelIdentities> = [];
      let identityError: string | undefined;
      try {
        identities = allocateModelIdentities(path.dirname(manager.store.filename), uniqueModels);
      } catch (error) {
        // Listing/editing saved providers remains possible when the identity
        // registry is unavailable; native injection must fail closed.
        identityError =
          (error instanceof Error ? error.message.replace(/[\u0000-\u001f\u007f]/g, ' ').slice(0, 512) : '') ||
          'Native model identity metadata is unavailable. Retry after resolving the local metadata error.';
      }
      const byName = new Map(identities.map((identity) => [identity.name, identity]));
      const recent = getRecentModelNames();
      const rank = (name: string) => {
        const index = recent.indexOf(name);
        return index < 0 ? recent.length : index;
      };
      const assignedNames = new Set<string>();
      return models
        .map((model) => {
          const isFirstOccurrence =
            typeof model.name === 'string' && model.name.length > 0 && !assignedNames.has(model.name);
          if (isFirstOccurrence) assignedNames.add(model.name);
          const identity = isFirstOccurrence ? byName.get(model.name) : undefined;
          const capabilities = nativeCatalogCapabilities(model as CustomModelConfig);
          return {
            ...model,
            nativeCatalogId: identity?.catalogId,
            nativeModelId: identity?.placeholderId,
            nativePickerAvailable: !!identity?.placeholderId,
            nativeContextWindow: capabilities.maxTokens,
            nativeMaxOutputTokens: capabilities.maxOutputTokens,
            nativeModelExperiments: nativeModelExperiments(model as CustomModelConfig),
            nativePickerError: identity?.placeholderId
              ? undefined
              : !isFirstOccurrence
                ? 'Duplicate model name in configuration; only the first entry is active in the native picker.'
                : identityError ||
                  'Native model picker capacity reached; direct API alias remains available. 651 supported slots include native reservations and retained deleted models.',
          };
        })
        .sort((a, b) => rank(a.name) - rank(b.name));
    },
    'storage:save-custom-model': manager.saveModel,
    'storage:delete-custom-model': (name: string) => {
      manager.store.delete(name);
      return { success: true };
    },
    'storage:test-model-connection': manager.testModel,
    'storage:test-model-generation': manager.testGeneration,
    'storage:create-effort-variants': manager.createEffortVariants,
    'storage:get-provider-presets': manager.presets,
    'storage:discover-models': manager.discoverModels,
    'storage:discover-local': manager.discoverLocal,
    'storage:export-custom-models': () => manager.store.export(),
    'storage:import-custom-models': (payload) => ({ success: true, count: manager.store.import(payload) }),
    'storage:get-gateway': manager.getGateway,
    'storage:save-gateway': manager.saveGateway,
    'storage:test-gateway': manager.testGateway,
    'storage:import-gateway-models': manager.importGatewayModels,
    'storage:open-gateway-dashboard': manager.openDashboard,
    'storage:google-login': manager.googleLogin,
    'storage:google-login-cancel': manager.googleLoginCancel,
    'storage:google-test-account': manager.googleTestAccount,
    'storage:google-account-prepare': manager.googlePrepareAccount,
    'storage:google-pool-status': manager.googlePoolStatus,
    'storage:google-link-account': manager.googleLinkAccount,
    'storage:google-select-account': manager.googleSelectAccount,
    'storage:google-remove-account': manager.googleRemoveAccount,
    'storage:get-diagnostics': getDiagnostics,
    'storage:clear-diagnostics': clearDiagnostics,
    'storage:get-chat-context-usage': (payload?: unknown) =>
      getContextInformation(payload, path.dirname(manager.store.filename), manager.store.list()),
    'storage:get-offline-mode': () => {
      const settingsPath = path.join(path.dirname(manager.store.filename), ADDON_SETTINGS_FILE);
      const settings = readAddonSettings(fs, settingsPath);
      return { ok: true, success: true, offlineMode: Boolean(settings.offlineMode) };
    },
    'storage:set-offline-mode': (payload?: unknown) => {
      const rec = payload && typeof payload === 'object' ? (payload as Record<string, unknown>) : {};
      const nextOffline = Boolean(rec.offlineMode ?? rec.enabled);
      const settingsPath = path.join(path.dirname(manager.store.filename), ADDON_SETTINGS_FILE);
      const existing = readAddonSettings(fs, settingsPath);
      const merged: Record<string, unknown> = {
        hiddenNativeModels: existing.hiddenNativeModels,
        subagentTierMap: existing.subagentTierMap,
        subagentTypeMap: existing.subagentTypeMap,
        modelAliases: existing.modelAliases,
        ...(existing.nativeOverflowModel ? { nativeOverflowModel: existing.nativeOverflowModel } : {}),
        offlineMode: nextOffline,
      };
      const normalized = parseAddonSettings(JSON.stringify(merged));
      writeJsonAtomic(settingsPath, normalized);
      return { ok: true, success: true, offlineMode: Boolean(normalized.offlineMode) };
    },
    'storage:get-omniswarm-quota': async (payload?: unknown) => {
      const opts = payload && typeof payload === 'object' ? (payload as { refresh?: unknown }) : {};
      const forceRefresh = opts.refresh === true || opts.refresh === 1 || opts.refresh === '1';
      const models = manager.store.read();
      const target = models.find((m) => {
        if (m.enabled === false) return false;
        const label = `${m.name || ''} ${m.displayName || ''} ${m.description || ''}`.toLowerCase();
        if (label.includes('omniswarm')) return true;
        try {
          const u = new URL(m.apiUrl || '');
          return ['127.0.0.1', 'localhost'].includes(u.hostname) && u.port === '8081';
        } catch {
          return false;
        }
      });
      if (!target || !target.apiUrl) {
        return { ok: false, error: 'Tidak ada model OmniSwarm yang dikonfigurasi.' };
      }
      let origin = '';
      try {
        origin = new URL(target.apiUrl).origin;
      } catch {
        return { ok: false, error: 'URL OmniSwarm tidak valid.' };
      }
      const headers: Record<string, string> = { Accept: 'application/json', 'Cache-Control': 'no-cache' };
      const rawKey = decodeSecret(target.apiKey, manager.store.codec);
      if (rawKey && rawKey !== 'none') headers.Authorization = `Bearer ${rawKey}`;
      const quotaUrl = `${origin}/v1/quota${forceRefresh ? '?refresh=1' : ''}`;
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), forceRefresh ? 16000 : 12000);
      try {
        const res = await fetch(quotaUrl, { headers, cache: 'no-store', signal: controller.signal });
        if (!res.ok) {
          return {
            ok: false,
            endpoint: `${origin}/v1/quota`,
            status: res.status,
            error:
              res.status === 404
                ? 'OmniSwarm belum memiliki endpoint /v1/quota — restart menggunakan build OmniSwarm terbaru.'
                : res.status === 401
                  ? 'API key OmniSwarm ditolak (401).'
                  : `Gagal membaca kuota OmniSwarm (HTTP ${res.status}).`,
          };
        }
        const data = (await res.json()) as { accounts?: unknown[]; synced_at?: number; checked_at?: number };
        return {
          ok: true,
          endpoint: `${origin}/v1/quota`,
          synced_at: typeof data.synced_at === 'number' ? data.synced_at : 0,
          checked_at: typeof data.checked_at === 'number' ? data.checked_at : Math.floor(Date.now() / 1000),
          accounts: Array.isArray(data.accounts) ? data.accounts : [],
        };
      } catch (err) {
        return {
          ok: false,
          endpoint: `${origin}/v1/quota`,
          error:
            err instanceof Error && err.name === 'AbortError'
              ? 'Timeout menghubungi OmniSwarm.'
              : 'OmniSwarm tidak berjalan atau tidak dapat dijangkau.',
        };
      } finally {
        clearTimeout(timer);
      }
    },
    'storage:omniswarm-native-login': async (
      _: unknown,
      payload?: unknown,
    ) => {
      const opts =
        payload && typeof payload === 'object'
          ? (payload as { provider?: unknown; label?: unknown })
          : {};
      const rawProv = typeof opts.provider === 'string' ? opts.provider.trim().toLowerCase() : 'gemini';
      const provider = rawProv === 'openai' || rawProv === 'claude' || rawProv === 'muse' ? rawProv : 'gemini';
      const label = typeof opts.label === 'string' ? opts.label.trim() : '';
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 310000);
      try {
        const res = await fetch('http://127.0.0.1:8765/api/omni/native-login', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
          body: JSON.stringify({
            provider,
            new_account: true,
            ...(label ? { label } : {}),
          }),
          signal: controller.signal,
        });
        const data = (await res.json().catch(() => ({}))) as {
          ok?: boolean;
          account_id?: string;
          tier?: string;
          error?: string;
        };
        if (!res.ok || !data.ok) {
          return {
            ok: false,
            provider,
            error: data.error || `Login ${provider.toUpperCase()} gagal (HTTP ${res.status}).`,
          };
        }
        return {
          ok: true,
          provider,
          account_id: data.account_id,
          tier: data.tier,
        };
      } catch (err) {
        return {
          ok: false,
          provider,
          error:
            err instanceof Error && err.name === 'AbortError'
              ? 'Timeout menunggu login browser.'
              : 'OmniSwarm (:8765) tidak berjalan atau tidak dapat dijangkau.',
        };
      } finally {
        clearTimeout(timer);
      }
    },
  };
}
