import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Archive, XCircle, ChevronLeft, ChevronRight, Inbox } from "lucide-react";
import type { Tables } from "@/integrations/supabase/types";

type Order = Tables<"orders">;

interface Column {
  id: string;
  title: string;
}

interface KanbanBoardProps {
  columns: Column[];
  orders: Order[];
  unseenIds?: Set<string>;
  editableColumns: string[];
  isAdmin: boolean;
  incomingFileStages?: Record<string, Set<string>>;
  onStatusChange: (orderId: string, newStatus: string) => void;
  onOrderClick: (order: Order, defaultTab?: string) => void;
  onArchive: (orderId: string) => void;
  onLost: (orderId: string) => void;
}

const colStyles = [
  { color: "hsl(220 70% 50%)", bg: "hsl(220 70% 50% / 0.04)", border: "hsl(220 70% 50% / 0.15)" },
  { color: "hsl(38 92% 45%)", bg: "hsl(38 92% 45% / 0.04)", border: "hsl(38 92% 45% / 0.15)" },
  { color: "hsl(280 60% 50%)", bg: "hsl(280 60% 50% / 0.04)", border: "hsl(280 60% 50% / 0.15)" },
  { color: "hsl(30 80% 50%)", bg: "hsl(30 80% 50% / 0.04)", border: "hsl(30 80% 50% / 0.15)" },
  { color: "hsl(200 70% 45%)", bg: "hsl(200 70% 45% / 0.04)", border: "hsl(200 70% 45% / 0.15)" },
  { color: "hsl(340 65% 47%)", bg: "hsl(340 65% 47% / 0.04)", border: "hsl(340 65% 47% / 0.15)" },
  { color: "hsl(152 60% 42%)", bg: "hsl(152 60% 42% / 0.04)", border: "hsl(152 60% 42% / 0.15)" },
];

