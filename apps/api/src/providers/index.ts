import { cpxAdapter } from './cpx.adapter';
import { bitlabsAdapter } from './bitlabs.adapter';
import { lootablyAdapter } from './lootably.adapter';
import { offerwallAdapter } from './offerwall.adapter';
import type { ProviderAdapter, ProviderName } from './types';

const registry: Record<ProviderName, ProviderAdapter> = {
  cpx: cpxAdapter,
  bitlabs: bitlabsAdapter,
  lootably: lootablyAdapter,
  offerwall: offerwallAdapter,
};

export function getAdapter(name: string): ProviderAdapter | null {
  const key = name.toLowerCase() as ProviderName;
  return registry[key] ?? null;
}

export function listAdapterNames(): ProviderName[] {
  return Object.keys(registry) as ProviderName[];
}

export type { ProviderAdapter, ProviderName } from './types';