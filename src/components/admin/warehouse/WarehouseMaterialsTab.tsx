import { useState, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { Plus, Trash2, Edit2, Save, X, Search, Package, MapPin, Barcode } from "lucide-react";
import { toast } from "@/hooks/use-toast";
import type { Tables } from "@/integrations/supabase/types";

type Order = Tables<"orders">;

interface WarehouseItemExt {
  id: string;
  name: string;
  category: string;
  unit: string;
  qty_on_hand: number;
  min_qty: number;
  location: string | null;
  order_id: string | null;
  barcode: string | null;
  zone: string | null;
  shelf: string | null;
  row_num: string | null;
  cell: string | null;
  supplier_id: string | null;
  notes: string | null;
  last_inventory_at: string | null;
  created_at: string;
}

interface Supplier { id: string; name: string; }

interface WarehouseMaterialsTabProps {
  items: WarehouseItemExt[];
  orders: Order[];
  onRefresh: () => void;
  category: "material" | "finished";
  title: string;
  emoji: string;
}

export function WarehouseMaterialsTab({ items, orders, onRefresh, category, title, emoji }: WarehouseMaterialsTabProps) {
  const [search, setSearch] = useState("");
  const [suppliers, setSuppliers] = useState<Supplier[]>([]);
  const [showForm, setShowForm] = useState(false);
  const [editId, setEditId] = useState<string | null>(null);
  const [form, setForm] = useState({
    name: "", unit: "шт", qty: "", min_qty: "", location: "",
    barcode: "", zone: "A", shelf: "", row_num: "", cell: "",
    supplier_id: "", order_id: "", notes: "",
  });

  useEffect(() => {
    supabase.from("suppliers").select("id, name").order("name").then(({ data }) => setSuppliers((data as Supplier[]) || []));
  }, []);

  const catItems = items.filter(i => i.category === category);
  const filtered = catItems.filter(i => {
    if (!search.trim()) return true;
    const q = search.toLowerCase();
    return i.name.toLowerCase().includes(q) || (i.barcode?.toLowerCase().includes(q) ?? false) || (i.location?.toLowerCase().includes(q) ?? false);
  });

  const lowStock = catItems.filter(i => i.min_qty > 0 && i.qty_on_hand <= i.min_qty);

  const saveItem = async () => {
    if (!form.name.trim()) return;
    const payload: any = {
      name: form.name.trim(),
      category,
      unit: form.unit || "шт",
      qty_on_hand: parseFloat(form.qty) || 0,
      min_qty: parseFloat(form.min_qty) || 0,
      location: form.location.trim() || null,
      barcode: form.barcode.trim() || null,
      zone: form.zone || "A",
      shelf: form.shelf.trim() || null,
      row_num: form.row_num.trim() || null,
      cell: form.cell.trim() || null,
      supplier_id: form.supplier_id || null,
      order_id: form.order_id || null,
      notes: form.notes.trim() || null,
    };

    if (editId) {
      const { error } = await supabase.from("warehouse_items").update(payload).eq("id", editId);
      if (error) { toast({ title: "Ошибка", variant: "destructive" }); return; }
      toast({ title: "Позиция обновлена" });
    } else {
      const { error } = await supabase.from("warehouse_items").insert(payload);
      if (error) { toast({ title: "Ошибка", description: error.message, variant: "destructive" }); return; }
      toast({ title: "Позиция добавлена" });
    }
    resetForm();
    onRefresh();
  };

  const deleteItem = async (id: string) => {
    if (!confirm("Удалить позицию?")) return;
    await supabase.from("warehouse_items").delete().eq("id", id);
    onRefresh();
  };

  const startEdit = (item: WarehouseItemExt) => {
    setEditId(item.id);
    setForm({
      name: item.name, unit: item.unit, qty: String(item.qty_on_hand), min_qty: String(item.min_qty),
      location: item.location || "", barcode: item.barcode || "", zone: item.zone || "A",
      shelf: item.shelf || "", row_num: item.row_num || "", cell: item.cell || "",
      supplier_id: item.supplier_id || "", order_id: item.order_id || "", notes: item.notes || "",
    });
    setShowForm(true);
  };

  const resetForm = () => {
    setEditId(null);
    setForm({ name: "", unit: "шт", qty: "", min_qty: "", location: "", barcode: "", zone: "A", shelf: "", row_num: "", cell: "", supplier_id: "", order_id: "", notes: "" });
    setShowForm(false);
  };

  const formatAddress = (i: WarehouseItemExt) => {
    const parts = [i.zone, i.shelf, i.row_num, i.cell].filter(Boolean);
    return parts.length > 0 ? parts.join("-") : i.location || "—";
  };

  const getOrderLabel = (orderId: string | null) => {
    if (!orderId) return null;
    const o = orders.find(x => x.id === orderId);
    return o ? `ID${o.order_number}` : null;
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-2 flex-wrap">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input value={search} onChange={e => setSearch(e.target.value)} placeholder="Поиск по названию, штрихкоду, месту..." className="pl-9" />
        </div>
        <Badge variant="outline">{emoji} {catItems.length} позиций</Badge>
        {lowStock.length > 0 && (
          <Badge variant="destructive" className="gap-1">⚠️ Мало: {lowStock.length}</Badge>
        )}
        <Button size="sm" onClick={() => { resetForm(); setShowForm(true); }}>
          <Plus className="mr-1.5 h-3.5 w-3.5" /> Добавить
        </Button>
      </div>

      {showForm && (
        <Card className="border-primary/30">
          <CardContent className="pt-4 space-y-3">
            <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
              <Input value={form.name} onChange={e => setForm(p => ({ ...p, name: e.target.value }))} placeholder="Название *" />
              <Input value={form.unit} onChange={e => setForm(p => ({ ...p, unit: e.target.value }))} placeholder="Ед. (шт)" />
              <Input value={form.qty} onChange={e => setForm(p => ({ ...p, qty: e.target.value }))} placeholder="Кол-во" type="number" />
              <Input value={form.min_qty} onChange={e => setForm(p => ({ ...p, min_qty: e.target.value }))} placeholder="Мин. остаток" type="number" />
            </div>
            <div className="grid grid-cols-2 md:grid-cols-5 gap-2">
              <Input value={form.barcode} onChange={e => setForm(p => ({ ...p, barcode: e.target.value }))} placeholder="Штрихкод" />
              <Input value={form.zone} onChange={e => setForm(p => ({ ...p, zone: e.target.value }))} placeholder="Зона (A)" />
              <Input value={form.shelf} onChange={e => setForm(p => ({ ...p, shelf: e.target.value }))} placeholder="Стеллаж" />
              <Input value={form.row_num} onChange={e => setForm(p => ({ ...p, row_num: e.target.value }))} placeholder="Ряд" />
              <Input value={form.cell} onChange={e => setForm(p => ({ ...p, cell: e.target.value }))} placeholder="Ячейка" />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <select value={form.supplier_id} onChange={e => setForm(p => ({ ...p, supplier_id: e.target.value }))}
                className="h-10 rounded-md border border-input bg-background px-3 text-sm">
                <option value="">— Поставщик —</option>
                {suppliers.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
              </select>
              <select value={form.order_id} onChange={e => setForm(p => ({ ...p, order_id: e.target.value }))}
                className="h-10 rounded-md border border-input bg-background px-3 text-sm">
                <option value="">— Заказ —</option>
                {orders.filter(o => !["archived", "lost"].includes(o.status)).map(o => (
                  <option key={o.id} value={o.id}>ID{o.order_number} — {o.client_name}</option>
                ))}
              </select>
            </div>
            <Input value={form.notes} onChange={e => setForm(p => ({ ...p, notes: e.target.value }))} placeholder="Заметки..." />
            <div className="flex gap-2">
              <Button size="sm" onClick={saveItem} disabled={!form.name.trim()}>
                <Save className="mr-1.5 h-3.5 w-3.5" /> {editId ? "Сохранить" : "Добавить"}
              </Button>
              <Button size="sm" variant="ghost" onClick={resetForm}><X className="mr-1.5 h-3.5 w-3.5" /> Отмена</Button>
            </div>
          </CardContent>
        </Card>
      )}

      {filtered.length === 0 ? (
        <div className="text-center py-8 text-muted-foreground text-sm">
          {search ? "Ничего не найдено" : `Нет позиций в категории "${title}"`}
        </div>
      ) : (
        <div className="border rounded-md overflow-hidden">
          <div className="grid bg-muted/50 border-b text-[10px] font-semibold text-muted-foreground"
            style={{ gridTemplateColumns: "1fr 50px 70px 70px 90px 70px 60px 56px" }}>
            <div className="px-2 py-1.5">Название</div>
            <div className="px-2 py-1.5">Ед.</div>
            <div className="px-2 py-1.5 text-right">Остаток</div>
            <div className="px-2 py-1.5 text-right">Мин.</div>
            <div className="px-2 py-1.5">Адрес</div>
            <div className="px-2 py-1.5">Заказ</div>
            <div className="px-2 py-1.5">Код</div>
            <div />
          </div>
          <div className="divide-y max-h-[400px] overflow-y-auto">
            {filtered.map(item => {
              const isLow = item.min_qty > 0 && item.qty_on_hand <= item.min_qty;
              return (
                <div key={item.id} className={`grid items-center text-xs ${isLow ? "bg-destructive/5" : ""}`}
                  style={{ gridTemplateColumns: "1fr 50px 70px 70px 90px 70px 60px 56px" }}>
                  <div className="px-2 py-1.5 truncate font-medium">{item.name}</div>
                  <div className="px-2 py-1.5 text-muted-foreground">{item.unit}</div>
                  <div className={`px-2 py-1.5 text-right tabular-nums font-medium ${isLow ? "text-destructive" : ""}`}>{item.qty_on_hand}</div>
                  <div className="px-2 py-1.5 text-right tabular-nums text-muted-foreground">{item.min_qty || "—"}</div>
                  <div className="px-2 py-1.5 text-muted-foreground truncate flex items-center gap-1">
                    <MapPin className="h-3 w-3 shrink-0" /> {formatAddress(item)}
                  </div>
                  <div className="px-2 py-1.5 text-primary font-mono">{getOrderLabel(item.order_id) || "—"}</div>
                  <div className="px-2 py-1.5 text-muted-foreground truncate">{item.barcode || "—"}</div>
                  <div className="flex justify-center gap-0.5">
                    <button onClick={() => startEdit(item)} className="text-muted-foreground hover:text-foreground p-1"><Edit2 className="h-3 w-3" /></button>
                    <button onClick={() => deleteItem(item.id)} className="text-muted-foreground hover:text-destructive p-1"><Trash2 className="h-3 w-3" /></button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
