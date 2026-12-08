import {
  Boxes,
  Car,
  Compass,
  Cpu,
  Crosshair,
  Gamepad2,
  LayoutGrid,
  Shield,
  Smartphone,
  Swords,
  Tv,
} from 'lucide-react';
import type { GameCategorySlug } from '../core/types';

export const STORE_CATEGORIES: Array<{
  slug: 'all' | GameCategorySlug;
  label: string;
  icon: typeof LayoutGrid;
}> = [
  { slug: 'all', label: 'Todos', icon: LayoutGrid },
  { slug: 'minecraft', label: 'Minecraft', icon: Boxes },
  { slug: 'gta', label: 'GTA', icon: Shield },
  { slug: 'carreras', label: 'Carreras', icon: Car },
  { slug: 'shooters', label: 'Shooters', icon: Crosshair },
  { slug: 'accion', label: 'Acción', icon: Swords },
  { slug: 'aventura', label: 'Aventura', icon: Compass },
  { slug: 'estrategia', label: 'Estrategia', icon: Cpu },
  { slug: 'emuladores', label: 'Emuladores', icon: Tv },
  { slug: 'retro', label: 'Retro', icon: Tv },
  { slug: 'android', label: 'Android', icon: Smartphone },
  { slug: 'otros', label: 'Otros', icon: Gamepad2 },
];

interface CategoryFilterProps {
  selected: 'all' | GameCategorySlug;
  onSelect: (slug: 'all' | GameCategorySlug) => void;
}

export function CategoryFilter({ selected, onSelect }: CategoryFilterProps) {
  return (
    <div className="w-full shrink-0 lg:w-52">
      <p className="mb-3 text-xs font-bold tracking-wide text-[#94A3B8]">Categorías</p>
      <div
        role="tablist"
        aria-label="Categorías de ZY CRAK STORE"
        className="flex flex-row gap-1.5 overflow-x-auto pb-2 lg:flex-col lg:overflow-visible lg:pb-0"
      >
        {STORE_CATEGORIES.map((cat) => {
          const Icon = cat.icon;
          const active = selected === cat.slug;
          return (
            <button
              key={cat.slug}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => onSelect(cat.slug)}
              className={`flex shrink-0 items-center gap-2.5 whitespace-nowrap rounded-lg px-3 py-2 text-xs font-semibold transition-colors ${
                active
                  ? 'bg-gradient-to-r from-[#39FF14]/25 via-[#39FF14]/10 to-transparent text-[#39FF14]'
                  : 'text-[#CBD5E1] hover:bg-white/5 hover:text-white'
              }`}
            >
              <Icon className={`h-3.5 w-3.5 ${active ? 'text-[#39FF14]' : 'text-[#94A3B8]'}`} />
              <span>{cat.label}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
