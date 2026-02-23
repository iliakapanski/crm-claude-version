import { useState, useMemo, useEffect, useCallback } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Checkbox } from "@/components/ui/checkbox";
import { Download, CheckCircle2, Archive, RotateCcw, Send, FileText, Pencil, Trash2, Eye } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { downloadStorageFile } from "@/lib/downloadFile";
import { toast } from "@/hooks/use-toast";
import type { Tables } from "@/integrations/supabase/types";
import { OrderBlank } from "@/components/admin/OrderBlank";
import { EditablePriceList } from "@/components/admin/EditablePriceList";
import { StagePanel } from "@/components/admin/StagePanel";
import { SupplyPanel } from "@/components/admin/SupplyPanel";
import { SendToStageSection } from "@/components/admin/SendToStageSection";
import { PRICE_LIST, type PriceItem, type OrderLine } from "@/lib/priceList";
import type { StaffRole } from "@/hooks/useAuth";
import { toast as sonnerToast } from "sonner";

type SavedBlank = Tables<"order_blanks">;

type Order = Tables<"orders">;
type OrderFile = Tables<"order_files">;

interface OrderDetailDialogProps {
  order: Order | null;
  files: OrderFile[];
  defaultTab?: string;
  userRoles?: StaffRole[];
  onClose: () => void;
  onArchive: (orderId: string) => void;
  onRestore: (orderId: string) => void;
  onStatusChange?: (orderId: string, newStatus: string) => Promise<void>;
}

