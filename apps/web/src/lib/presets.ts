import {
  PRESET_SEEDS,
  PRESET_SEED_TAG_PREFIX,
  getPresetSeedById,
} from '@shared/constants/defaults';
import type { LayoutPreset, PresetSeed, WidgetConfig } from '@shared/types/layout.types';
import { layoutRepository } from '@/lib/repositories/layoutRepository';

const LEGACY_DEFAULT_SEED_ID = 'solo-hud';

function seedTag(presetId: string): string {
  return `${PRESET_SEED_TAG_PREFIX}${presetId}`;
}

function cloneWidgets(widgets: WidgetConfig[]): WidgetConfig[] {
  return widgets.map((widget) => ({
    ...widget,
    position: { ...widget.position },
    config: { ...widget.config },
  }));
}

function resolveLayoutSeedId(layout: LayoutPreset): string | null {
  if (layout.presetId) return layout.presetId;

  const taggedSeed = layout.tags.find((tag) => tag.startsWith(PRESET_SEED_TAG_PREFIX));
  if (taggedSeed) {
    return taggedSeed.slice(PRESET_SEED_TAG_PREFIX.length) || null;
  }

  return null;
}

function toCreateLayoutInput(seed: PresetSeed, isDefault: boolean) {
  return {
    presetId: seed.id,
    name: seed.name,
    description: seed.description,
    isDefault,
    tags: [...new Set([...seed.tags, 'seed-pack', seedTag(seed.id)])],
    widgets: cloneWidgets(seed.widgets),
    gridCols: seed.gridCols,
    gridRowHeight: seed.gridRowHeight,
    theme: seed.theme,
    accentColor: seed.accentColor,
  };
}

export interface SeedPresetCollection {
  layouts: LayoutPreset[];
  layoutBySeedId: Record<string, LayoutPreset>;
}

export function resolveActiveSeedPresetId(layouts: LayoutPreset[]): string | null {
  const defaultLayout = layouts.find((layout) => layout.isDefault);
  if (!defaultLayout) return null;
  return resolveLayoutSeedId(defaultLayout);
}

export async function ensureSeedPresets(userId: string): Promise<SeedPresetCollection> {
  const existingLayouts = await layoutRepository.list(userId, { limit: 200 });
  const hasDefault = existingLayouts.some((layout) => layout.isDefault);

  const layoutBySeedId: Record<string, LayoutPreset> = {};
  for (const layout of existingLayouts) {
    const presetId = resolveLayoutSeedId(layout);
    if (!presetId) continue;
    if (!layoutBySeedId[presetId]) {
      layoutBySeedId[presetId] = layout;
    }
  }

  const missingSeeds = PRESET_SEEDS.filter((seed) => !layoutBySeedId[seed.id]);
  if (missingSeeds.length > 0) {
    const created = await layoutRepository.createMany(
      userId,
      missingSeeds.map((seed, index) => toCreateLayoutInput(seed, !hasDefault && index === 0))
    );

    for (const layout of created) {
      const presetId = resolveLayoutSeedId(layout);
      if (presetId) {
        layoutBySeedId[presetId] = layout;
      }
    }

    return {
      layouts: [...existingLayouts, ...created],
      layoutBySeedId,
    };
  }

  return {
    layouts: existingLayouts,
    layoutBySeedId,
  };
}

export async function applySeedPreset(userId: string, presetId: string): Promise<LayoutPreset> {
  const seed = getPresetSeedById(presetId);
  if (!seed) {
    throw new Error(`Unknown preset '${presetId}'.`);
  }

  const { layoutBySeedId } = await ensureSeedPresets(userId);
  const target = layoutBySeedId[presetId];
  if (!target) {
    throw new Error(`Preset '${presetId}' is unavailable for this user.`);
  }

  await layoutRepository.update(userId, target.id, {
    presetId: seed.id,
    name: seed.name,
    description: seed.description,
    tags: [...new Set([...target.tags, 'seed-pack', seedTag(seed.id)])],
    widgets: cloneWidgets(seed.widgets),
    gridCols: seed.gridCols,
    gridRowHeight: seed.gridRowHeight,
    theme: seed.theme,
    accentColor: seed.accentColor,
  });

  await layoutRepository.setDefaultLayout(userId, target.id);

  const refreshed = await layoutRepository.getById(userId, target.id);
  if (!refreshed) {
    throw new Error(`Preset '${presetId}' could not be loaded after apply.`);
  }

  return refreshed;
}

export function getDefaultSeedPresetId(): string {
  return (
    getPresetSeedById(LEGACY_DEFAULT_SEED_ID)?.id ?? PRESET_SEEDS[0]?.id ?? LEGACY_DEFAULT_SEED_ID
  );
}
