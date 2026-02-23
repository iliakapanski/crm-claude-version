import { useState, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Search, Package, DollarSign } from "lucide-react";
import { format } from "date-fns";
import { ru } from "date-fns/locale";
import type { Tables } from "@/integrations/supabase/types";

type Order = Tables<"orders">;

interface PurchaseHistoryProps {
  orders: Order[];
}

interface MaterialRecord {
  id: string;
  order_id: string;
  material_name: string;
  unit: string;
  qty_required: number;
  qty_received: number;
  supplier: string | null;
  supplier_id: string | null;
  price: number;
  status: string;
  created_at: string;
}

interface Supplier { id: string; name: string; }

export function PurchaseHistory({ orders }: PurchaseHistoryProps) {
  const [materials, setMaterials] = useState<MaterialRecord[]>([]);
  const [suppliers, setSuppliers] = useState<Supplier[]>([]);
  const [search, setSearch] = useState("");
  const [filterSupplier, setFilterSupplier] = useState("");

  useEffect(() => {
    fetchAll();
  }, []);

  const fetchAll = async () => {
    const { data: mats } = await supabase.from("supply_materials").select("*").order("created_at", { ascending: false });
    setMaterials((mats as MaterialRecord[]) || []);
    const { data: sups } = await supabase.from("suppliers").select("id, name").order("name");
    setSuppliers((sups as Supplier[]) || []);
  };

  const filtered = materials.filter(m => {
    if (filterSupplier && m.supplier_id !== filterSupplier && m.supplier !== suppliers.find(s => s.id === filterSupplier)?.name) return false;
    if (!search.trim()) return true;
    const q = search.toLowerCase();
    return m.material_name.toLowerCase().includes(q) || (m.supplier?.toLowerCase().includes(q) ?? false);
  });

  const getOrderLabel = (orderId: string) => {
    const o = orders.find(x => x.id === orderId);
    return o ? `ID${o.order_number} — ${o.client_name}` : orderId.slice(0, 8);
  };

  const totalSpent = filtered.reduce((s, m) => s + m.qty_received * (m.price || 0), 0);

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-3 flex-wrap">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input value={search} onChange={e => setSearch(e.target.value)} placeholder="Поиск по материалу или поставщику..." className="pl-9" />
        </div>
        <select value={filterSupplier} onChange={e => setFilterSupplier(e.target.value)}
          className="h-10 rounded-md border border-input bg-background px-3 text-sm min-w-[180px]">
          <option value="">Все поставщики</option>
          {suppliers.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
        </select>
        <div className="flex gap-2">
          <Badge variant="outline" className="gap-1"><Package className="h-3 w-3" /> Записей: {filtered.length}</Badge>
          {totalSpent > 0 && (
            <Badge variant="secondary" className="gap-1"><DollarSign className="h-3 w-3" /> Сумма: {totalSpent.toLocaleString("ru-RU")} ₸</Badge>
          )}
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="text-center py-8 text-muted-foreground text-sm">Нет записей о закупках</div>
      ) : (
        <div className="border rounded-md overflow-hidden">
          <div className="grid bg-muted/50 border-b text-[10px] font-semibold text-muted-foreground"
            style={{ gridTemplateColumns: "1fr 80px 70px 70px 90px 80px 90px" }}>
            <div className="px-3 py-2">Материал</div>
            <div className="px-2 py-2">Заказ</div>
            <div className="px-2 py-2 text-right">Нужно</div>
            <div className="px-2 py-2 text-right">Получ.</div>
            <div className="px-2 py-2">Поставщик</div>
            <div className="px-2 py-2">Статус</div>
            <div className="px-2 py-2">Дата</div>
          </div>
          <div className="divide-y max-h-[500px] overflow-y-auto">
            {filtered.map(m => (
              <div key={m.id} className="grid items-center text-xs"
                style={{ gridTemplateColumns: "1fr 80px 70px 70px 90px 80px 90px" }}>
                <div className="px-3 py-2 font-medium">{m.material_name}</div>
                <div className="px-2 py-2 text-primary font-mono">{getOrderLabel(m.order_id).split(" — ")[0]}</div>
                <div className="px-2 py-2 text-right tabular-nums">{m.qty_required}</div>
                <div className="px-2 py-2 text-right tabular-nums">{m.qty_received}</div>
                <div className="px-2 py-2 text-muted-foreground truncate">{m.supplier || "—"}</div>
                <div className="px-2 py-2">
                  <Badge variant={m.status === "received" ? "default" : "secondary"} className="text-[10px] rounded-full">
                    {m.status === "received" ? "Получено" : m.status === "partial" ? "Частично" : "Ожидает"}
                  </Badge>
                </div>
                <div className="px-2 py-2 text-muted-foreground">{format(new Date(m.created_at), "dd.MM.yy", { locale: ru })}</div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
