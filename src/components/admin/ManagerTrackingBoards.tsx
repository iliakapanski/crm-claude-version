import { useState, useEffect } from "react";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { CheckCircle2, Clock, Truck, Package, Wrench, Edit2, Save, X, Plus } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "@/hooks/use-toast";
import type { Tables } from "@/integrations/supabase/types";

type Order = Tables<"orders">;

interface ManagerTrackingBoardsProps {
  orders: Order[];
  onOrderClick?: (order: Order) => void;
  onRefresh?: () => void;
  onAddOrder?: () => void;
}

function LiveTimer({ since }: { since: string }) {
  const [elapsed, setElapsed] = useState("");

  useEffect(() => {
    const calc = () => {
      const diff = Date.now() - new Date(since).getTime();
      if (diff < 0) { setElapsed("—"); return; }
      const d = Math.floor(diff / 86400000);
      const h = Math.floor((diff % 86400000) / 3600000);
      const m = Math.floor((diff % 3600000) / 60000);
      const s = Math.floor((diff % 60000) / 1000);
      const parts: string[] = [];
      if (d > 0) parts.push(`${d}д`);
      parts.push(`${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`);
      setElapsed(parts.join(" "));
    };
    calc();
    const iv = setInterval(calc, 1000);
    return () => clearInterval(iv);
  }, [since]);

  return <span className="font-mono text-xs">{elapsed}</span>;
}

interface DeliveryInfo {
  order_id: string;
  material_name: string;
  expected_date: string | null;
  status: string;
}

function EditableOrderCard({ order, onOrderClick, onRefresh, deliveries, sectionIcon }: {
  order: Order;
  onOrderClick?: (order: Order) => void;
  onRefresh?: () => void;
  deliveries?: DeliveryInfo[];
  sectionIcon?: React.ReactNode;
}) {
  const [editing, setEditing] = useState(false);
  const [form, setForm] = useState({
    client_name: order.client_name,
    client_phone: order.client_phone,
    client_email: order.client_email || "",
    description: order.description || "",
  });
  const [saving, setSaving] = useState(false);

  const handleSave = async (e: React.MouseEvent) => {
    e.stopPropagation();
    setSaving(true);
    try {
      const { error } = await supabase.from("orders").update({
        client_name: form.client_name,
        client_phone: form.client_phone,
        client_email: form.client_email || null,
        description: form.description || null,
      }).eq("id", order.id);
      if (error) throw error;
      toast({ title: "Карточка обновлена" });
      setEditing(false);
      onRefresh?.();
    } catch (err: any) {
      toast({ title: "Ошибка", description: err.message, variant: "destructive" });
    } finally {
      setSaving(false);
    }
  };

  if (editing) {
    return (
      <Card className="p-3 space-y-2 border-primary/50">
        <Input
          value={form.client_name}
          onChange={(e) => setForm(f => ({ ...f, client_name: e.target.value }))}
          placeholder="Имя клиента"
          className="h-8 text-sm"
          onClick={(e) => e.stopPropagation()}
        />
        <Input
          value={form.client_phone}
          onChange={(e) => setForm(f => ({ ...f, client_phone: e.target.value }))}
          placeholder="Телефон"
          className="h-8 text-sm"
          onClick={(e) => e.stopPropagation()}
        />
        <Input
          value={form.client_email}
          onChange={(e) => setForm(f => ({ ...f, client_email: e.target.value }))}
          placeholder="Email"
          className="h-8 text-sm"
          onClick={(e) => e.stopPropagation()}
        />
        <Textarea
          value={form.description}
          onChange={(e) => setForm(f => ({ ...f, description: e.target.value }))}
          placeholder="Описание"
          className="min-h-[50px] text-sm"
          onClick={(e) => e.stopPropagation()}
        />
        <div className="flex gap-1.5">
          <Button size="sm" className="h-7 text-xs" onClick={handleSave} disabled={saving}>
            <Save className="h-3 w-3 mr-1" /> Сохранить
          </Button>
          <Button size="sm" variant="ghost" className="h-7 text-xs" onClick={(e) => { e.stopPropagation(); setEditing(false); }}>
            <X className="h-3 w-3 mr-1" /> Отмена
          </Button>
        </div>
      </Card>
    );
  }

  return (
    <Card className="p-3 space-y-1.5 cursor-pointer hover:bg-muted/50 transition-colors group" onClick={() => onOrderClick?.(order)}>
      <div className="flex items-center gap-2">
        <span className="text-xs font-mono text-primary font-semibold">ID{order.order_number}</span>
        <span className="text-sm font-medium flex-1 truncate">{order.client_name}</span>
        {sectionIcon}
        <button
          className="opacity-0 group-hover:opacity-100 transition-opacity p-1 rounded hover:bg-muted"
          title="Редактировать"
          onClick={(e) => {
            e.stopPropagation();
            setForm({
              client_name: order.client_name,
              client_phone: order.client_phone,
              client_email: order.client_email || "",
              description: order.description || "",
            });
            setEditing(true);
          }}
        >
          <Edit2 className="h-3.5 w-3.5 text-muted-foreground" />
        </button>
      </div>
      {order.description && <p className="text-xs text-muted-foreground line-clamp-2">{order.description}</p>}
      <div className="flex items-center gap-2 text-xs text-muted-foreground">
        <Clock className="h-3 w-3" />
        <LiveTimer since={order.updated_at} />
      </div>
      {deliveries && deliveries.length > 0 && (
        <div className="space-y-0.5 pt-1 border-t border-border/50">
          {deliveries.filter(d => d.expected_date).sort((a, b) => (a.expected_date! > b.expected_date! ? 1 : -1)).slice(0, 1).map((d, i) => (
            <div key={i} className="flex items-center gap-1.5 text-xs text-green-600">
              <Truck className="h-3 w-3" />
              <span>Ожидается: {new Date(d.expected_date!).toLocaleDateString("ru-RU")}</span>
            </div>
          ))}
        </div>
      )}
    </Card>
  );
}

