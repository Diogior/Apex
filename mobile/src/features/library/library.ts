// Exercise library (step 7e): browsing and filtering the shared catalog. Pure helpers; the
// screens live in app/workout/library*.
import { EQUIPMENT_PRESETS, isAvailable, type CatalogExercise } from '@/domain';

export type LibraryFilter = { query: string; muscle: string | null; equipment: string | null; availableOnly: boolean; customOnly: boolean };

export const emptyLibraryFilter: LibraryFilter = { query: '', muscle: null, equipment: null, availableOnly: false, customOnly: false };

/** The kit your equipment setting makes available, for the "Available with my gym" filter. */
export function availableKit(equipment: string | string[] | undefined): string[] {
  if (Array.isArray(equipment)) return equipment;
  return EQUIPMENT_PRESETS[equipment ?? 'full_gym'] ?? EQUIPMENT_PRESETS.full_gym;
}

/** Trainable exercises (no mobility drills), matching the search text, muscle, equipment and gym filters. */
export function filterExercises(list: CatalogExercise[], filter: LibraryFilter, kit: string[]): CatalogExercise[] {
  const q = filter.query.trim().toLowerCase();
  return list.filter((e) => {
    if (e.kind === 'mobility') return false;
    if (q && !e.name.toLowerCase().includes(q)) return false;
    if (filter.muscle && !e.primary.includes(filter.muscle as never) && !e.secondary.includes(filter.muscle as never)) return false;
    if (filter.equipment && e.equipment !== filter.equipment) return false;
    if (filter.availableOnly && !isAvailable(e, kit)) return false;
    if (filter.customOnly && !e.custom) return false;
    return true;
  });
}
