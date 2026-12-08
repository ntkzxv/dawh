export const MANAGED_MODULE_KEYS = ["datacenter", "warehouse", "sales", "reports"] as const;

// Modules not in use yet: hidden from the UI, kept in the API and DB. Remove a key to show it again.
export const HIDDEN_MODULE_KEYS: readonly string[] = ["datacenter", "reports"];

export type ManagedModuleKey = (typeof MANAGED_MODULE_KEYS)[number];

export type ModuleStatus = {
  moduleKey: ManagedModuleKey;
  isEnabled: boolean;
  maintenanceReason: string | null;
  updatedAt: string;
};

export type ModuleStatusHistoryItem = {
  id: number;
  moduleKey: ManagedModuleKey;
  previousEnabled: boolean;
  isEnabled: boolean;
  reason: string | null;
  actor: string;
  changedAt: string;
};