export function ManagerTrackingBoards({ orders, onOrderClick, onRefresh, onAddOrder }: ManagerTrackingBoardsProps) {
  const [deliveries, setDeliveries] = useState<DeliveryInfo[]>([]);

  const inWorkOrders = orders.filter(o => o.status === "clarifying");
  const constructorOrders = orders.filter(o => o.status === "constructor");
  const supplyOrders = orders.filter(o => 
    o.status === "supply" || 
    ((o as any).supply_accepted_at && o.status !== "production" && o.status !== "warehouse" && o.status !== "issued" && o.status !== "delivered" && o.status !== "archived" && o.status !== "lost")
  );

  useEffect(() => {
    const ids = orders.map(o => o.id);
    if (ids.length === 0) return;
    supabase
      .from("supply_deliveries")
      .select("order_id, material_name, expected_date, status")
      .in("order_id", ids)
      .then(({ data }) => {
        if (data) setDeliveries(data);
      });
  }, [orders]);

  const getDeliveriesForOrder = (orderId: string) =>
    deliveries.filter(d => d.order_id === orderId);

  const processedOrders = orders.filter(o => {
    if (o.status === "delivered" || o.status === "archived" || o.status === "lost" || o.status === "issued") return false;
    const constructorAccepted = !!o.constructor_accepted_at;
    const supplyAccepted = !!(o as any).supply_accepted_at || deliveries.some(d => d.order_id === o.id);
    return constructorAccepted && supplyAccepted && 
      (o.status === "supply" || o.status === "production" || o.status === "warehouse");
  });

  const sections = [
    { title: "В работе", icon: <Wrench className="h-4 w-4 text-primary" />, orders: inWorkOrders, badge: null, showAdd: true },
    { title: "Конструкторский отдел", icon: <span className="text-base">📐</span>, orders: constructorOrders, badge: null, showAdd: false },
    { title: "Отдел снабжения", icon: <Package className="h-4 w-4 text-primary" />, orders: supplyOrders, badge: null, showAdd: false },
    { title: "Заказ обработан", icon: <CheckCircle2 className="h-4 w-4 text-green-600" />, orders: processedOrders, badge: null, showAdd: false },
  ];

  const totalOrders = inWorkOrders.length + constructorOrders.length + supplyOrders.length + processedOrders.length;

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
      {sections.map((section) => (
        <div key={section.title} className="border-2 border-foreground rounded-xl p-3 bg-white min-h-[300px]">
          <div className="flex items-center gap-2 px-1 mb-3">
            {section.icon}
            <h3 className="text-xs font-bold text-black">{section.title}</h3>
            <Badge variant="outline" className="text-[10px] ml-auto">{section.orders.length}</Badge>
            {section.showAdd && onAddOrder && (
              <Button size="sm" variant="outline" className="h-6 px-2 text-[10px] gap-1" onClick={onAddOrder}>
                <Plus className="h-3 w-3" /> Добавить
              </Button>
            )}
          </div>
          <div className="space-y-2 max-h-[55vh] overflow-y-auto pr-1">
            {section.orders.length === 0 ? (
              <p className="text-xs text-muted-foreground text-center py-4">Нет заказов</p>
            ) : section.orders.map(order => {
              const sectionIcon = (order.constructor_accepted_at && section.title === "Конструкторский отдел")
                ? <CheckCircle2 className="h-4 w-4 text-green-500 shrink-0" />
                : ((order as any).supply_accepted_at && section.title === "Отдел снабжения")
                  ? <CheckCircle2 className="h-4 w-4 text-green-500 shrink-0" />
                  : section.title === "Заказ обработан"
                    ? <CheckCircle2 className="h-4 w-4 text-green-500 shrink-0" />
                    : undefined;

              return (
                <EditableOrderCard
                  key={order.id}
                  order={order}
                  onOrderClick={onOrderClick}
                  onRefresh={onRefresh}
                  deliveries={section.title === "Отдел снабжения" || section.title === "Заказ обработан" ? getDeliveriesForOrder(order.id) : undefined}
                  sectionIcon={sectionIcon}
                />
              );
            })}
          </div>
        </div>
      ))}
    </div>
  );
}
