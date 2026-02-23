import { useState, forwardRef } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Search, ChevronDown, ChevronUp, Inbox, CheckCircle2 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { SupplyPanel } from "@/components/admin/SupplyPanel";
import { SupplierDirectory } from "@/components/admin/supply/SupplierDirectory";
import { SupplyOrderForm } from "@/components/admin/supply/SupplyOrderForm";
import { SupplierPrices } from "@/components/admin/supply/SupplierPrices";
import { DeliverySchedule } from "@/components/admin/supply/DeliverySchedule";
import { PurchaseHistory } from "@/components/admin/supply/PurchaseHistory";
import { MaterialDeficit } from "@/components/admin/supply/MaterialDeficit";
import { PriceComparison } from "@/components/admin/supply/PriceComparison";
import type { Tables } from "@/integrations/supabase/types";

type Order = Tables<"orders">;

interface SupplyBoardProps {
  orders: Order[];
  incomingFileStages: Record<string, Set<string>>;
  onStatusChange: (orderId: string, newStatus: string) => Promise<void>;
  onRefresh?: () => void;
  readOnly?: boolean;
}

export const SupplyBoard = forwardRef<HTMLDivElement, SupplyBoardProps>(function SupplyBoard({ orders, incomingFileStages, onStatusChange, onRefresh, readOnly }, ref) {
  const [search, setSearch] = useState("");
  const [expandedId, setExpandedId] = useState<string | null>(null);

  const supplyOrders = orders.filter(o => o.status === "supply");
  const incomingOrders = orders.filter(o =>
    o.status !== "supply" && o.status !== "archived" && o.status !== "lost" &&
    o.status !== "delivered" && o.status !== "warehouse" &&
    incomingFileStages[o.id]?.has("supply")
  );
  const allOrders = [...supplyOrders, ...incomingOrders];

  const filtered = allOrders.filter(o => {
    if (!search.trim()) return true;
    const q = search.toLowerCase();
    return (
      o.client_name.toLowerCase().includes(q) ||
      (o.description?.toLowerCase().includes(q) ?? false) ||
      String(o.order_number).includes(q)
    );
  });

  const isIncoming = (order: Order) => order.status !== "supply";

  return (
    <div ref={ref} className="space-y-4">
      <div className="flex items-center justify-between">
        <h2 className="text-lg font-bold text-foreground">📦 Отдел снабжения</h2>
      </div>

      <Tabs defaultValue="orders">
        {!readOnly && (
        <TabsList className="flex-wrap h-auto gap-1">
          <TabsTrigger value="orders">📋 Заказы ({supplyOrders.length})</TabsTrigger>
          <TabsTrigger value="suppliers">🏢 Поставщики</TabsTrigger>
          <TabsTrigger value="order-form">📝 Бланк заявки</TabsTrigger>
          <TabsTrigger value="prices">💰 Прайсы</TabsTrigger>
          <TabsTrigger value="schedule">📅 График поставок</TabsTrigger>
          <TabsTrigger value="comparison">📊 Сравнение цен</TabsTrigger>
          <TabsTrigger value="history">📦 История закупок</TabsTrigger>
          <TabsTrigger value="deficit">⚠️ Дефицит</TabsTrigger>
        </TabsList>
        )}

        {/* Orders tab */}
        <TabsContent value="orders" className="space-y-4">
          <div className="flex items-center gap-2">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Поиск по имени, описанию, номеру..." className="pl-9" />
            </div>
            <Badge variant="outline" className="gap-1.5">В работе: {supplyOrders.length}</Badge>
            {incomingOrders.length > 0 && (
              <Badge variant="secondary" className="gap-1.5">
                <Inbox className="h-3 w-3" /> Входящие: {incomingOrders.length}
              </Badge>
            )}
          </div>

          {filtered.length === 0 ? (
            <div className="text-center py-12 text-muted-foreground">
              {search ? "Ничего не найдено" : "Нет заказов в отделе снабжения"}
            </div>
          ) : (
            <div className="space-y-3">
              {filtered.map(order => {
                const isExp = expandedId === order.id;
                const incoming = isIncoming(order);
                return (
                  <Card key={order.id} className={`border shadow-card ${incoming ? 'border-dashed border-orange-300' : ''}`}>
                    <div
                      className="flex items-center gap-3 px-4 py-3 cursor-pointer hover:bg-muted/30 transition-colors"
                      onClick={() => setExpandedId(isExp ? null : order.id)}
                    >
                      <span className="text-xs font-mono text-primary font-semibold">ID{order.order_number}</span>
                      <span className="font-medium text-sm flex-1">{order.client_name}</span>
                      <span className="text-xs text-muted-foreground">
                        {new Date(order.created_at).toLocaleDateString("ru-RU")}
                      </span>
                      {isExp ? <ChevronUp className="h-4 w-4 text-muted-foreground" /> : <ChevronDown className="h-4 w-4 text-muted-foreground" />}
                    </div>
                    {isExp && (
                      <CardContent className="pt-0 pb-4 px-4 border-t">
                        {readOnly ? (
                          <div className="pt-3 space-y-2">
                            {order.supply_accepted_at ? (
                              <div className="flex items-center gap-1.5 text-green-600 text-sm font-medium">
                                <CheckCircle2 className="h-4 w-4" /> Заказ принят снабжением
                              </div>
                            ) : (
                              <div className="text-xs text-muted-foreground">Ожидание принятия снабжением</div>
                            )}
                            <button
                              className="flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-border text-sm hover:bg-muted transition-colors"
                              onClick={(e) => {
                                e.stopPropagation();
                                const msg = prompt("Запрос на корректировку данных:");
                                if (msg) {
                                  supabase.from("order_comments").insert({
                                    order_id: order.id,
                                    content: msg,
                                    stage: "supply",
                                    user_id: "",
                                  }).then(() => toast.success("Запрос отправлен снабжению"));
                                }
                              }}
                            >
                              ✏️ Запрос на корректировку
                            </button>
                          </div>
                        ) : (
                        <>
                        {incoming && !order.supply_accepted_at && (
                          <div className="pt-3 pb-2">
                            <button
                              className="flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-green-600 text-white text-sm font-medium hover:bg-green-700 transition-colors"
                              onClick={async (e) => {
                                e.stopPropagation();
                                const { error } = await supabase
                                  .from("orders")
                                  .update({ supply_accepted_at: new Date().toISOString() } as any)
                                  .eq("id", order.id);
                                if (error) {
                                  toast.error("Ошибка при принятии заказа");
                                } else {
                                  toast.success("Заказ принят в снабжение");
                                  onRefresh?.();
                                }
                              }}
                            >
                              <CheckCircle2 className="h-4 w-4" /> Принять заказ
                            </button>
                          </div>
                        )}
                        {incoming && order.supply_accepted_at && (
                          <div className="pt-3 pb-2 flex items-center gap-1.5 text-green-600 text-sm font-medium">
                            <CheckCircle2 className="h-4 w-4" /> Заказ принят
                          </div>
                        )}
                        {order.description && (
                          <div className="pt-3 pb-1">
                            <span className="text-xs font-semibold text-muted-foreground">Описание заказа: </span>
                            <span className="text-xs font-bold text-foreground">{order.description}</span>
                          </div>
                        )}
                        <div className="pt-3">
                          <SupplyPanel order={order} />
                        </div>
                        {order.status === "supply" && (
                          <div className="pt-4 border-t mt-4">
                            <button
                              className="text-sm font-medium text-primary hover:underline flex items-center gap-1.5"
                              onClick={() => onStatusChange(order.id, "production")}
                            >
                              🏭 Отправить в производство →
                            </button>
                          </div>
                        )}
                        </>
                        )}
                      </CardContent>
                    )}
                  </Card>
                );
              })}
            </div>
          )}
        </TabsContent>

        {/* Suppliers directory */}
        <TabsContent value="suppliers">
          <SupplierDirectory />
        </TabsContent>

        {/* Order form */}
        <TabsContent value="order-form">
          <SupplyOrderForm orders={orders} />
        </TabsContent>

        {/* Prices */}
        <TabsContent value="prices">
          <SupplierPrices />
        </TabsContent>

        {/* Delivery schedule */}
        <TabsContent value="schedule">
          <DeliverySchedule orders={orders} />
        </TabsContent>

        {/* Price comparison */}
        <TabsContent value="comparison">
          <PriceComparison />
        </TabsContent>

        {/* Purchase history */}
        <TabsContent value="history">
          <PurchaseHistory orders={orders} />
        </TabsContent>

        {/* Material deficit */}
        <TabsContent value="deficit">
          <MaterialDeficit orders={orders} />
        </TabsContent>
      </Tabs>
    </div>
  );
});