export function KanbanBoard({ columns, orders, unseenIds, editableColumns, isAdmin, incomingFileStages, onStatusChange, onOrderClick, onArchive, onLost }: KanbanBoardProps) {
  const canEdit = (colId: string) => editableColumns.includes(colId);

  // Can move from source column to target column:
  // user must be able to edit the source column (they're "releasing" the order from their stage)
  const canMove = (fromColId: string, _toColId: string) => {
    if (isAdmin) return true;
    // The user can move an order out of their column to the next stage
    return canEdit(fromColId);
  };

  const handleDragStart = (e: React.DragEvent, orderId: string, fromColId: string) => {
    if (!canEdit(fromColId)) {
      e.preventDefault();
      return;
    }
    e.dataTransfer.setData("orderId", orderId);
    e.dataTransfer.setData("fromColId", fromColId);
  };

  const handleDrop = (e: React.DragEvent, targetColId: string) => {
    e.preventDefault();
    const orderId = e.dataTransfer.getData("orderId");
    const fromColId = e.dataTransfer.getData("fromColId");
    if (orderId && canMove(fromColId, targetColId)) {
      onStatusChange(orderId, targetColId);
    }
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
  };

  return (
    <div className="overflow-x-auto -mx-4 px-4 pb-2">
    <div className="grid gap-4" style={{ gridTemplateColumns: `repeat(${columns.length}, minmax(200px, 1fr))`, minWidth: `${columns.length * 220}px` }}>
      {columns.map((col, colIndex) => {
        const columnOrders = orders.filter((o) => o.status === col.id);
        // Incoming: orders with files addressed to this column but status is different
        const incomingOrders = (col.id === "constructor" || col.id === "supply")
          ? orders.filter((o) => o.status !== col.id && incomingFileStages?.[o.id]?.has(col.id))
          : [];
        const cs = colStyles[colIndex] ?? colStyles[0];
        const editable = canEdit(col.id);
        return (
          <div
            key={col.id}
            className={`p-4 min-h-[400px] rounded-xl border ${!editable ? 'opacity-75' : ''}`}
            style={{
              borderColor: cs.border,
              background: cs.bg,
            }}
            onDrop={(e) => handleDrop(e, col.id)}
            onDragOver={handleDragOver}
          >
            <div className="flex items-center justify-between mb-4">
              <h2 className="font-semibold text-sm" style={{ color: cs.color }}>{col.title}</h2>
              <Badge variant="secondary" className="rounded-full text-xs">{columnOrders.length}</Badge>
            </div>
            <div className="space-y-3">
              {columnOrders.map((order) => {
                const isUnseen = unseenIds?.has(order.id) ?? false;
                const isSpecialistCol = col.id === "constructor" || col.id === "supply";
                return (
                <Card
                  key={order.id}
                  draggable={editable}
                  onDragStart={(e) => handleDragStart(e, order.id, col.id)}
                  onClick={() => onOrderClick(order)}
                  className={`cursor-pointer card-hover bg-card border shadow-card ${isUnseen ? 'order-unseen' : ''}`}
                >
                  {isSpecialistCol ? (
                    /* Simplified card for Constructor/Supply: only ID, name, description */
                    <CardContent className="p-3 space-y-1">
                      <div className="flex items-center justify-between">
                        <span className="font-medium text-xs">
                          <span className="mr-1 font-mono" style={{ color: cs.color }}>ID{(order as any).order_number}</span>
                          {order.client_name}
                        </span>
                        {editable && (
                          <div className="flex items-center gap-0.5">
                            {colIndex > 0 && canMove(col.id, columns[colIndex - 1].id) && (
                              <button
                                title={`Переместить в «${columns[colIndex - 1].title}»`}
                                className="text-muted-foreground hover:text-foreground transition-colors p-1 rounded-md hover:bg-muted"
                                onClick={(e) => { e.stopPropagation(); onStatusChange(order.id, columns[colIndex - 1].id); }}
                              >
                                <ChevronLeft className="h-3.5 w-3.5" />
                              </button>
                            )}
                            {colIndex < columns.length - 1 && (
                              <button
                                title={`Переместить в «${columns[colIndex + 1].title}»`}
                                className="text-muted-foreground hover:text-foreground transition-colors p-1 rounded-md hover:bg-muted"
                                onClick={(e) => { e.stopPropagation(); onStatusChange(order.id, columns[colIndex + 1].id); }}
                              >
                                <ChevronRight className="h-3.5 w-3.5" />
                              </button>
                            )}
                          </div>
                        )}
                      </div>
                    </CardContent>
                  ) : (
                    /* Full card for other columns */
                    <CardContent className="p-3 space-y-1.5">
                      <span className="font-medium text-sm">
                        <span className="text-xs mr-1.5 font-mono" style={{ color: cs.color }}>ID{(order as any).order_number}</span>
                        {order.client_name}
                      </span>
                      <div className="flex items-center justify-between">
                        <p className="text-xs text-muted-foreground font-mono">
                          {new Date(order.created_at).toLocaleString("ru-RU", { day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" })}
                        </p>
                        {editable && (
                          <div className="flex items-center gap-0.5">
                            {colIndex > 0 && canMove(col.id, columns[colIndex - 1].id) && (
                              <button
                                title={`Переместить в «${columns[colIndex - 1].title}»`}
                                className="text-muted-foreground hover:text-foreground transition-colors p-1 rounded-md hover:bg-muted"
                                onClick={(e) => { e.stopPropagation(); onStatusChange(order.id, columns[colIndex - 1].id); }}
                              >
                                <ChevronLeft className="h-3.5 w-3.5" />
                              </button>
                            )}
                            {colIndex < columns.length - 1 && (
                              <button
                                title={`Переместить в «${columns[colIndex + 1].title}»`}
                                className="text-muted-foreground hover:text-foreground transition-colors p-1 rounded-md hover:bg-muted"
                                onClick={(e) => { e.stopPropagation(); onStatusChange(order.id, columns[colIndex + 1].id); }}
                              >
                                <ChevronRight className="h-3.5 w-3.5" />
                              </button>
                            )}
                            {colIndex === columns.length - 1 && isAdmin && (
                              <button
                                title="В архив"
                                className="text-muted-foreground hover:text-foreground transition-colors p-1 rounded-md hover:bg-muted"
                                onClick={(e) => { e.stopPropagation(); onArchive(order.id); }}
                              >
                                <Archive className="h-3.5 w-3.5" />
                              </button>
                            )}
                            {isAdmin && (
                              <button
                                title="Сделка не состоялась"
                                className="text-muted-foreground hover:text-destructive transition-colors p-1 rounded-md hover:bg-destructive/10"
                                onClick={(e) => { e.stopPropagation(); onLost(order.id); }}
                              >
                                <XCircle className="h-3.5 w-3.5" />
                              </button>
                            )}
                          </div>
                        )}
                      </div>
                    </CardContent>
                  )}
                </Card>
                );
              })}
              {/* Incoming orders (files sent but order not moved) */}
              {incomingOrders.length > 0 && (
                <div className="mt-4 pt-3 border-t border-dashed" style={{ borderColor: cs.border }}>
                  <div className="flex items-center gap-1.5 mb-2">
                    <Inbox className="h-3.5 w-3.5" style={{ color: cs.color }} />
                    <span className="text-xs font-medium" style={{ color: cs.color }}>Входящие файлы ({incomingOrders.length})</span>
                  </div>
                  {incomingOrders.map((order) => (
                    <Card
                      key={`incoming-${order.id}`}
                      onClick={() => onOrderClick(order, col.id)}
                      className="cursor-pointer card-hover bg-card/50 border border-dashed shadow-sm mb-2"
                      style={{ borderColor: cs.border }}
                    >
                      <CardContent className="p-3 space-y-1">
                        <span className="font-medium text-xs">
                          <span className="mr-1 font-mono" style={{ color: cs.color }}>ID{(order as any).order_number}</span>
                          {order.client_name}
                        </span>
                      </CardContent>
                    </Card>
                  ))}
                </div>
              )}
            </div>
          </div>
        );
      })}
    </div>
    </div>
  );
}
