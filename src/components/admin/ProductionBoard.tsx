import { useState, useEffect } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Search, ChevronDown, ChevronUp, Download, CheckCircle2 } from "lucide-react";
import { StagePanel } from "@/components/admin/StagePanel";
import { supabase } from "@/integrations/supabase/client";
import { downloadStorageFile } from "@/lib/downloadFile";
import { toast } from "@/hooks/use-toast";
import type { Tables } from "@/integrations/supabase/types";

type Order = Tables<"orders">;

interface ProductionBoardProps {
  orders: Order[];
  onStatusChange: (orderId: string, newStatus: string) => Promise<void>;
  readOnly?: boolean;
}

export function ProductionBoard({ orders, onStatusChange, readOnly }: ProductionBoardProps) {
  const [search, setSearch] = useState("");
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [orderFiles, setOrderFiles] = useState<Record<string, Tables<"order_files">[]>>({});

  // Fetch all files for an order when expanded
  const fetchOrderFiles = async (orderId: string) => {
    if (orderFiles[orderId]) return;
    const { data } = await supabase
      .from("order_files")
      .select("*")
      .eq("order_id", orderId);
    setOrderFiles(prev => ({ ...prev, [orderId]: data || [] }));
  };

  const handleExpand = (orderId: string) => {
    const isExp = expandedId === orderId;
    setExpandedId(isExp ? null : orderId);
    if (!isExp) fetchOrderFiles(orderId);
  };

  const handleDownload = (filePath: string, fileName: string) => {
    downloadStorageFile("order-files", filePath, fileName);
  };

  const productionOrders = orders.filter(o => o.status === "production");

  const filtered = productionOrders.filter(o => {
    if (!search.trim()) return true;
    const q = search.toLowerCase();
    return (
      o.client_name.toLowerCase().includes(q) ||
      (o.description?.toLowerCase().includes(q) ?? false) ||
      String(o.order_number).includes(q)
    );
  });

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex items-center justify-between">
        <h2 className="text-lg font-bold text-foreground">🏭 Доска Производства</h2>
        <Badge variant="outline" className="gap-1.5">Заказов: {productionOrders.length}</Badge>
      </div>

      {/* Search */}
      <div className="relative">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
        <Input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Поиск по имени, описанию, номеру..."
          className="pl-9"
        />
      </div>

      {/* Roles info */}
      <div className="bg-muted/50 rounded-lg p-3 text-xs text-muted-foreground">
        <p className="font-medium mb-1">Участники производства:</p>
        <div className="flex flex-wrap gap-2">
          <Badge variant="secondary" className="text-[10px]">👷 Начальник производства</Badge>
          <Badge variant="secondary" className="text-[10px]">🔧 Оператор раскроя</Badge>
          <Badge variant="secondary" className="text-[10px]">🔧 Оператор кромки</Badge>
          <Badge variant="secondary" className="text-[10px]">🔧 Оператор присадки</Badge>
          <Badge variant="secondary" className="text-[10px]">🔧 Сборщик</Badge>
        </div>
      </div>

      {/* Orders */}
      {filtered.length === 0 ? (
        <div className="text-center py-12 text-muted-foreground">
          {search ? "Ничего не найдено" : "Нет заказов в производстве"}
        </div>
      ) : (
        <div className="space-y-3">
          {filtered.map(order => {
            const isExp = expandedId === order.id;
            return (
              <Card key={order.id} className="border shadow-card">
                <div
                  className="flex items-center gap-3 px-4 py-3 cursor-pointer hover:bg-muted/30 transition-colors"
                   onClick={() => handleExpand(order.id)}
                >
                  <span className="text-xs font-mono text-primary font-semibold">ID{order.order_number}</span>
                  <span className="font-medium text-sm flex-1">{order.client_name}</span>
                  {order.description && (
                    <span className="text-xs text-muted-foreground max-w-[200px] truncate hidden md:inline">{order.description}</span>
                  )}
                  <span className="text-xs text-muted-foreground">
                    {new Date(order.created_at).toLocaleDateString("ru-RU")}
                  </span>
                  {isExp ? <ChevronUp className="h-4 w-4 text-muted-foreground" /> : <ChevronDown className="h-4 w-4 text-muted-foreground" />}
                </div>
                {isExp && (
                  <CardContent className="pt-0 pb-4 px-4 border-t">
                    {/* Client & specialist files */}
                    {(() => {
                      const allFiles = orderFiles[order.id] || [];
                      const clientFiles = allFiles.filter(f => !f.file_name.startsWith("constructor_") && !f.file_name.startsWith("supply_") && !f.file_name.startsWith("production_"));
                      const constructorFiles = allFiles.filter(f => f.file_name.startsWith("constructor_"));
                      const supplyFiles = allFiles.filter(f => f.file_name.startsWith("supply_"));
                      return (
                        <div className="pt-3 space-y-3">
                          <section>
                            <h3 className="font-semibold text-sm mb-2">📎 Файлы заказа от клиента</h3>
                            {clientFiles.length > 0 ? (
                              <div className="space-y-1">
                                {clientFiles.map(f => (
                                  <Button key={f.id} variant="ghost" size="sm" className="justify-start text-xs w-full" onClick={() => handleDownload(f.file_path, f.file_name)}>
                                    <Download className="mr-1.5 h-3 w-3" />
                                    {f.file_name}
                                  </Button>
                                ))}
                              </div>
                            ) : (
                              <p className="text-xs text-muted-foreground">Нет файлов от клиента</p>
                            )}
                          </section>
                          {constructorFiles.length > 0 && (
                            <section>
                              <h3 className="font-semibold text-sm mb-2">📐 Файлы от конструктора</h3>
                              <div className="space-y-1">
                                {constructorFiles.map(f => (
                                  <Button key={f.id} variant="ghost" size="sm" className="justify-start text-xs w-full" onClick={() => handleDownload(f.file_path, f.file_name)}>
                                    <Download className="mr-1.5 h-3 w-3" />
                                    {f.file_name.replace(/^constructor_/, "")}
                                  </Button>
                                ))}
                              </div>
                            </section>
                          )}
                          {supplyFiles.length > 0 && (
                            <section>
                              <h3 className="font-semibold text-sm mb-2">📦 Файлы от снабжения</h3>
                              <div className="space-y-1">
                                {supplyFiles.map(f => (
                                  <Button key={f.id} variant="ghost" size="sm" className="justify-start text-xs w-full" onClick={() => handleDownload(f.file_path, f.file_name)}>
                                    <Download className="mr-1.5 h-3 w-3" />
                                    {f.file_name.replace(/^supply_/, "")}
                                  </Button>
                                ))}
                              </div>
                            </section>
                          )}
                        </div>
                      );
                    })()}
                    <div className="pt-3 border-t mt-3">
                      {readOnly ? (
                        <div className="space-y-2">
                          <div className="flex items-center gap-1.5 text-muted-foreground text-sm">
                            <CheckCircle2 className="h-4 w-4 text-green-600" /> Заказ в производстве
                          </div>
                          <Button size="sm" variant="outline" className="gap-1.5 text-xs"
                            onClick={() => {
                              const msg = prompt("Запрос на корректировку данных:");
                              if (msg) {
                                supabase.from("order_comments").insert({
                                  order_id: order.id,
                                  content: msg,
                                  stage: "production",
                                  user_id: "",
                                }).then(() => toast({ title: "Запрос отправлен производству" }));
                              }
                            }}>
                            ✏️ Запрос на корректировку
                          </Button>
                        </div>
                      ) : (
                      <>
                        <StagePanel
                          order={order}
                          stageKey="production"
                          filePrefix="production"
                          title="Производство"
                        />
                        <div className="pt-4 border-t mt-4">
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => onStatusChange(order.id, "warehouse")}
                          >
                            📦 Отправить на склад →
                          </Button>
                        </div>
                      </>
                      )}
                    </div>
                  </CardContent>
                )}
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
