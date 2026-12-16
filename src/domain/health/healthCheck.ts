import type { SaveData } from '../model/saveSchema.ts';

// Import validation + health check. On load we surface basic
// save metadata and flag anomalies (missing/mismatched structure, duplicate ids,
// non-finite resource values) without mutating anything. This is a read-only
// sanity pass - deeper "broken-save diagnosis" with explanations and repairs lives
// in diagnostics.ts (+ repairOps.ts).

export interface SaveMetadata {
  vaultName: string | null;
  dwellerCount: number | null;
  itemCount: number | null;
  appVersion: string | null;
}

/** Stable codes for the wording of each issue, so the UI can localize the message. */
export type HealthIssueCode =
  'saveRootNotObject' | 'missingDwellers' | 'duplicateIds' | 'missingVault' | 'nonFiniteResource';

export interface HealthIssue {
  severity: 'error' | 'warning';
  /** English message - kept as the fallback when a translation is missing. */
  message: string;
  /** Stable code the UI translates; optional so callers/tests can build issues by hand. */
  code?: HealthIssueCode;
  /** Interpolation values for the localized message. */
  params?: Record<string, string | number>;
}

export interface HealthReport {
  metadata: SaveMetadata;
  issues: HealthIssue[];
}

function asRecord(value: unknown): Record<string, unknown> | null {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null;
}

export function checkSaveHealth(save: SaveData): HealthReport {
  const issues: HealthIssue[] = [];
  const metadata: SaveMetadata = {
    vaultName: null,
    dwellerCount: null,
    itemCount: null,
    appVersion: null,
  };

  const root = asRecord(save);
  if (!root) {
    issues.push({
      severity: 'error',
      message: 'Save root is not a JSON object.',
      code: 'saveRootNotObject',
    });
    return { metadata, issues };
  }

  if (typeof root.appVersion === 'string') metadata.appVersion = root.appVersion;

  // Dwellers
  const dwellersBlock = asRecord(root.dwellers);
  const dwellerList = dwellersBlock?.dwellers;
  if (!Array.isArray(dwellerList)) {
    issues.push({
      severity: 'error',
      message: 'Missing dwellers array (save.dwellers.dwellers).',
      code: 'missingDwellers',
    });
  } else {
    metadata.dwellerCount = dwellerList.length;
    const seen = new Set<unknown>();
    let duplicates = 0;
    for (const entry of dwellerList) {
      const id = asRecord(entry)?.serializeId;
      if (id === undefined) continue;
      if (seen.has(id)) duplicates++;
      else seen.add(id);
    }
    if (duplicates > 0) {
      issues.push({
        severity: 'warning',
        message: `${duplicates} dweller(s) share a duplicate serializeId.`,
        code: 'duplicateIds',
        params: { count: duplicates },
      });
    }
  }

  // Vault + resources
  const vault = asRecord(root.vault);
  if (!vault) {
    issues.push({
      severity: 'error',
      message: 'Missing vault object (save.vault).',
      code: 'missingVault',
    });
  } else {
    if (typeof vault.VaultName === 'string') metadata.vaultName = vault.VaultName;

    const items = asRecord(vault.inventory)?.items;
    if (Array.isArray(items)) metadata.itemCount = items.length;

    const resources = asRecord(asRecord(vault.storage)?.resources);
    if (resources) {
      for (const [key, value] of Object.entries(resources)) {
        if (typeof value === 'number' && !Number.isFinite(value)) {
          issues.push({
            severity: 'warning',
            message: `Resource "${key}" has a non-finite value (${String(value)}).`,
            code: 'nonFiniteResource',
            params: { key, value: String(value) },
          });
        }
      }
    }
  }

  return { metadata, issues };
}
