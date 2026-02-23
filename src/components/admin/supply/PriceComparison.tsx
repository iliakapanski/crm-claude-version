import { useState, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Search, TrendingDown, Star } from "lucide-react";

interface Supplier { id: string; name: string; }
interface PriceEntry { id: string; supplier_id: string; material_name: string; price: number; unit: string; currency: string; }

interface GroupedMaterial {
  material_name: string;
  prices: { supplier_name: string; price: number; unit: string; currency: string }[];
  best_price: number;
}

export function PriceComparison() {
  const [suppliers, setSuppliers] = useState<Supplier[]>([]);
  const [prices, setPrices] = useState<PriceEntry[]>([]);
  const [search, setSearch] = useState("");

  useEffect(() => {
    supabase.from("suppliers").select("id, name").order("name").then(({ data }) => setSuppliers((data as Supplier[]) || []));
    supabase.from("supplier_prices").select("*").then(({ data }) => setPrices((data as PriceEntry[]) || []));
  }, []);

  // Group by material
  const grouped: GroupedMaterial[] = [];
  const materialMap: Record<string, GroupedMaterial> = {};
  for (const p of prices) {
    const key = p.material_name.toLowerCase().trim();
    if (!materialMap[key]) {
      materialMap[key] = { material_name: p.material_name, prices: [], best_price: Infinity };
      grouped.push(materialMap[key]);
    }
    const supplierName = suppliers.find(s => s.id === p.supplier_id)?.name || "Неизвестный";
    materialMap[key].prices.push({ supplier_name: supplierName, price: p.price, unit: p.unit, currency: p.currency });
    if (p.price > 0 && p.price < materialMap[key].best_price) materialMap[key].best_price = p.price;
  }

  // Only show materials with 2+ suppliers
  const comparable = grouped
    .filter(g => g.prices.length >= 2)
    .filter(g => !search.trim() || g.material_name.toLowerCase().includes(search.toLowerCase()))
    .sort((a, b) => a.material_name.localeCompare(b.material_name));

  const allFiltered = grouped
    .filter(g => !search.trim() || g.material_name.toLowerCase().includes(search.toLowerCase()))
    .sort((a, b) => a.material_name.localeCompare(b.material_name));

  return (
    <div className="space-y-4">
      <div className="relative">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
        <Input value={search} onChange={e => setSearch(e.target.value)} placeholder="Поиск материала для сравнения..." className="pl-9" />
      </div>

      <div className="flex gap-2">
        <Badge variant="outline">Материалов: {allFiltered.length}</Badge>
        <Badge variant="secondary" className="gap-1"><TrendingDown className="h-3 w-3" /> Сравнимых: {comparable.length}</Badge>
      </div>

      {allFiltered.length === 0 ? (
        <div className="text-center py-8 text-muted-foreground text-sm">
          Добавьте цены у разных поставщиков для сравнения
        </div>
      ) : (
        <div className="space-y-3">
          {allFiltered.map((g, i) => (
            <div key={i} className="border rounded-lg p-3">
              <div className="flex items-center gap-2 mb-2">
                <span className="font-semibold text-sm">{g.material_name}</span>
                {g.prices.length >= 2 && <Badge variant="secondary" className="text-[10px]">{g.prices.length} поставщика</Badge>}
              </div>
              <div className="space-y-1">
                {g.prices
                  .sort((a, b) => a.price - b.price)
                  .map((p, j) => {
                    const isBest = p.price === g.best_price && g.prices.length >= 2;
                    return (
                      <div key={j} className={`flex items-center gap-3 text-xs px-2 py-1.5 rounded ${isBest ? "bg-emerald-50 dark:bg-emerald-950/30" : ""}`}>
                        {isBest && <Star className="h-3 w-3 text-emerald-600 shrink-0" />}
                        <span className={`flex-1 ${isBest ? "font-semibold text-emerald-700 dark:text-emerald-400" : "text-muted-foreground"}`}>{p.supplier_name}</span>
                        <span className={`font-mono tabular-nums ${isBest ? "font-bold text-emerald-700 dark:text-emerald-400" : ""}`}>
                          {p.price.toLocaleString("ru-RU")} {p.currency}/{p.unit}
                        </span>
                      </div>
                    );
                  })}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
