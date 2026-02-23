import { useState, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Badge } from "@/components/ui/badge";
import { AlertTriangle, Check, Package } from "lucide-react";
import type { Tables } from "@/integrations/supabase/types";

type Order = Tables<"orders">;

interface MaterialDeficitProps {
  orders: Order[];
}

interface DeficitItem {
  material_name: string;
  total_required: number;
  total_received: number;
  deficit: number;
  unit: string;
  order_count: number;
  orders: { id: string; order_number: number; client_name: string; qty_required: number; qty_received: number }[];
}

export function MaterialDeficit({ orders }: MaterialDeficitProps) {
  const [deficits, setDeficits] = useState<DeficitItem[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => { fetchDeficits(); }, [orders]);

  const fetchDeficits = async () => {
    setLoading(true);
    const activeOrders = orders.filter(o => !["archived", "lost"].includes(o.status));
    if (activeOrders.length === 0) { setDeficits([]); setLoading(false); return; }

    const { data: mats } = await supabase.from("supply_materials").select("*")
      .in("order_id", activeOrders.map(o => o.id));

    if (!mats || mats.length === 0) { setDeficits([]); setLoading(false); return; }

    // Group by material_name
    const grouped: Record<string, DeficitItem> = {};
    for (const m of mats) {
      const key = m.material_name.toLowerCase().trim();
      if (!grouped[key]) {
        grouped[key] = { material_name: m.material_name, total_required: 0, total_received: 0, deficit: 0, unit: m.unit, order_count: 0, orders: [] };
      }
      grouped[key].total_required += m.qty_required;
      grouped[key].total_received += m.qty_received;
      grouped[key].order_count++;
      const ord = orders.find(o => o.id === m.order_id);
      if (ord) {
        grouped[key].orders.push({
          id: ord.id, order_number: ord.order_number, client_name: ord.client_name,
          qty_required: m.qty_required, qty_received: m.qty_received,
        });
      }
    }

    const result = Object.values(grouped)
      .map(g => ({ ...g, deficit: g.total_required - g.total_received }))
      .filter(g => g.deficit > 0)
      .sort((a, b) => b.deficit - a.deficit);

    setDeficits(result);
    setLoading(false);
  };

  if (loading) return <div className="text-center py-8 text-muted-foreground text-sm">Анализ материалов...</div>;

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-2">
        {deficits.length > 0 ? (
          <Badge variant="destructive" className="gap-1"><AlertTriangle className="h-3 w-3" /> Дефицит: {deficits.length} позиций</Badge>
        ) : (
          <Badge variant="outline" className="gap-1 text-emerald-600"><Check className="h-3 w-3" /> Все материалы в наличии</Badge>
        )}
      </div>

      {deficits.length === 0 ? (
        <div className="text-center py-8 text-muted-foreground text-sm">
          <Package className="h-8 w-8 mx-auto mb-2 opacity-30" />
          Все материалы по активным заказам обеспечены
        </div>
      ) : (
        <div className="space-y-3">
          {deficits.map((d, i) => (
            <div key={i} className="border rounded-lg p-3 space-y-2">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <AlertTriangle className="h-4 w-4 text-destructive" />
                  <span className="font-semibold text-sm">{d.material_name}</span>
                  <Badge variant="destructive" className="text-[10px]">−{d.deficit} {d.unit}</Badge>
                </div>
                <div className="text-xs text-muted-foreground">
                  Нужно: {d.total_required} · Получено: {d.total_received} {d.unit}
                </div>
              </div>
              <div className="pl-6 space-y-1">
                {d.orders.map((o, j) => (
                  <div key={j} className="flex items-center gap-2 text-xs text-muted-foreground">
                    <span className="text-primary font-mono font-semibold">ID{o.order_number}</span>
                    <span>{o.client_name}</span>
                    <span className="ml-auto tabular-nums">
                      {o.qty_received}/{o.qty_required} {d.unit}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
