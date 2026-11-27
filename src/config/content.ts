import type { ChapterId } from './movement';

export interface ChapterContent {
  id: ChapterId;
  indexLabel: string;
  eyebrow: string;
  title: string;
  description: string;
  panelSide: 'left' | 'right';
}

export interface SpecMetric {
  label: string;
  value: string;
}

export interface SpecimenSpec {
  id: 'titanium' | 'gold' | 'ruby' | 'sapphire';
  name: string;
  composition: string;
  finish: string;
  hardness: string;
}

export interface StrapOption {
  id: 'obsidian-calf' | 'graphite-cordura' | 'espresso-alligator';
  label: string;
  color: string;
  roughness: number;
}

export const BRAND = {
  name: 'Atelier Meridian',
  calibre: 'Calibre M-01',
  origin: 'Geneva',
  tagline: 'Skeleton Flying Tourbillon',
} as const;

export const NAV_LINKS: readonly { id: ChapterId; label: string }[] = [
  { id: 'anatomy', label: 'Anatomy' },
  { id: 'cadence', label: 'Cadence' },
  { id: 'metallurgy', label: 'Metallurgy' },
  { id: 'commission', label: 'Commission' },
] as const;

export const CALIBRE_SPECS: readonly SpecMetric[] = [
  { label: 'Frequency', value: '28,800 vph · 4 Hz (36,000 vph · 5 Hz boost)' },
  { label: 'Tourbillon', value: '1 rev / min · 6°/s flying cage' },
  { label: 'Power Reserve', value: '96 hours' },
  { label: 'Jewels', value: '33 synthetic rubies' },
  { label: 'Components', value: '312 hand-finished parts' },
  { label: 'Case Dimensions', value: '41.0 × 11.0 mm · 49.0 mm lug-to-lug' },
] as const;

export const CHAPTERS: readonly ChapterContent[] = [
  {
    id: 'genesis',
    indexLabel: '01',
    eyebrow: 'Genesis',
    title: 'Calibre M-01',
    description:
      'An architectural skeleton tourbillon stripped to graphite structure, bone indices, and 18k champagne kinematics—built around the vertical Meridian plane.',
    panelSide: 'right',
  },
  {
    id: 'anatomy',
    indexLabel: '02',
    eyebrow: 'Anatomy',
    title: 'Seven Layers of Zero-Friction Geometry',
    description:
      'Scroll separates all seven axial strata along the Meridian axis. Isolate any layer or sweep the section plane to inspect the skeletonized bridges and meshing train.',
    panelSide: 'left',
  },
  {
    id: 'cadence',
    indexLabel: '03',
    eyebrow: 'Cadence',
    title: 'Calibrated Isochronism',
    description:
      'Compare 28,800 vph (4 Hz) against 36,000 vph (5 Hz) at 1/8× slow motion so every escapement impulse and Archimedean hairspring breath reads cleanly.',
    panelSide: 'right',
  },
  {
    id: 'metallurgy',
    indexLabel: '04',
    eyebrow: 'Metallurgy',
    title: 'Four Distinct Surfaces',
    description:
      'Grade 5 brushed titanium houses 18k champagne gear wheels, synthetic corundum bearings at 1.76 IOR, and a domed sapphire crystal.',
    panelSide: 'left',
  },
  {
    id: 'commission',
    indexLabel: '05',
    eyebrow: 'Commission',
    title: 'Assembled for the Wrist',
    description:
      'Witness all 312 components converge onto the fitted strap and reserve an allocation from the Geneva workshop.',
    panelSide: 'right',
  },
] as const;

export const SPECIMENS: readonly SpecimenSpec[] = [
  {
    id: 'titanium',
    name: 'Grade 5 Titanium',
    composition: 'Ti-6Al-4V Alloy',
    finish: 'Radial Satin Brush',
    hardness: '349 HV',
  },
  {
    id: 'gold',
    name: '18k Champagne Gold',
    composition: 'Au 750 · Pd · Cu',
    finish: 'Circular Graining',
    hardness: '165 HV',
  },
  {
    id: 'ruby',
    name: 'Synthetic Ruby',
    composition: 'Al₂O₃ : Cr³⁺ Corundum',
    finish: 'Olive-Drilled Polish',
    hardness: '2,000 HV',
  },
  {
    id: 'sapphire',
    name: 'Sapphire Crystal',
    composition: 'Monocrystalline Al₂O₃',
    finish: 'Double-Sided AR Dome',
    hardness: '2,200 HV',
  },
] as const;

export const STRAP_OPTIONS: readonly StrapOption[] = [
  {
    id: 'obsidian-calf',
    label: 'Obsidian Barénia Calfskin',
    color: '#17171c',
    roughness: 0.72,
  },
  {
    id: 'graphite-cordura',
    label: 'Graphite Technical Weave',
    color: '#25262e',
    roughness: 0.84,
  },
  {
    id: 'espresso-alligator',
    label: 'Umber Matte Alligator',
    color: '#2b2019',
    roughness: 0.65,
  },
] as const;
