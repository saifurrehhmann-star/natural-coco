import type { VariationGroup } from '@/types';

/** A problem with the options that stops the product from being saved, or null. */
export function variationsError(groups: VariationGroup[]): string | null {
  for (const group of groups) {
    if (!group.name.trim()) return 'Please give every option group a name (e.g. Size).';
    const options = group.options.filter((o) => o.label.trim());
    if (options.length === 0) return `Please add at least one option to "${group.name}".`;
  }
  return null;
}

/** Trims names and drops empty option rows before saving. */
export function cleanVariations(groups: VariationGroup[]): VariationGroup[] {
  return groups.map((group) => ({
    ...group,
    name: group.name.trim(),
    options: group.options.filter((o) => o.label.trim()).map((o) => ({ ...o, label: o.label.trim() })),
  }));
}
