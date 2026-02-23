import { useState, useCallback, useEffect } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Search, ChevronDown, ChevronUp, Inbox, Play, CheckCircle2, Factory, Edit2, RefreshCw } from "lucide-react";
import { StagePanel } from "@/components/admin/StagePanel";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "@/hooks/use-toast";
import type { Tables } from "@/integrations/supabase/types";

type Order = Tables<"orders">;

interface ConstructorBoardProps {
  orders: Order[];
  incomingFileStages: Record<string, Set<string>>;
  onStatusChange: (orderId: string, newStatus: string) => Promise<void>;
  onRefresh?: () => void;
  readOnly?: boolean;
}

export function ConstructorBoard({ orders, incomingFileStages: parentFileStages, onStatusChange, onRefresh, readOnly }: ConstructorBoardProps) {
  const [search, setSearch] = useState("");
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [localFileStages, setLocalFileStages] = useState<Record<string, Set<string>>>(parentFileStages);
  const [plannedDates, setPlannedDates] = useState<Record<string, string>>({});

  const fetchConstructorFiles = useCallback(async () => {
    const { data: files } = await supabase
      .from("order_files")
      .select("order_id, file_name")
      .like("file_name", "constructor_%");
    if (!files) return;
    const map: Record<string, Set<string>> = {};
    for (const f of files) {
      if (!map[f.order_id]) map[f.order_id] = new Set();
      map[f.order_id].add("constructor");
    }
    setLocalFileStages(map);
  }, []);

  // Only refetch when orders array length changes (new/removed orders), not on every rerender
  const ordersCount = orders.length;
  useEffect(() => { fetchConstructorFiles(); }, [ordersCount, fetchConstructorFiles]);

  // Fetch planned dates from order_blanks
  useEffect(() => {
    const ids = orders.map(o => o.id);
    if (ids.length === 0) return;
    supabase
      .from("order_blanks")
      .select("order_id, planned_date")
      .in("order_id", ids)
      .not("planned_date", "is", null)
      .then(({ data }) => {
        if (!data) return;
        const map: Record<string, string> = {};
        for (const b of data) {
          // Keep the latest planned_date per order
          if (!map[b.order_id] || b.planned_date! > map[b.order_id]) {
            map[b.order_id] = b.planned_date!;
          }
        }
        setPlannedDates(map);
      });
  }, [ordersCount]);

  useEffect(() => {
    setLocalFileStages(prev => {
      const merged = { ...prev };
      for (const [key, val] of Object.entries(parentFileStages)) {
        if (val.has("constructor")) {
          if (!merged[key]) merged[key] = new Set();
          merged[key].add("constructor");
        }
      }
      return merged;
    });
  }, [parentFileStages]);

  const handleExpand = useCallback((order: Order) => {
    setExpandedId(prev => prev === order.id ? null : order.id);
  }, []);

  const acceptOrder = useCallback(async (order: Order) => {
    await supabase
      .from("orders")
      .update({ constructor_accepted_at: new Date().toISOString(), status: "constructor" })
      .eq("id", order.id);
    toast({ title: "Заказ принят в работу" });
    onRefresh?.();
  }, [onRefresh]);

  const sendToProduction = useCallback(async (orderId: string) => {
    await onStatusChange(orderId, "production");
    toast({ title: "Заказ отправлен на производство" });
    onRefresh?.();
  }, [onStatusChange, onRefresh]);

  const incomingOrders = orders.filter(o =>
    o.status !== "constructor" && o.status !== "production" &&
    o.status !== "archived" && o.status !== "lost" &&
    o.status !== "delivered" && o.status !== "warehouse" &&
    localFileStages[o.id]?.has("constructor")
  );
  const inWorkOrders = orders.filter(o => o.status === "constructor");
  const productionOrders = orders.filter(o => o.status === "production");

  const filterOrders = (list: Order[]) => {
    if (!search.trim()) return list;
    const q = search.toLowerCase();
    return list.filter(o =>
      o.client_name.toLowerCase().includes(q) ||
      (o.description?.toLowerCase().includes(q) ?? false) ||
      String(o.order_number).includes(q)
    );
  };

  const renderOrderCard = (order: Order, type: "incoming" | "in_work" | "production") => {
    const isExp = expandedId === order.id;

    // Expanded card renders full-width outside the board grid
    if (isExp) return null;

    return (
      <Card key={order.id} className={`border shadow-card ${type === "incoming" ? "border-dashed border-purple-300" : ""}`}>
        <div
          className="flex items-center gap-3 px-4 py-3 cursor-pointer hover:bg-muted/30 transition-colors"
          onClick={() => handleExpand(order)}
        >
          <span className="text-xs font-mono text-primary font-semibold">ID{order.order_number}</span>
          {plannedDates[order.id] && (
            <span className="text-[10px] text-muted-foreground font-mono">
              📅 {new Date(plannedDates[order.id]).toLocaleDateString("ru-RU")}
            </span>
          )}
          <span className="font-medium text-sm flex-1 truncate">{order.client_name}</span>
          <span className="text-xs text-muted-foreground whitespace-nowrap">
            {new Date(order.created_at).toLocaleDateString("ru-RU")}
          </span>
          {type === "incoming" && (
            <Badge variant="secondary" className="text-[10px]">Новый</Badge>
          )}
          <ChevronDown className="h-4 w-4 text-muted-foreground" />
        </div>
      </Card>
    );
  };

  // Find which board the expanded order belongs to
  const expandedOrder = expandedId ? orders.find(o => o.id === expandedId) : null;
  const expandedType: "incoming" | "in_work" | "production" | null = expandedOrder
    ? incomingOrders.some(o => o.id === expandedOrder.id) ? "incoming"
      : inWorkOrders.some(o => o.id === expandedOrder.id) ? "in_work"
      : productionOrders.some(o => o.id === expandedOrder.id) ? "production"
      : null
    : null;

  const boards: { key: "incoming" | "in_work" | "production"; title: string; icon: React.ReactNode; orders: Order[]; emptyText: string }[] = [
    { key: "incoming", title: "Входящие", icon: <Inbox className="h-4 w-4" />, orders: filterOrders(incomingOrders), emptyText: "Нет входящих заказов" },
    { key: "in_work", title: "В работе", icon: <Play className="h-4 w-4" />, orders: filterOrders(inWorkOrders), emptyText: "Нет заказов в работе" },
    { key: "production", title: "На производстве", icon: <Factory className="h-4 w-4" />, orders: filterOrders(productionOrders), emptyText: "Нет заказов на производстве" },
  ];

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex items-center justify-between flex-wrap gap-2">
        <div className="flex items-center gap-2">
          <h2 className="text-lg font-bold text-foreground">📐 Конструкторский отдел</h2>
          <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => { fetchConstructorFiles(); onRefresh?.(); }} title="Обновить">
            <RefreshCw className="h-3.5 w-3.5" />
          </Button>
        </div>
        <div className="flex gap-2 flex-wrap">
          {boards.map(b => (
            <Badge key={b.key} variant="outline" className="gap-1.5">
              {b.icon} {b.title}: {b.orders.length}
            </Badge>
          ))}
        </div>
      </div>

      {/* Search */}
      <div className="relative">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
        <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Поиск по имени, описанию, номеру..." className="pl-9" />
      </div>

      {/* Expanded order — full width */}
      {expandedOrder && expandedType && (
        <Card className="border shadow-card">
          <div
            className="flex items-center gap-3 px-4 py-3 cursor-pointer hover:bg-muted/30 transition-colors border-b"
            onClick={() => setExpandedId(null)}
          >
            <span className="text-xs font-mono text-primary font-semibold">ID{expandedOrder.order_number}</span>
            <span className="font-medium text-sm flex-1">{expandedOrder.client_name}</span>
            <Badge variant="outline" className="text-[10px]">
              {expandedType === "incoming" ? "Входящие" : expandedType === "in_work" ? "В работе" : "На производстве"}
            </Badge>
            <span className="text-xs text-muted-foreground">
              {new Date(expandedOrder.created_at).toLocaleDateString("ru-RU")}
            </span>
            <ChevronUp className="h-4 w-4 text-muted-foreground" />
          </div>
          <CardContent className="pt-4 pb-4 px-4">
            {/* Client card */}
            <div className="pb-3 grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
              <div>
                <span className="text-muted-foreground">Клиент: </span>
                <span className="font-semibold">{expandedOrder.client_name}</span>
              </div>
              <div>
                <span className="text-muted-foreground">Телефон: </span>
                <span className="font-semibold">{expandedOrder.client_phone || "—"}</span>
              </div>
              <div>
                <span className="text-muted-foreground">Email: </span>
                <span className="font-semibold">{expandedOrder.client_email || "—"}</span>
              </div>
              <div>
                <span className="text-muted-foreground">Тип: </span>
                <span className="font-semibold">{expandedOrder.order_type}</span>
              </div>
            </div>
            {expandedOrder.description && (
              <div className="pb-3">
                <span className="text-xs font-semibold text-muted-foreground">Описание: </span>
                <span className="text-xs font-bold text-foreground">{expandedOrder.description}</span>
              </div>
            )}
            <StagePanel order={expandedOrder} stageKey="constructor" filePrefix="constructor" title="Конструктор" showSpecs />
            <div className="pt-4 border-t mt-4 space-y-2">
              {expandedOrder.constructor_accepted_at && (
                <div className="flex items-center gap-1.5 text-green-600 text-sm font-medium mb-1">
                  <CheckCircle2 className="h-4 w-4" /> Заказ принят конструктором
                </div>
              )}
              {expandedType === "incoming" && !readOnly && (
                <Button size="sm" onClick={() => acceptOrder(expandedOrder)} className="gap-1.5">
                  <CheckCircle2 className="h-4 w-4" /> Принять в работу
                </Button>
              )}
              {expandedType === "in_work" && !readOnly && (
                <Button size="sm" onClick={() => sendToProduction(expandedOrder.id)} className="gap-1.5">
                  <Factory className="h-4 w-4" /> Отправить на производство
                </Button>
              )}
              {expandedType === "production" && !readOnly && (
                <div className="space-y-2">
                  <p className="text-xs text-muted-foreground flex items-center gap-1">
                    <Edit2 className="h-3 w-3" /> Редактирование (если данные некорректны)
                  </p>
                  <Button size="sm" variant="outline" onClick={() => { onStatusChange(expandedOrder.id, "constructor"); toast({ title: "Заказ возвращён в работу" }); onRefresh?.(); }} className="gap-1.5">
                    <Play className="h-4 w-4" /> Вернуть в работу
                  </Button>
                </div>
              )}
              <Button size="sm" variant="outline" className="gap-1.5 text-xs"
                onClick={async () => {
                  const msg = prompt("Запрос на корректировку данных:");
                  if (msg) {
                    const { data: { session } } = await supabase.auth.getSession();
                    supabase.from("order_comments").insert({
                      order_id: expandedOrder.id,
                      content: msg,
                      stage: "constructor",
                      user_id: session?.user?.id ?? "",
                    }).then(() => toast({ title: "Запрос отправлен" }));
                  }
                }}>
                ✏️ Запрос на корректировку
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      {/* 3 Boards */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {boards.map(board => (
          <div key={board.key} className="bg-card/80 rounded-lg border border-border p-3 space-y-3 min-h-[200px]">
            <div className="flex items-center gap-2 pb-2 border-b border-border">
              {board.icon}
              <h3 className="font-bold text-sm text-foreground">{board.title}</h3>
              <Badge variant="secondary" className="ml-auto text-[10px]">{board.orders.length}</Badge>
            </div>
            {board.orders.length === 0 ? (
              <div className="text-center py-8 text-muted-foreground text-xs">{board.emptyText}</div>
            ) : (
              <div className="space-y-2">
                {board.orders.map(order => renderOrderCard(order, board.key))}
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
