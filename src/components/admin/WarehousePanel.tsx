import { useState, useEffect, useRef } from "react";
import { supabase } from "@/integrations/supabase/client";
import { downloadStorageFile } from "@/lib/downloadFile";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { AlertTriangle, ArrowDownToLine, ArrowUpFromLine, Ban, Plus, ChevronDown, ChevronUp, Download, CheckCircle, Camera, Trash2 } from "lucide-react";
import { toast } from "@/hooks/use-toast";
import { StagePanel } from "@/components/admin/StagePanel";
import { WarehouseMaterialsTab } from "@/components/admin/warehouse/WarehouseMaterialsTab";
import { WarehouseInventoryTab } from "@/components/admin/warehouse/WarehouseInventoryTab";
import { WarehouseAnalyticsTab } from "@/components/admin/warehouse/WarehouseAnalyticsTab";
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

interface WarehouseMovement {
  id: string;
  item_id: string;
  order_id: string | null;
  movement_type: string;
  qty: number;
  note: string | null;
  created_by: string;
  created_at: string;
}

interface WarehousePanelProps {
  orders?: Order[];
  onStatusChange?: (orderId: string, newStatus: string) => Promise<void>;
}

export function WarehousePanel({ orders = [], onStatusChange }: WarehousePanelProps) {
  const [expandedOrderId, setExpandedOrderId] = useState<string | null>(null);
  const [orderFilesMap, setOrderFilesMap] = useState<Record<string, Tables<"order_files">[]>>({});
  const [items, setItems] = useState<WarehouseItemExt[]>([]);
  const [movements, setMovements] = useState<WarehouseMovement[]>([]);
  const [movementForm, setMovementForm] = useState({
    itemId: "", type: "in" as "in" | "out" | "writeoff", qty: "", note: "", orderId: "",
  });
  const [leftovers, setLeftovers] = useState<Record<string, { name: string; size: string }[]>>({});
  const [leftoverForm, setLeftoverForm] = useState<Record<string, { name: string; size: string }>>({});
  const [showLeftoverForm, setShowLeftoverForm] = useState<Record<string, boolean>>({});
  const [uploadingPhoto, setUploadingPhoto] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [photoOrderId, setPhotoOrderId] = useState<string | null>(null);

  useEffect(() => { fetchItems(); fetchMovements(); }, []);

  const fetchOrderFiles = async (orderId: string) => {
    if (orderFilesMap[orderId]) return;
    const { data } = await supabase.from("order_files").select("*").eq("order_id", orderId);
    setOrderFilesMap(prev => ({ ...prev, [orderId]: data || [] }));
  };

  const handleExpandOrder = (orderId: string) => {
    const isExp = expandedOrderId === orderId;
    setExpandedOrderId(isExp ? null : orderId);
    if (!isExp) fetchOrderFiles(orderId);
  };

  const addLeftover = (orderId: string) => {
    const form = leftoverForm[orderId] || { name: "", size: "" };
    if (!form.name.trim()) return;
    setLeftovers(prev => ({
      ...prev,
      [orderId]: [...(prev[orderId] || []), { name: form.name.trim(), size: form.size.trim() }],
    }));
    setLeftoverForm(prev => ({ ...prev, [orderId]: { name: "", size: "" } }));
    setShowLeftoverForm(prev => ({ ...prev, [orderId]: false }));
  };

  const removeLeftover = (orderId: string, idx: number) => {
    setLeftovers(prev => ({
      ...prev,
      [orderId]: (prev[orderId] || []).filter((_, i) => i !== idx),
    }));
  };

  const handlePhotoClick = (orderId: string) => {
    setPhotoOrderId(orderId);
    fileInputRef.current?.click();
  };

  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !photoOrderId) return;
    setUploadingPhoto(photoOrderId);
    try {
      const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, "_");
      const filePath = `${photoOrderId}/warehouse_photo_${Date.now()}_${safeName}`;
      const { error: upErr } = await supabase.storage.from("order-files").upload(filePath, file);
      if (upErr) throw upErr;
      await supabase.from("order_files").insert({
        order_id: photoOrderId,
        file_name: `warehouse_photo_${safeName}`,
        file_path: filePath,
        file_type: file.type,
      });
      // Refresh files for this order
      const { data } = await supabase.from("order_files").select("*").eq("order_id", photoOrderId);
      setOrderFilesMap(prev => ({ ...prev, [photoOrderId!]: data || [] }));
      toast({ title: "Фото загружено ✅" });
    } catch (err: any) {
      toast({ title: "Ошибка загрузки", description: err.message, variant: "destructive" });
    } finally {
      setUploadingPhoto(null);
      setPhotoOrderId(null);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  };

  const handleDownload = (filePath: string, fileName: string) => {
    downloadStorageFile("order-files", filePath, fileName);
  };

  const fetchItems = async () => {
    const { data } = await supabase.from("warehouse_items").select("*")
      .order("category").order("name");
    setItems((data as WarehouseItemExt[]) || []);
  };

  const fetchMovements = async () => {
    const { data } = await supabase.from("warehouse_movements").select("*")
      .order("created_at", { ascending: false }).limit(100);
    setMovements((data as WarehouseMovement[]) || []);
  };

  const recordMovement = async () => {
    if (!movementForm.itemId || !movementForm.qty) return;
    const { data: session } = await supabase.auth.getSession();
    const userId = session?.session?.user?.id;
    if (!userId) return;
    const qty = parseFloat(movementForm.qty) || 0;
    if (qty <= 0) return;

    const { error } = await supabase.from("warehouse_movements").insert({
      item_id: movementForm.itemId,
      movement_type: movementForm.type,
      qty,
      note: movementForm.note.trim() || null,
      created_by: userId,
      order_id: movementForm.orderId || null,
    });
    if (error) { toast({ title: "Ошибка", description: error.message, variant: "destructive" }); return; }

    const item = items.find(i => i.id === movementForm.itemId);
    if (item) {
      const newQty = movementForm.type === "in" ? item.qty_on_hand + qty : item.qty_on_hand - qty;
      await supabase.from("warehouse_items").update({ qty_on_hand: Math.max(0, newQty) }).eq("id", movementForm.itemId);
    }

    setMovementForm({ itemId: "", type: "in", qty: "", note: "", orderId: "" });
    fetchItems(); fetchMovements();
    toast({ title: movementForm.type === "in" ? "Приход записан" : movementForm.type === "out" ? "Расход записан" : "Списание записано" });
  };

  const importFromSupply = async () => {
    const { data: supplyMats } = await supabase.from("supply_materials").select("*").eq("status", "received");
    if (!supplyMats || supplyMats.length === 0) {
      toast({ title: "Нет полученных материалов в снабжении", variant: "destructive" }); return;
    }
    let added = 0;
    for (const mat of supplyMats) {
      const existing = items.find(i => i.name.toLowerCase() === (mat as any).material_name.toLowerCase() && i.category === "material");
      if (existing) {
        await supabase.from("warehouse_items").update({ qty_on_hand: existing.qty_on_hand + ((mat as any).qty_received || 0) }).eq("id", existing.id);
      } else {
        await supabase.from("warehouse_items").insert({
          name: (mat as any).material_name, category: "material", unit: (mat as any).unit || "шт",
          qty_on_hand: (mat as any).qty_received || 0,
        });
      }
      added++;
    }
    fetchItems();
    toast({ title: `Импортировано ${added} позиций из снабжения` });
  };

  const materials = items.filter(i => i.category === "material");
  const finished = items.filter(i => i.category === "finished");
  const lowStock = materials.filter(i => i.min_qty > 0 && i.qty_on_hand <= i.min_qty);

  const movementTypeLabel: Record<string, { label: string; icon: typeof ArrowDownToLine; color: string }> = {
    in: { label: "Приход", icon: ArrowDownToLine, color: "text-emerald-600" },
    out: { label: "Расход", icon: ArrowUpFromLine, color: "text-amber-600" },
    writeoff: { label: "Списание", icon: Ban, color: "text-destructive" },
  };

  const getOrderLabel = (orderId: string | null) => {
    if (!orderId) return null;
    const o = orders.find(x => x.id === orderId);
    return o ? `ID${o.order_number}` : null;
  };

  const warehouseOrders = orders.filter(o => o.status === "warehouse");

  return (
    <div className="space-y-4">
      {/* Hidden file input for photo uploads */}
      <input
        type="file"
        ref={fileInputRef}
        accept="image/*"
        capture="environment"
        className="hidden"
        onChange={handlePhotoUpload}
      />

      <div className="flex items-center justify-between">
        <h2 className="text-lg font-bold text-foreground">📦 Складской учёт</h2>
        <div className="flex gap-2">
          <Badge variant="outline">Материалов: {materials.length}</Badge>
          <Badge variant="secondary">Готовых: {finished.length}</Badge>
          {warehouseOrders.length > 0 && <Badge className="bg-emerald-600 gap-1">📋 Заказов: {warehouseOrders.length}</Badge>}
          {lowStock.length > 0 && <Badge variant="destructive" className="gap-1"><AlertTriangle className="h-3 w-3" /> {lowStock.length}</Badge>}
        </div>
      </div>

      {/* Incoming orders from production */}
      {warehouseOrders.length > 0 && (
        <div className="bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800 rounded-lg p-4">
          <h3 className="font-semibold text-sm mb-3 flex items-center gap-2">
            <ArrowDownToLine className="h-4 w-4 text-emerald-600" />
            Поступившие заказы из производства ({warehouseOrders.length})
          </h3>
          <div className="space-y-2">
            {warehouseOrders.map(o => {
              const isExp = expandedOrderId === o.id;
              const allFiles = orderFilesMap[o.id] || [];
              const clientFiles = allFiles.filter(f => !f.file_name.startsWith("constructor_") && !f.file_name.startsWith("supply_") && !f.file_name.startsWith("production_") && !f.file_name.startsWith("warehouse_photo_"));
              const constructorFiles = allFiles.filter(f => f.file_name.startsWith("constructor_"));
              const warehousePhotos = allFiles.filter(f => f.file_name.startsWith("warehouse_photo_"));
              const orderLeftovers = leftovers[o.id] || [];
              const form = leftoverForm[o.id] || { name: "", size: "" };
              return (
                <div key={o.id} className="bg-background rounded-md border overflow-hidden">
                  <div
                    className="px-4 py-3 flex items-center gap-3 cursor-pointer hover:bg-muted/30 transition-colors"
                    onClick={() => handleExpandOrder(o.id)}
                  >
                    <span className="text-xs font-mono text-primary font-semibold">ID{o.order_number}</span>
                    <span className="font-medium text-sm flex-1">{o.client_name}</span>
                    {o.description && <span className="text-xs text-muted-foreground max-w-[200px] truncate hidden md:inline">{o.description}</span>}
                    <span className="text-xs text-muted-foreground">
                      {new Date(o.created_at).toLocaleDateString("ru-RU")}
                    </span>
                    {isExp ? <ChevronUp className="h-4 w-4 text-muted-foreground" /> : <ChevronDown className="h-4 w-4 text-muted-foreground" />}
                  </div>
                  {isExp && (
                    <div className="border-t px-4 py-4 space-y-4">
                      {/* Client files */}
                      <section>
                        <h4 className="font-semibold text-xs mb-2">📎 Файлы от клиента</h4>
                        {clientFiles.length > 0 ? (
                          <div className="space-y-1">
                            {clientFiles.map(f => (
                              <Button key={f.id} variant="ghost" size="sm" className="justify-start text-xs w-full" onClick={() => handleDownload(f.file_path, f.file_name)}>
                                <Download className="mr-1.5 h-3 w-3" />{f.file_name}
                              </Button>
                            ))}
                          </div>
                        ) : <p className="text-xs text-muted-foreground">Нет файлов</p>}
                      </section>
                      {constructorFiles.length > 0 && (
                        <section>
                          <h4 className="font-semibold text-xs mb-2">📐 Файлы от конструктора</h4>
                          <div className="space-y-1">
                            {constructorFiles.map(f => (
                              <Button key={f.id} variant="ghost" size="sm" className="justify-start text-xs w-full" onClick={() => handleDownload(f.file_path, f.file_name)}>
                                <Download className="mr-1.5 h-3 w-3" />{f.file_name.replace(/^constructor_/, "")}
                              </Button>
                            ))}
                          </div>
                        </section>
                      )}

                      {/* Остатки от заказа */}
                      <section className="border-t pt-3">
                        <h4 className="font-semibold text-xs mb-2">📋 Остатки от заказа</h4>
                        {orderLeftovers.length > 0 && (
                          <div className="border rounded-md overflow-hidden mb-2">
                            <div className="grid grid-cols-[1fr_1fr_40px] bg-muted/50 text-[10px] font-semibold text-muted-foreground">
                              <div className="px-2 py-1.5">Наименование</div>
                              <div className="px-2 py-1.5">Размер</div>
                              <div></div>
                            </div>
                            {orderLeftovers.map((l, idx) => (
                              <div key={idx} className="grid grid-cols-[1fr_1fr_40px] border-t text-xs items-center">
                                <div className="px-2 py-1.5">{l.name}</div>
                                <div className="px-2 py-1.5 text-muted-foreground">{l.size || "—"}</div>
                                <Button variant="ghost" size="sm" className="h-6 w-6 p-0" onClick={() => removeLeftover(o.id, idx)}>
                                  <Trash2 className="h-3 w-3 text-destructive" />
                                </Button>
                              </div>
                            ))}
                          </div>
                        )}
                        {orderLeftovers.length === 0 && !showLeftoverForm[o.id] && (
                          <p className="text-xs text-muted-foreground mb-2">Нет остатков</p>
                        )}
                        {showLeftoverForm[o.id] ? (
                          <div className="flex gap-2 items-end border rounded-md p-2 bg-muted/20">
                            <div className="flex-1">
                              <label className="text-[10px] text-muted-foreground mb-0.5 block">Наименование</label>
                              <Input
                                value={form.name}
                                onChange={e => setLeftoverForm(prev => ({ ...prev, [o.id]: { ...form, name: e.target.value } }))}
                                placeholder="Материал..."
                                className="h-8 text-xs"
                              />
                            </div>
                            <div className="flex-1">
                              <label className="text-[10px] text-muted-foreground mb-0.5 block">Размер</label>
                              <Input
                                value={form.size}
                                onChange={e => setLeftoverForm(prev => ({ ...prev, [o.id]: { ...form, size: e.target.value } }))}
                                placeholder="100x200 мм"
                                className="h-8 text-xs"
                              />
                            </div>
                            <Button size="sm" className="h-8 px-3 gap-1" onClick={() => addLeftover(o.id)} disabled={!form.name.trim()}>
                              <Plus className="h-3.5 w-3.5" /> Сохранить
                            </Button>
                            <Button size="sm" variant="ghost" className="h-8 px-2" onClick={() => setShowLeftoverForm(prev => ({ ...prev, [o.id]: false }))}>
                              ✕
                            </Button>
                          </div>
                        ) : (
                          <Button
                            size="sm"
                            variant="outline"
                            className="gap-1.5 text-xs"
                            onClick={() => setShowLeftoverForm(prev => ({ ...prev, [o.id]: true }))}
                          >
                            <Plus className="h-3.5 w-3.5" /> Добавить остаток
                          </Button>
                        )}
                      </section>

                      {/* Фото заказ */}
                      <section className="border-t pt-3">
                        <h4 className="font-semibold text-xs mb-2">📸 Фото заказа</h4>
                        {warehousePhotos.length > 0 && (
                          <div className="flex flex-wrap gap-2 mb-2">
                            {warehousePhotos.map(f => (
                              <Button key={f.id} variant="ghost" size="sm" className="justify-start text-xs" onClick={() => handleDownload(f.file_path, f.file_name)}>
                                <Download className="mr-1.5 h-3 w-3" />{f.file_name.replace(/^warehouse_photo_\d+_/, "")}
                              </Button>
                            ))}
                          </div>
                        )}
                        <Button
                          size="sm"
                          variant="outline"
                          className="gap-1.5"
                          onClick={() => handlePhotoClick(o.id)}
                          disabled={uploadingPhoto === o.id}
                        >
                          <Camera className="h-4 w-4" />
                          {uploadingPhoto === o.id ? "Загрузка..." : "Фото заказ"}
                        </Button>
                      </section>

                      {/* Warehouse stage panel */}
                      <StagePanel order={o} stageKey="warehouse" filePrefix="warehouse" title="Склад" />
                      {/* Accept / issue button */}
                      {onStatusChange && (
                        <div className="pt-3 border-t flex gap-2">
                          <Button size="sm" className="gap-1.5" onClick={() => onStatusChange(o.id, "delivered")}>
                            <CheckCircle className="h-4 w-4" /> Выдано клиенту ✅
                          </Button>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Low stock alert */}
      {lowStock.length > 0 && (
        <div className="bg-destructive/10 border border-destructive/20 rounded-lg p-3">
          <div className="flex items-center gap-2 mb-1">
            <AlertTriangle className="h-4 w-4 text-destructive" />
            <span className="font-semibold text-destructive text-xs">Низкий остаток</span>
          </div>
          <div className="text-xs space-y-0.5">
            {lowStock.map(i => <p key={i.id}>{i.name}: <strong>{i.qty_on_hand}</strong> {i.unit} (мин. {i.min_qty})</p>)}
          </div>
        </div>
      )}

      <Tabs defaultValue="materials">
        <TabsList className="flex-wrap h-auto gap-1">
          <TabsTrigger value="materials">📦 Материалы ({materials.length})</TabsTrigger>
          <TabsTrigger value="finished">🪑 Готовая продукция ({finished.length})</TabsTrigger>
          <TabsTrigger value="movement">📝 Движение</TabsTrigger>
          <TabsTrigger value="journal">📜 Журнал ({movements.length})</TabsTrigger>
          <TabsTrigger value="inventory">📋 Инвентаризация</TabsTrigger>
          <TabsTrigger value="analytics">📊 Аналитика</TabsTrigger>
        </TabsList>

        <TabsContent value="materials">
          <div className="mb-3">
            <Button variant="ghost" size="sm" className="h-7 text-xs text-primary" onClick={importFromSupply}>
              ⬇️ Авто-приёмка из снабжения
            </Button>
          </div>
          <WarehouseMaterialsTab items={items} orders={orders} onRefresh={() => { fetchItems(); fetchMovements(); }} category="material" title="Материалы" emoji="📦" />
        </TabsContent>

        <TabsContent value="finished">
          <WarehouseMaterialsTab items={items} orders={orders} onRefresh={() => { fetchItems(); fetchMovements(); }} category="finished" title="Готовая продукция" emoji="🪑" />
        </TabsContent>

        <TabsContent value="movement">
          <div className="space-y-4 max-w-lg">
            <h3 className="font-semibold">📝 Записать движение</h3>
            <div>
              <label className="text-xs text-muted-foreground mb-1 block">Позиция *</label>
              <select value={movementForm.itemId} onChange={e => setMovementForm(p => ({ ...p, itemId: e.target.value }))}
                className="w-full h-10 text-sm border rounded-md px-3 bg-background">
                <option value="">Выберите позицию...</option>
                {items.map(i => <option key={i.id} value={i.id}>{i.name} ({i.qty_on_hand} {i.unit})</option>)}
              </select>
            </div>
            <div className="grid grid-cols-3 gap-2">
              {(["in", "out", "writeoff"] as const).map(t => {
                const m = movementTypeLabel[t];
                return (
                  <Button key={t} variant={movementForm.type === t ? "default" : "outline"} size="sm"
                    onClick={() => setMovementForm(p => ({ ...p, type: t }))}>
                    <m.icon className="mr-1.5 h-3.5 w-3.5" /> {m.label}
                  </Button>
                );
              })}
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-xs text-muted-foreground mb-1 block">Количество *</label>
                <Input value={movementForm.qty} onChange={e => setMovementForm(p => ({ ...p, qty: e.target.value }))} type="number" placeholder="0" />
              </div>
              <div>
                <label className="text-xs text-muted-foreground mb-1 block">Привязать к заказу</label>
                <select value={movementForm.orderId} onChange={e => setMovementForm(p => ({ ...p, orderId: e.target.value }))}
                  className="w-full h-10 text-sm border rounded-md px-3 bg-background">
                  <option value="">— Без привязки —</option>
                  {orders.filter(o => !["archived", "lost"].includes(o.status)).map(o => (
                    <option key={o.id} value={o.id}>ID{o.order_number} — {o.client_name}</option>
                  ))}
                </select>
              </div>
            </div>
            <div>
              <label className="text-xs text-muted-foreground mb-1 block">Примечание</label>
              <Input value={movementForm.note} onChange={e => setMovementForm(p => ({ ...p, note: e.target.value }))} placeholder="Комментарий" />
            </div>
            <Button onClick={recordMovement} disabled={!movementForm.itemId || !movementForm.qty}>
              Записать движение
            </Button>
          </div>
        </TabsContent>

        <TabsContent value="journal">
          <h3 className="font-semibold mb-3">📜 Журнал движения (последние 100)</h3>
          {movements.length > 0 ? (
            <div className="border rounded-md overflow-hidden">
              <div className="grid bg-muted/50 border-b text-[10px] font-semibold text-muted-foreground"
                style={{ gridTemplateColumns: "1fr 80px 70px 70px 100px 100px" }}>
                <div className="px-3 py-2">Позиция</div>
                <div className="px-2 py-2">Тип</div>
                <div className="px-2 py-2 text-right">Кол-во</div>
                <div className="px-2 py-2">Заказ</div>
                <div className="px-2 py-2">Примечание</div>
                <div className="px-2 py-2">Дата</div>
              </div>
              <div className="divide-y max-h-[500px] overflow-y-auto">
                {movements.map(mv => {
                  const item = items.find(i => i.id === mv.item_id);
                  const mt = movementTypeLabel[mv.movement_type] || movementTypeLabel.in;
                  const MtIcon = mt.icon;
                  return (
                    <div key={mv.id} className="grid items-center text-xs"
                      style={{ gridTemplateColumns: "1fr 80px 70px 70px 100px 100px" }}>
                      <div className="px-3 py-2 font-medium truncate">{item?.name || "?"}</div>
                      <div className={`px-2 py-2 flex items-center gap-1 ${mt.color}`}>
                        <MtIcon className="h-3 w-3" /> {mt.label}
                      </div>
                      <div className="px-2 py-2 text-right tabular-nums font-medium">{mv.qty}</div>
                      <div className="px-2 py-2 text-primary font-mono">{getOrderLabel(mv.order_id) || "—"}</div>
                      <div className="px-2 py-2 text-muted-foreground truncate">{mv.note || "—"}</div>
                      <div className="px-2 py-2 text-muted-foreground">
                        {new Date(mv.created_at).toLocaleString("ru-RU", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" })}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          ) : (
            <p className="text-sm text-muted-foreground">Нет записей</p>
          )}
        </TabsContent>

        <TabsContent value="inventory">
          <WarehouseInventoryTab items={items} onRefresh={() => { fetchItems(); fetchMovements(); }} />
        </TabsContent>

        <TabsContent value="analytics">
          <WarehouseAnalyticsTab items={items} />
        </TabsContent>
      </Tabs>
    </div>
  );
}