export function OrderDetailDialog({ order, files, defaultTab = "details", userRoles = [], onClose, onArchive, onRestore, onStatusChange }: OrderDetailDialogProps) {
  // Per-card editable price list (reset when dialog closes/reopens)
  const [customPrices, setCustomPrices] = useState<PriceItem[]>([...PRICE_LIST]);
  const [selectedFileIds, setSelectedFileIds] = useState<Set<string>>(new Set());
  const [sendingTo, setSendingTo] = useState<string | null>(null);
  const [savedBlanks, setSavedBlanks] = useState<SavedBlank[]>([]);
  const [editingBlank, setEditingBlank] = useState<SavedBlank | null>(null);
  const [blankMode, setBlankMode] = useState<"list" | "new" | "edit">("list");

  const fetchBlanks = useCallback(async () => {
    if (!order) return;
    const { data } = await supabase
      .from("order_blanks")
      .select("*")
      .eq("order_id", order.id)
      .order("created_at", { ascending: false });
    if (data) setSavedBlanks(data);
  }, [order?.id]);

  useEffect(() => {
    if (order) {
      fetchBlanks();
      setBlankMode("list");
      setEditingBlank(null);
      // Reset per-order state when switching between orders
      setCustomPrices([...PRICE_LIST]);
      setSelectedFileIds(new Set());
      setSendingTo(null);
    }
  }, [order?.id]);

  const deleteBlank = async (blankId: string) => {
    const { error } = await supabase.from("order_blanks").delete().eq("id", blankId);
    if (error) {
      sonnerToast.error("Ошибка удаления: " + error.message);
    } else {
      sonnerToast.success("Бланк удалён");
      fetchBlanks();
    }
  };

  if (!order) return null;

  const clientFiles = files.filter(f => !f.file_name.startsWith("constructor_") && !f.file_name.startsWith("supply_"));

  const toggleFile = (id: string) => {
    setSelectedFileIds(prev => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id); else next.add(id);
      return next;
    });
  };

  const toggleAll = () => {
    if (selectedFileIds.size === clientFiles.length) {
      setSelectedFileIds(new Set());
    } else {
      setSelectedFileIds(new Set(clientFiles.map(f => f.id)));
    }
  };

  const sendSelectedFiles = async (targetPrefix: string, targetLabel: string) => {
    const selected = clientFiles.filter(f => selectedFileIds.has(f.id));
    if (selected.length === 0) {
      toast({ title: "Выберите файлы для отправки", variant: "destructive" });
      return;
    }
    setSendingTo(targetPrefix);
    try {
      for (const file of selected) {
        const srcPath = file.file_path;
        const destPath = `${order!.id}/${targetPrefix}_copy_${Date.now()}_${file.file_name.replace(/[^a-zA-Z0-9._-]/g, "_")}`;
        const { data: blob, error: dlErr } = await supabase.storage.from("order-files").download(srcPath);
        if (dlErr) throw dlErr;
        const { error: upErr } = await supabase.storage.from("order-files").upload(destPath, blob);
        if (upErr) throw upErr;
        const { error: dbErr } = await supabase.from("order_files").insert({
          order_id: order!.id,
          file_name: `${targetPrefix}_${file.file_name}`,
          file_path: destPath,
          file_type: file.file_type || null,
        });
        if (dbErr) throw dbErr;
      }
      toast({ title: `${selected.length} файл(ов) отправлено: ${targetLabel}` });
      setSelectedFileIds(new Set());
      onClose();
    } catch (err: any) {
      toast({ title: "Ошибка отправки", description: err.message, variant: "destructive" });
    } finally {
      setSendingTo(null);
    }
  };

  const checklist = Array.isArray(order.checklist_items) ? (order.checklist_items as string[]) : [];
  const isArchived = order.status === "archived";

  // Role-based tab visibility
  const isAdmin = userRoles.includes("admin");
  const isManager = userRoles.includes("manager");
  const isFullAccess = isAdmin || isManager || userRoles.length === 0;
  const isConstructorOnly = !isFullAccess && userRoles.includes("constructor") && !userRoles.includes("supply");
  const isSupplyOnly = !isFullAccess && userRoles.includes("supply") && !userRoles.includes("constructor");
  // Show tabs based on role
  const showDetails = isFullAccess;
  const showConstructor = isFullAccess || userRoles.includes("constructor");
  const showSupply = isFullAccess || userRoles.includes("supply");
  const showBlank = isFullAccess;
  const showPrices = isFullAccess;

  const handleDownload = (filePath: string, fileName: string) => {
    downloadStorageFile("order-files", filePath, fileName);
  };

  return (
    <Dialog open={!!order} onOpenChange={() => onClose()}>
      <DialogContent className="!max-w-none w-[95vw] md:w-[min(1000px,92vw)] flex flex-col max-h-[90vh] overflow-hidden" onInteractOutside={(e) => e.preventDefault()}>
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 flex-wrap">
            {order.client_name}
            <Badge variant={order.order_type === "reclamation" ? "destructive" : order.order_type === "small_order" ? "secondary" : "default"}>
              {{ new_order: "Новый заказ", facades_order: "Фасады", veneer_order: "Шпонирование", reclamation: "Рекламация", small_order: "Мелкий заказ" }[order.order_type] ?? order.order_type}
            </Badge>
            {isArchived && <Badge variant="secondary">Архив</Badge>}
          </DialogTitle>
        </DialogHeader>

        <Tabs defaultValue={defaultTab} key={defaultTab} className="flex flex-col flex-1 min-h-0">
          <TabsList className="mb-3 shrink-0 flex-wrap h-auto gap-1">
            {showDetails && <TabsTrigger value="details">Детали</TabsTrigger>}
            {showConstructor && <TabsTrigger value="constructor">Конструктор</TabsTrigger>}
            {showSupply && <TabsTrigger value="supply">Снабжение</TabsTrigger>}
            {showBlank && <TabsTrigger value="blank">Бланк услуг</TabsTrigger>}
            {showPrices && <TabsTrigger value="prices">Прайс-лист</TabsTrigger>}
          </TabsList>

          <TabsContent value="details" className="flex-1 overflow-y-auto">
            <div className="space-y-4 text-sm">
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <span className="text-muted-foreground">Телефон:</span>
                  <p className="font-medium">{order.client_phone}</p>
                </div>
                <div>
                  <span className="text-muted-foreground">Email:</span>
                  <p className="font-medium">{order.client_email || "—"}</p>
                </div>
                <div>
                  <span className="text-muted-foreground">Дата:</span>
                  <p className="font-medium">{new Date(order.created_at).toLocaleString("ru-RU")}</p>
                </div>
                <div>
                  <span className="text-muted-foreground">Статус:</span>
                  <p className="font-medium">{order.status}</p>
                </div>
              </div>

              {order.description && (
                <div>
                  <span className="text-muted-foreground">Описание:</span>
                  <p className="mt-1 whitespace-pre-wrap">{order.description}</p>
                </div>
              )}

              {checklist.length > 0 && (
                <div>
                  <span className="text-muted-foreground">Подтверждённые пункты:</span>
                  <ul className="mt-1 space-y-1">
                    {checklist.map((item, i) => (
                      <li key={i} className="flex items-start gap-2">
                        <CheckCircle2 className="h-4 w-4 text-success mt-0.5 shrink-0" />
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {clientFiles.length > 0 ? (
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <span className="text-muted-foreground">Файлы клиента:</span>
                    <label className="flex items-center gap-1.5 cursor-pointer text-xs text-muted-foreground hover:text-foreground">
                      <Checkbox
                        checked={selectedFileIds.size === clientFiles.length && clientFiles.length > 0}
                        onCheckedChange={toggleAll}
                      />
                      Выбрать все
                    </label>
                  </div>
                  <div className="mt-1 space-y-1">
                    {clientFiles.map((file) => (
                      <div key={file.id} className="flex items-center gap-2">
                        <Checkbox
                          checked={selectedFileIds.has(file.id)}
                          onCheckedChange={() => toggleFile(file.id)}
                        />
                        <Button
                          variant="outline"
                          size="sm"
                          className="flex-1 justify-start"
                          onClick={() => handleDownload(file.file_path, file.file_name)}
                        >
                          <Download className="mr-2 h-3 w-3" />
                          {file.file_name}
                        </Button>
                      </div>
                    ))}
                  </div>
                  {selectedFileIds.size > 0 && (
                    <div className="flex gap-2 mt-2">
                      <Button
                        size="sm"
                        variant="outline"
                        className="flex-1"
                        disabled={!!sendingTo}
                        onClick={() => sendSelectedFiles("constructor", "Конструктору")}
                      >
                        <Send className="mr-1.5 h-3 w-3" />
                        📐 {sendingTo === "constructor" ? "Отправка..." : "Конструктору"}
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        className="flex-1"
                        disabled={!!sendingTo}
                        onClick={() => sendSelectedFiles("supply", "Снабжению")}
                      >
                        <Send className="mr-1.5 h-3 w-3" />
                        📦 {sendingTo === "supply" ? "Отправка..." : "Снабжению"}
                      </Button>
                    </div>
                  )}
                </div>
              ) : null}

              {/* Send to Constructor / Supply actions */}
              {onStatusChange && !isArchived && (
                <div className="space-y-2 pt-2 border-t">
                  <p className="text-xs text-muted-foreground font-medium">Отправить заказ:</p>
                  <SendToStageSection
                    order={order}
                    targetStage="constructor"
                    filePrefix="constructor"
                    label="Отправить конструктору"
                    icon="📐"
                    onStatusChange={onStatusChange}
                    onSent={onClose}
                  />
                  <SendToStageSection
                    order={order}
                    targetStage="supply"
                    filePrefix="supply"
                    label="Отправить в снабжение"
                    icon="📦"
                    onStatusChange={onStatusChange}
                    onSent={onClose}
                  />
                </div>
              )}
            </div>
          </TabsContent>

          <TabsContent value="constructor" className="flex-1 overflow-y-auto">
            <StagePanel order={order} stageKey="constructor" filePrefix="constructor" title="Конструктор" showSpecs />
          </TabsContent>

          <TabsContent value="supply" className="flex-1 overflow-y-auto">
            <SupplyPanel order={order} />
          </TabsContent>




          <TabsContent value="blank" className="flex-1 overflow-y-auto">
            {blankMode === "list" && (
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-semibold">Сохранённые бланки</h3>
                  <Button size="sm" className="gap-1" onClick={() => { setEditingBlank(null); setBlankMode("new"); }}>
                    <FileText className="h-3.5 w-3.5" /> Новый бланк
                  </Button>
                </div>
                {savedBlanks.length === 0 ? (
                  <p className="text-xs text-muted-foreground py-6 text-center">
                    Нет сохранённых бланков. Нажмите «Новый бланк» чтобы создать.
                  </p>
                ) : (
                  <div className="space-y-2">
                    {savedBlanks.map((blank) => (
                      <div key={blank.id} className="border rounded-md p-3 flex items-center justify-between hover:bg-muted/30 transition-colors">
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="text-xs font-bold text-primary">ID {blank.blank_number}</span>
                            <span className="text-xs text-muted-foreground">
                              {new Date(blank.created_at).toLocaleDateString("ru-RU")}
                            </span>
                            {blank.order_title && (
                              <span className="text-xs">{blank.order_title}</span>
                            )}
                          </div>
                          <div className="flex items-center gap-3 mt-1 text-xs text-muted-foreground">
                            {blank.manager && <span>Менеджер: {blank.manager}</span>}
                            <span className="font-medium text-foreground">
                              {Number(blank.total).toLocaleString("ru-RU")} ₸
                            </span>
                            <span>НДС: {Number(blank.nds).toLocaleString("ru-RU")} ₸</span>
                          </div>
                        </div>
                        <div className="flex gap-1 shrink-0">
                          <Button size="sm" variant="ghost" className="h-7 w-7 p-0"
                            onClick={() => { setEditingBlank(blank); setBlankMode("edit"); }}>
                            <Pencil className="h-3.5 w-3.5" />
                          </Button>
                          <Button size="sm" variant="ghost" className="h-7 w-7 p-0 text-destructive hover:text-destructive"
                            onClick={() => deleteBlank(blank.id)}>
                            <Trash2 className="h-3.5 w-3.5" />
                          </Button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
            {(blankMode === "new" || blankMode === "edit") && (
              <div className="space-y-2">
                <Button size="sm" variant="ghost" className="gap-1 text-xs" onClick={() => { setBlankMode("list"); setEditingBlank(null); fetchBlanks(); }}>
                  ← Назад к списку
                </Button>
                <OrderBlank
                  order={order}
                  priceList={customPrices}
                  editBlank={editingBlank}
                  onSaved={() => { setBlankMode("list"); setEditingBlank(null); fetchBlanks(); }}
                />
              </div>
            )}
          </TabsContent>

          <TabsContent value="prices" className="flex-1 overflow-y-auto">
            <div className="mb-2">
              <p className="text-xs text-muted-foreground">
                Цены редактируются только для этого заказа. Изменения применяются при формировании бланка.
              </p>
            </div>
            <EditablePriceList prices={customPrices} onChange={setCustomPrices} />
          </TabsContent>
        </Tabs>

        <DialogFooter>
          {isArchived ? (
            <Button variant="outline" onClick={() => { onRestore(order.id); onClose(); }}>
              <RotateCcw className="mr-2 h-4 w-4" />
              Восстановить
            </Button>
          ) : (
            <Button variant="outline" onClick={() => { onArchive(order.id); onClose(); }}>
              <Archive className="mr-2 h-4 w-4" />
              В архив
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
