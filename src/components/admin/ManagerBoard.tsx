import { useState, useEffect } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Archive, XCircle, ChevronRight, CheckCircle2, Clock, Check, Timer } from "lucide-react";

import { ArchivedOrdersList } from "@/components/admin/ArchivedOrdersList";
import { LostOrdersList } from "@/components/admin/LostOrdersList";
import type { Tables } from "@/integrations/supabase/types";

type Order = Tables<"orders">;

const KANBAN_COLUMNS = [
  { id: "received", title: "Получено", color: "hsl(0 0% 0%)", bg: "hsl(0 0% 100%)", border: "hsl(0 0% 0% / 0.25)", clickable: true },
  { id: "clarifying", title: "В работе у менеджера", color: "hsl(0 0% 0%)", bg: "hsl(0 0% 100%)", border: "hsl(0 0% 0% / 0.25)", clickable: false },
  { id: "processed", title: "Обрабатывается конструктором", color: "hsl(0 0% 0%)", bg: "hsl(0 0% 100%)", border: "hsl(0 0% 0% / 0.25)", clickable: false },
  { id: "dispatched", title: "Производится", color: "hsl(0 0% 0%)", bg: "hsl(0 0% 100%)", border: "hsl(0 0% 0% / 0.25)", clickable: false },
  { id: "issued", title: "Выдано со склада ✅", color: "hsl(0 0% 0%)", bg: "hsl(0 0% 100%)", border: "hsl(0 0% 0% / 0.25)", clickable: true },
];

const DISPATCHED_STATUSES = ["constructor", "supply", "production"];

interface ManagerBoardProps {
  orders: Order[];
  unseenIds: Set<string>;
  incomingFileStages: Record<string, Set<string>>;
  isAdmin: boolean;
  blankTotals: Record<string, number>;
  onStatusChange: (orderId: string, newStatus: string) => Promise<void>;
  onOrderClick: (order: Order, defaultTab?: string) => void;
  onArchive: (orderId: string) => void;
  onLost: (orderId: string) => void;
  onDelete: (orderId: string) => void;
  onDeleteMany: (ids: string[]) => void;
  onRestore: (orderId: string) => void;
  onRefresh: () => void;
  notifyStatusChange: (orderId: string, eventType: string) => Promise<void>;
}

