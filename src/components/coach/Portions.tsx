import Counter from "@/components/Counter";
import { isEgg } from "@/lib/dietPlanEngine";
import type { FoodRequest } from "@/lib/foodRequests";

/** A planned food of one day: `from` is the plan's portion, `to` the one for that day. In grams. */
export type Portion = { id: string; meal: string; name: string; from: number; to: number };

export const portionFit = (items: Portion[]): FoodRequest["fit"] =>
  Object.fromEntries(items.map((it) => [it.id, { name: it.name, from: it.from, to: it.to, coach: true as const }]));

/** Foods of a day whose portions the coach can change. */
export default function Portions({ items, onSet }: { items: Portion[]; onSet: (id: string, grams: number) => void }) {
  return (
    <ul className="divide-y divide-line">
      {items.map((it) => {
        const size = isEgg(it.name) ? 50 : it.from < 30 ? 5 : 10;
        const set = (to: number) => onSet(it.id, Math.min(2000, Math.max(0, Math.round(to))));
        return (
          <li key={it.id} className="flex items-center justify-between gap-3 py-2 text-sm">
            <span className="min-w-0">
              {it.name}
              <span className="block text-xs text-muted">{it.meal}{it.to !== it.from && <span className="text-accent"> · was {it.from}g</span>}</span>
            </span>
            <Counter label={`${it.name} for ${it.meal}, in grams`} value={it.to} onLess={() => set(it.to - size)} onMore={() => set(it.to + size)} onType={set} />
          </li>
        );
      })}
    </ul>
  );
}
