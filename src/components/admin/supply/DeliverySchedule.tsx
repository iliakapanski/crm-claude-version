import { useState, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { Plus, Trash2, Check, Clock, AlertTriangle, CalendarDays } from "lucide-react";
import { toast } from "@/hooks/use-toast";
import { format } from "date-fns";
import { ru } from "date-fns/locale";
import type { Tables } from "@/integrations/supabase/types";

type Order = Tables<"orders">;

interface Delivery {
  id: string;
  order_id: string | null;
  supplier_id: string | null;
  material_name: string;
  qty: number;
  unit: string;
  expected_date: string | null;
  actual_date: string | null;
  status: string;
  notes: string | null;
  created_at: string;
}

interface Supplier { id: string; name: string; }

interface DeliveryScheduleProps {
  orders: Order[];
}

const STATUS_MAP: Record<string, { label: string; icon: any; color: string }> = {
  planned: { label: "Запланировано", icon: Clock, color: "text-blue-600" },
  ordered: { label: "Заказано", icon: CalendarDays, color: "text-amber-600" },
  in_transit: { label: "В пути", icon: AlertTriangle, color: "text-orange-600" },
  delivered: { label: "Доставлено", icon: Check, color: "text-emerald-600" },
  delayed: { label: "Задержка", icon: AlertTriangle, color: "text-destructive" },
};

export function DeliverySchedule({ orders }: DeliveryScheduleProps) {
  const [deliveries, setDeliveries] = useState<Delivery[]>([]);
  const [suppliers, setSuppliers] = useState<Supplier[]>([]);
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState({
    order_id: "", supplier_id: "", material_name: "", qty: "", unit: "шт",
    expected_date: "", notes: "",
  });

  useEffect(() => {
    fetchDeliveries();
    supabase.from("suppliers").select("id, name").order("name").then(({ data }) => setSuppliers((data as Supplier[]) || []));
  }, []);

  const fetchDeliveries = async () => {
    const { data } = await supabase.from("supply_deliveries").select("*").order("expected_date", { ascending: true });
    setDeliveries((data as Delivery[]) || []);
  };

  const addDelivery = async () => {
    if (!form.material_name.trim()) return;
    const { error } = await supabase.from("supply_deliveries").insert({
      order_id: form.order_id || null,
      supplier_id: form.supplier_id || null,
      material_name: form.material_name.trim(),
      qty: parseFloat(form.qty) || 0,
      unit: form.unit,
      expected_date: form.expected_date || null,
      notes: form.notes.trim() || null,
    });
    if (error) { toast({ title: "Ошибка", variant: "destructive" }); return; }
    setForm({ order_id: "", supplier_id: "", material_name: "", qty: "", unit: "шт", expected_date: "", notes: "" });
    setShowForm(false);
    fetchDeliveries();
    toast({ title: "Поставка добавлена" });
  };

  const updateStatus = async (id: string, status: string) => {
    const update: any = { status };
    if (status === "delivered") update.actual_date = new Date().toISOString().split("T")[0];
    await supabase.from("supply_deliveries").update(update).eq("id", id);
    fetchDeliveries();
  };

  const deleteDelivery = async (id: string) => {
    await supabase.from("supply_deliveries").delete().eq("id", id);
    fetchDeliveries();
  };

  const getOrderLabel = (orderId: string | null) => {
    if (!orderId) return null;
    const o = orders.find(x => x.id === orderId);
    return o ? `ID${o.order_number}` : null;
  };

  const getSupplierName = (supplierId: string | null) => {
    if (!supplierId) return null;
    return suppliers.find(s => s.id === supplierId)?.name || null;
  };

  const isOverdue = (d: Delivery) => d.status !== "delivered" && d.expected_date && new Date(d.expected_date) < new Date();

  const supplyOrders = orders.filter(o => !["archived", "lost"].includes(o.status));

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div className="flex gap-2">
          <Badge variant="outline">Всего: {deliveries.length}</Badge>
          <Badge variant="secondary" className="gap-1"><Clock className="h-3 w-3" /> Ожидается: {deliveries.filter(d => d.status !== "delivered").length}</Badge>
          {deliveries.some(isOverdue) && (
            <Badge variant="destructive" className="gap-1"><AlertTriangle className="h-3 w-3" /> Просрочено: {deliveries.filter(isOverdue).length}</Badge>
          )}
        </div>
        <Button size="sm" onClick={() => setShowForm(!showForm)}>
          <Plus className="mr-1.5 h-3.5 w-3.5" /> Добавить поставку
        </Button>
      </div>

      {showForm && (
        <Card className="border-primary/30">
          <CardContent className="pt-4 space-y-3">
            <div className="grid grid-cols-2 gap-3">
              <Input value={form.material_name} onChange={e => setForm(p => ({ ...p, material_name: e.target.value }))} placeholder="Материал *" />
              <div className="grid grid-cols-2 gap-2">
                <Input value={form.qty} onChange={e => setForm(p => ({ ...p, qty: e.target.value }))} placeholder="Кол-во" type="number" />
                <Input value={form.unit} onChange={e => setForm(p => ({ ...p, unit: e.target.value }))} placeholder="Ед." />
              </div>
              <select value={form.supplier_id} onChange={e => setForm(p => ({ ...p, supplier_id: e.target.value }))}
                className="h-10 rounded-md border border-input bg-background px-3 text-sm">
                <option value="">— Поставщик —</option>
                {suppliers.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
              </select>
              <select value={form.order_id} onChange={e => setForm(p => ({ ...p, order_id: e.target.value }))}
                className="h-10 rounded-md border border-input bg-background px-3 text-sm">
                <option value="">— Заказ —</option>
                {supplyOrders.map(o => <option key={o.id} value={o.id}>ID{o.order_number} — {o.client_name}</option>)}
              </select>
              <Input type="date" value={form.expected_date} onChange={e => setForm(p => ({ ...p, expected_date: e.target.value }))} />
              <Input value={form.notes} onChange={e => setForm(p => ({ ...p, notes: e.target.value }))} placeholder="Заметка" />
            </div>
            <div className="flex gap-2">
              <Button size="sm" onClick={addDelivery} disabled={!form.material_name.trim()}>Добавить</Button>
              <Button size="sm" variant="ghost" onClick={() => setShowForm(false)}>Отмена</Button>
            </div>
          </CardContent>
        </Card>
      )}

      {deliveries.length === 0 ? (
        <div className="text-center py-8 text-muted-foreground text-sm">Нет запланированных поставок</div>
      ) : (
        <div className="border rounded-md overflow-hidden">
          <div className="grid bg-muted/50 border-b text-[10px] font-semibold text-muted-foreground"
            style={{ gridTemplateColumns: "1fr 80px 90px 90px 100px 100px 80px 28px" }}>
            <div className="px-3 py-2">Материал</div>
            <div className="px-2 py-2">Кол-во</div>
            <div className="px-2 py-2">Поставщик</div>
            <div className="px-2 py-2">Заказ</div>
            <div className="px-2 py-2">Ожидается</div>
            <div className="px-2 py-2">Факт</div>
            <div className="px-2 py-2">Статус</div>
            <div />
          </div>
          <div className="divide-y max-h-[500px] overflow-y-auto">
            {deliveries.map(d => {
              const st = STATUS_MAP[d.status] || STATUS_MAP.planned;
              const overdue = isOverdue(d);
              return (
                <div key={d.id} className={`grid items-center text-xs ${overdue ? "bg-destructive/5" : ""}`}
                  style={{ gridTemplateColumns: "1fr 80px 90px 90px 100px 100px 80px 28px" }}>
                  <div className="px-3 py-2 font-medium">{d.material_name}</div>
                  <div className="px-2 py-2">{d.qty} {d.unit}</div>
                  <div className="px-2 py-2 text-muted-foreground truncate">{getSupplierName(d.supplier_id) || "—"}</div>
                  <div className="px-2 py-2">{getOrderLabel(d.order_id) || "—"}</div>
                  <div className="px-2 py-2">{d.expected_date ? format(new Date(d.expected_date), "dd MMM yyyy", { locale: ru }) : "—"}</div>
                  <div className="px-2 py-2">{d.actual_date ? format(new Date(d.actual_date), "dd MMM yyyy", { locale: ru }) : "—"}</div>
                  <div className="px-2 py-1">
                    <select value={d.status} onChange={e => updateStatus(d.id, e.target.value)}
                      className={`text-[10px] rounded px-1 py-0.5 border bg-background ${st.color}`}>
                      {Object.entries(STATUS_MAP).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
                    </select>
                  </div>
                  <div className="flex justify-center">
                    <button onClick={() => deleteDelivery(d.id)} className="text-muted-foreground hover:text-destructive p-1">
                      <Trash2 className="h-3 w-3" />
                    </button>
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