export function ManagerBoard({
  orders, unseenIds, incomingFileStages, isAdmin, blankTotals,
  onStatusChange, onOrderClick, onArchive, onLost,
  onDelete, onDeleteMany, onRestore, onRefresh, notifyStatusChange,
}: ManagerBoardProps) {
  const activeOrders = orders.filter(o => o.status !== "archived" && o.status !== "lost");
  const archivedOrders = orders.filter(o => o.status === "archived");
  const lostOrders = orders.filter(o => o.status === "lost");

  const receivedOrders = activeOrders.filter(o => o.status === "received");
  const inWorkOrders = activeOrders.filter(o => o.status === "clarifying");
  const processedOrders = activeOrders.filter(o => o.status === "processed");
  const dispatchedOrders = activeOrders.filter(o => DISPATCHED_STATUSES.includes(o.status));
  const issuedOrders = activeOrders.filter(o => o.status === "delivered" || o.status === "warehouse");

  const getColumnOrders = (colId: string) => {
    if (colId === "received") return receivedOrders;
    if (colId === "clarifying") return inWorkOrders;
    if (colId === "processed") return processedOrders;
    if (colId === "dispatched") return dispatchedOrders;
    if (colId === "issued") return issuedOrders;
    return [];
  };

  const handleDragStart = (e: React.DragEvent, orderId: string, fromColId: string) => {
    if (fromColId === "dispatched") { e.preventDefault(); return; }
    e.dataTransfer.setData("orderId", orderId);
    e.dataTransfer.setData("fromColId", fromColId);
  };

  const handleDrop = (e: React.DragEvent, targetColId: string) => {
    e.preventDefault();
    if (targetColId === "dispatched") return;
    const orderId = e.dataTransfer.getData("orderId");
    if (!orderId) return;
    const statusMap: Record<string, string> = { received: "received", clarifying: "clarifying", processed: "processed", issued: "delivered" };
    if (statusMap[targetColId]) onStatusChange(orderId, statusMap[targetColId]);
  };

  const getDispatchedLabel = (status: string) => {
    const map: Record<string, string> = { constructor: "📐 Конструктор", supply: "📦 Снабжение", production: "🏭 Производство" };
    return map[status] || status;
  };

  const fmt = (n: number) => n.toLocaleString("ru-RU", { maximumFractionDigits: 0 });

  // Admin-only total balance
  const totalBalance = isAdmin
    ? activeOrders.reduce((s, o) => s + (blankTotals[o.id] || 0), 0)
    : 0;

  const formatElapsed = (isoDate: string) => {
    const diff = Date.now() - new Date(isoDate).getTime();
    const totalSecs = Math.floor(diff / 1000);
    const secs = totalSecs % 60;
    const mins = Math.floor(totalSecs / 60) % 60;
    const hours = Math.floor(totalSecs / 3600) % 24;
    const days = Math.floor(totalSecs / 86400);
    if (days > 0) return `${days}д ${hours}ч ${mins}м`;
    if (hours > 0) return `${hours}ч ${mins}м ${secs}с`;
    if (mins > 0) return `${mins}м ${secs}с`;
    return `${secs}с`;
  };

  // Live timer tick — only update every 30s instead of 1s to reduce rerenders
  const [, setTick] = useState(0);
  const hasActiveTimers = activeOrders.some(o =>
    (o.constructor_accepted_at && !DISPATCHED_STATUSES.includes(o.status)) ||
    (o.status === "constructor" && o.constructor_accepted_at)
  );
  useEffect(() => {
    if (!hasActiveTimers) return;
    const iv = setInterval(() => setTick(t => t + 1), 30000);
    return () => clearInterval(iv);
  }, [hasActiveTimers]);

  return (
    <Tabs defaultValue="kanban">
      <TabsList className="mb-3 sm:mb-4 flex-wrap h-auto gap-1">
        <TabsTrigger value="kanban" className="text-xs sm:text-sm">Доска</TabsTrigger>
        {isAdmin && <TabsTrigger value="lost">Потерянные ({lostOrders.length})</TabsTrigger>}
        {isAdmin && <TabsTrigger value="archive">Архив ({archivedOrders.length})</TabsTrigger>}
      </TabsList>

      <TabsContent value="kanban">
        {/* Admin-only balance */}
        {isAdmin && totalBalance > 0 && (
          <div className="mb-4 flex items-center gap-3">
            <Badge variant="outline" className="text-sm font-mono px-3 py-1.5">
              💰 Баланс заявок: {fmt(totalBalance)} ₸
            </Badge>
          </div>
        )}
        <div className="flex md:grid md:grid-cols-5 gap-3 sm:gap-4 overflow-x-auto md:overflow-x-visible snap-x snap-mandatory pb-2 md:pb-0 -mx-3 px-3 md:mx-0 md:px-0">
          {KANBAN_COLUMNS.map((col) => {
            const colOrders = getColumnOrders(col.id);
            const isClickable = col.clickable;
            return (
              <div
                key={col.id}
                className={`p-3 sm:p-4 min-h-[300px] md:min-h-[400px] rounded-xl border min-w-[260px] md:min-w-0 snap-start shrink-0 md:shrink md:w-auto`}
                style={{ borderColor: col.border, background: col.bg }}
                onDrop={(e) => isClickable ? handleDrop(e, col.id) : e.preventDefault()}
                onDragOver={(e) => e.preventDefault()}
              >
                <div className="flex items-center justify-between mb-4">
                  <h2 className="font-semibold text-sm flex items-center gap-1.5" style={{ color: col.color }}>
                    {col.id === "issued" && <CheckCircle2 className="h-4 w-4 text-emerald-600" />}
                    {col.title}
                  </h2>
                  <Badge variant="secondary" className="rounded-full text-xs">{colOrders.length}</Badge>
                </div>
                <div className="space-y-3">
                  {colOrders.map((order) => {
                    const isUnseen = unseenIds.has(order.id);
                    const sentTo = incomingFileStages[order.id];
                    return (
                      <Card
                        key={order.id}
                        draggable={isClickable}
                        onDragStart={(e) => isClickable ? handleDragStart(e, order.id, col.id) : e.preventDefault()}
                        onClick={() => isClickable ? onOrderClick(order) : undefined}
                        className={`bg-card border shadow-card ${isClickable ? 'cursor-pointer card-hover' : 'cursor-default opacity-80'} ${isUnseen ? 'order-unseen' : ''}`}
                      >
                        <CardContent className="p-3 space-y-1.5 overflow-hidden">
                          <span className="font-medium text-sm">
                            <span className="text-xs mr-1.5 font-mono" style={{ color: col.color }}>ID{order.order_number}</span>
                            {order.client_name}
                            {blankTotals[order.id] > 0 && (
                              <span className="ml-1.5 text-[10px] font-mono text-emerald-600">{fmt(blankTotals[order.id])} ₸</span>
                            )}
                          </span>
                          <div className="flex items-start justify-between gap-1">
                            <div className="flex items-center gap-1 flex-wrap min-w-0">
                              <p className="text-xs text-muted-foreground font-mono">
                                {new Date(order.created_at).toLocaleString("ru-RU", { day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" })}
                              </p>
                              {col.id === "clarifying" && sentTo && (
                                <div className="flex gap-0.5 ml-1">
                                  {sentTo.has("constructor") && <span title="Отправлено конструктору" className="text-[10px]">📐✅</span>}
                                  {sentTo.has("supply") && <span title="Отправлено в снабжение" className="text-[10px]">📦✅</span>}
                                </div>
                              )}
                              {col.id === "processed" && order.constructor_accepted_at && (
                                <>
                                  <span className="inline-flex items-center gap-0.5 ml-1 text-[10px] text-emerald-600" title={`Принят конструктором: ${new Date(order.constructor_accepted_at).toLocaleString("ru-RU")}`}>
                                    <Check className="h-3 w-3" /> Принят
                                  </span>
                                  <span className="inline-flex items-center gap-0.5 ml-1 text-[10px] text-muted-foreground" title="Таймер обработки конструктором">
                                    <Timer className="h-3 w-3" /> {formatElapsed(order.constructor_accepted_at)}
                                  </span>
                                </>
                              )}
                              {col.id === "dispatched" && (
                                <span className="text-[10px] ml-1">{getDispatchedLabel(order.status)}</span>
                              )}
                              {col.id === "dispatched" && order.status === "constructor" && order.constructor_accepted_at && (
                                <>
                                  <span className="inline-flex items-center gap-0.5 ml-1 text-[10px] text-emerald-600">
                                    <Check className="h-3 w-3" /> Принят
                                  </span>
                                  <span className="inline-flex items-center gap-0.5 ml-1 text-[10px] text-muted-foreground">
                                    <Timer className="h-3 w-3" /> {formatElapsed(order.constructor_accepted_at)}
                                  </span>
                                </>
                              )}
                              {col.id === "issued" && (
                                <span className={`inline-flex items-center gap-0.5 ml-1 text-[10px] ${order.status === "delivered" ? "text-emerald-600" : "text-amber-600"}`}>
                                  <CheckCircle2 className="h-3 w-3" />
                                  {order.status === "delivered" ? "Выдано клиенту" : "На складе"}
                                </span>
                              )}
                            </div>
                            {isClickable && (
                              <div className="flex items-center gap-0.5">
                                {col.id === "received" && (
                                  <button
                                    title="Взять в работу"
                                    className="text-muted-foreground hover:text-foreground transition-colors p-1 rounded-md hover:bg-muted"
                                    onClick={(e) => { e.stopPropagation(); onStatusChange(order.id, "clarifying"); }}
                                  >
                                    <ChevronRight className="h-3.5 w-3.5" />
                                  </button>
                                )}
                                {isAdmin && (
                                  <>
                                    <button
                                      title="В архив"
                                      className="text-muted-foreground hover:text-foreground transition-colors p-1 rounded-md hover:bg-muted"
                                      onClick={(e) => { e.stopPropagation(); onArchive(order.id); }}
                                    >
                                      <Archive className="h-3.5 w-3.5" />
                                    </button>
                                    <button
                                      title="Сделка не состоялась"
                                      className="text-muted-foreground hover:text-destructive transition-colors p-1 rounded-md hover:bg-destructive/10"
                                      onClick={(e) => { e.stopPropagation(); onLost(order.id); }}
                                    >
                                      <XCircle className="h-3.5 w-3.5" />
                                    </button>
                                  </>
                                )}
                              </div>
                            )}
                          </div>
                        </CardContent>
                      </Card>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      </TabsContent>

      {isAdmin && (
        <TabsContent value="lost">
          <LostOrdersList
            orders={lostOrders}
            onRestore={onRestore}
            onDelete={onDelete}
            onDeleteMany={onDeleteMany}
            onOrderClick={onOrderClick}
          />
        </TabsContent>
      )}

      {isAdmin && (
        <TabsContent value="archive">
          <ArchivedOrdersList orders={archivedOrders} onRestore={onRestore} onOrderClick={onOrderClick} />
        </TabsContent>
      )}

    </Tabs>
  );
}
