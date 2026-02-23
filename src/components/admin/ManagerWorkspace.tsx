import { useState, useRef, useCallback } from "react";
import { supabase } from "@/integrations/supabase/client";
import { downloadStorageFile } from "@/lib/downloadFile";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "@/hooks/use-toast";
import { Search, ChevronDown, ChevronUp, Save, Send, Download, Edit2, Copy, CheckCircle2, Plus, X, Paperclip, Users, FolderOpen, FolderClosed, CheckSquare, Square, FileText, UserCircle } from "lucide-react";
import type { Tables } from "@/integrations/supabase/types";
import { DocumentGenerator } from "@/components/admin/DocumentGenerator";
import { OrderBlanksManager } from "@/components/admin/OrderBlanksManager";
import { MaterialBlank } from "@/components/admin/MaterialBlank";
import { ReadOnlyPriceList } from "@/components/admin/ReadOnlyPriceList";
import { ManagerTrackingBoards } from "@/components/admin/ManagerTrackingBoards";
import { ClientsList } from "@/components/admin/ClientsList";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { ORDER_TYPE_LABELS, STATUS_LABELS } from "@/lib/constants";

type Order = Tables<"orders">;

interface ManagerWorkspaceProps {
  orders: Order[];
  blankTotals: Record<string, number>;
  onStatusChange: (orderId: string, newStatus: string) => Promise<void>;
  onRefresh: () => void;
}

interface OrderFiles {
  [orderId: string]: Tables<"order_files">[];
}

interface SentFlags {
  [orderId: string]: { constructor: boolean; supply: boolean };
}

// Track which individual files have been copied to which target
interface CopiedFiles {
  [fileId_target: string]: boolean;
}

function FilesFolderSection({
  files,
  orderId,
  copiedFiles,
  copyingFile,
  onDownload,
  onCopyFile,
  onInfoSent,
}: {
  files: Tables<"order_files">[];
  orderId: string;
  copiedFiles: CopiedFiles;
  copyingFile: string | null;
  onDownload: (filePath: string, fileName: string) => void;
  onCopyFile: (file: Tables<"order_files">, orderId: string, target: "constructor" | "supply") => void;
  onInfoSent: (orderId: string, target: "constructor" | "supply") => Promise<void>;
}) {
  const [open, setOpen] = useState(false);
  const [selected, setSelected] = useState<Set<string>>(new Set());

  const allSelected = selected.size === files.length && files.length > 0;

  const toggleAll = () => {
    if (allSelected) {
      setSelected(new Set());
    } else {
      setSelected(new Set(files.map(f => f.id)));
    }
  };

  const toggleFile = (id: string) => {
    setSelected(prev => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const sendSelected = async (target: "constructor" | "supply") => {
    const toSend = files.filter(f => selected.has(f.id));
    for (const f of toSend) {
      await onCopyFile(f, orderId, target);
    }
  };

  const selectedFiles = files.filter(f => selected.has(f.id));

  return (
    <div className="border rounded-lg overflow-hidden">
      <button
        onClick={() => setOpen(o => !o)}
        className="w-full flex items-center gap-2 px-3 py-2 bg-muted/40 hover:bg-muted/60 transition-colors text-left"
      >
        {open ? <FolderOpen className="h-4 w-4 text-amber-500" /> : <FolderClosed className="h-4 w-4 text-amber-500" />}
        <span className="text-xs font-semibold flex-1">Файлы клиента ({files.length})</span>
        {open ? <ChevronUp className="h-3.5 w-3.5 text-muted-foreground" /> : <ChevronDown className="h-3.5 w-3.5 text-muted-foreground" />}
      </button>
      {open && (
        <div className="p-2 space-y-2">
          {/* Select all + bulk actions */}
          <div className="flex items-center gap-2 flex-wrap">
            <button
              onClick={toggleAll}
              className="flex items-center gap-1.5 text-xs text-muted-foreground hover:text-foreground transition-colors"
            >
              {allSelected ? <CheckSquare className="h-3.5 w-3.5 text-primary" /> : <Square className="h-3.5 w-3.5" />}
              Выделить всё
            </button>
            {selected.size > 0 && (
              <>
                <Badge variant="secondary" className="text-[10px]">{selected.size} выбрано</Badge>
                <Button
                  variant="outline"
                  size="sm"
                  className="h-7 text-xs gap-1"
                  onClick={() => sendSelected("constructor")}
                >
                  📐 Конструктору ({selected.size})
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  className="h-7 text-xs gap-1"
                  onClick={() => sendSelected("supply")}
                >
                  📦 Снабжению ({selected.size})
                </Button>
              </>
            )}
          </div>
          {/* File list */}
          <div className="space-y-1">
            {files.map(f => (
              <div key={f.id} className="flex items-center gap-1.5">
                <button onClick={() => toggleFile(f.id)} className="shrink-0">
                  {selected.has(f.id) ? <CheckSquare className="h-3.5 w-3.5 text-primary" /> : <Square className="h-3.5 w-3.5 text-muted-foreground" />}
                </button>
                <Button
                  variant="outline"
                  size="sm"
                  className="justify-start text-xs h-7 flex-1 min-w-0"
                  onClick={() => onDownload(f.file_path, f.file_name)}
                >
                  <Download className="mr-1.5 h-3 w-3 shrink-0" />
                  <span className="truncate">{f.file_name}</span>
                </Button>
                <Button
                  variant={copiedFiles[`${f.id}_constructor`] ? "secondary" : "outline"}
                  size="sm"
                  className="h-7 px-1.5 shrink-0"
                  title="Конструктору"
                  disabled={copyingFile === `${f.id}_constructor`}
                  onClick={() => onCopyFile(f, orderId, "constructor")}
                >
                  {copiedFiles[`${f.id}_constructor`] ? <CheckCircle2 className="h-3 w-3 text-green-600" /> : <span className="text-xs">📐</span>}
                </Button>
                <Button
                  variant={copiedFiles[`${f.id}_supply`] ? "secondary" : "outline"}
                  size="sm"
                  className="h-7 px-1.5 shrink-0"
                  title="Снабжению"
                  disabled={copyingFile === `${f.id}_supply`}
                  onClick={() => onCopyFile(f, orderId, "supply")}
                >
                  {copiedFiles[`${f.id}_supply`] ? <CheckCircle2 className="h-3 w-3 text-green-600" /> : <span className="text-xs">📦</span>}
                </Button>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

function CollapsibleClientsSection() {
  const [open, setOpen] = useState(false);
  return (
    <div className="border-2 border-foreground rounded-xl bg-white">
      <button
        onClick={() => setOpen(o => !o)}
        className="w-full flex items-center justify-between px-4 py-3 hover:bg-muted/30 transition-colors rounded-xl"
      >
        <h3 className="text-sm font-bold text-black flex items-center gap-2">
          <Users className="h-4 w-4" /> Клиенты
        </h3>
        {open ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
      </button>
      {open && (
        <div className="px-4 pb-4">
          <ClientsList />
        </div>
      )}
    </div>
  );
}

export function ManagerWorkspace({ orders, blankTotals, onStatusChange, onRefresh }: ManagerWorkspaceProps) {
  const [search, setSearch] = useState("");
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editForm, setEditForm] = useState<{ client_name: string; client_phone: string; client_email: string; description: string; order_type: string }>({ client_name: "", client_phone: "", client_email: "", description: "", order_type: "" });
  const [orderFiles, setOrderFiles] = useState<OrderFiles>({});
  const [sentFlags, setSentFlags] = useState<SentFlags>({});
  const [saving, setSaving] = useState(false);
  const [copiedFiles, setCopiedFiles] = useState<CopiedFiles>({});
  
  const [copyingFile, setCopyingFile] = useState<string | null>(null);
  const [commentText, setCommentText] = useState<{ [orderId_target: string]: string }>({});

  // Add order form
  const [showAddForm, setShowAddForm] = useState(false);
  const [addingOrder, setAddingOrder] = useState(false);
  const [createdOrder, setCreatedOrder] = useState<Order | null>(null);
  const [addFormTab, setAddFormTab] = useState<"info" | "services" | "materials" | "docs" | "client">("info");
  const [newOrder, setNewOrder] = useState({
    client_name: "",
    client_phone: "",
    client_email: "",
    description: "",
    order_type: "new_order",
  });
  const [newOrderFiles, setNewOrderFiles] = useState<File[]>([]);
  const fileInputRef = useRef<HTMLInputElement>(null);
  // Client profile editing state
  const [clientProfile, setClientProfile] = useState({ company_name: "", position: "", full_name: "", phone: "", email: "" });
  const [savingProfile, setSavingProfile] = useState(false);
  // Filter orders for manager stages (received + clarifying + processed) + search
  // Show received orders + the currently expanded order (even if from boards)
  const managerOrders = orders.filter(
    (o) => o.status === "received" || o.id === expandedId
  );

  const filtered = managerOrders.filter((o) => {
    if (!search.trim()) return true;
    const q = search.toLowerCase();
    return (
      o.client_name.toLowerCase().includes(q) ||
      o.client_phone.includes(q) ||
      (o.client_email?.toLowerCase().includes(q) ?? false) ||
      (o.description?.toLowerCase().includes(q) ?? false) ||
      String(o.order_number).includes(q)
    );
  });

  const toggleExpand = async (order: Order) => {
    if (expandedId === order.id) {
      setExpandedId(null);
      setEditingId(null);
      return;
    }
    setExpandedId(order.id);
    setEditingId(null);
    // Load files and check sent flags
    const { data: allFiles } = await supabase.from("order_files").select("*").eq("order_id", order.id);
    const files = allFiles || [];
    setOrderFiles((prev) => ({ ...prev, [order.id]: files }));
    // Check if constructor/supply files were already sent
    const hasConstructor = files.some((f) => f.file_name.startsWith("constructor_"));
    const hasSupply = files.some((f) => f.file_name.startsWith("supply_"));
    setSentFlags((prev) => ({ ...prev, [order.id]: { constructor: hasConstructor, supply: hasSupply } }));
  };

  const startEdit = (order: Order) => {
    setEditingId(order.id);
    setEditForm({
      client_name: order.client_name,
      client_phone: order.client_phone,
      client_email: order.client_email || "",
      description: order.description || "",
      order_type: order.order_type,
    });
  };

  const saveEdit = async (orderId: string) => {
    setSaving(true);
    try {
      const { error } = await supabase.from("orders").update({
        client_name: editForm.client_name,
        client_phone: editForm.client_phone,
        client_email: editForm.client_email || null,
        description: editForm.description || null,
        order_type: editForm.order_type,
      }).eq("id", orderId);
      if (error) throw error;
      toast({ title: "Заказ обновлён" });
      setEditingId(null);
      onRefresh();
    } catch (err: any) {
      toast({ title: "Ошибка", description: err.message, variant: "destructive" });
    } finally {
      setSaving(false);
    }
  };

  const handleDownload = (filePath: string, fileName: string) => {
    downloadStorageFile("order-files", filePath, fileName);
  };

  const handleStatusChangeAndRefresh = async (orderId: string, newStatus: string) => {
    await onStatusChange(orderId, newStatus);
    setExpandedId(null);
  };

  const handleInfoSent = async (orderId: string, target: "constructor" | "supply") => {
    setSentFlags((prev) => ({
      ...prev,
      [orderId]: { ...prev[orderId], [target]: true },
    }));
    // Reload files
    const { data } = await supabase.from("order_files").select("*").eq("order_id", orderId);
    setOrderFiles((prev) => ({ ...prev, [orderId]: data || [] }));
  };

  // Copy a client file to a specialist (creates a new order_files record with prefix)
  const copyFileToTarget = async (file: Tables<"order_files">, orderId: string, target: "constructor" | "supply") => {
    const key = `${file.id}_${target}`;
    if (copiedFiles[key]) return;
    setCopyingFile(key);
    try {
      const prefixedName = `${target}_${file.file_name}`;
      // Check if already copied
      const { data: existing } = await supabase.from("order_files").select("id").eq("order_id", orderId).eq("file_name", prefixedName).limit(1);
      if (existing && existing.length > 0) {
        setCopiedFiles((prev) => ({ ...prev, [key]: true }));
        toast({ title: "Файл уже был скопирован ранее" });
        return;
      }
      // Download and re-upload to create a real copy
      const newPath = `${orderId}/${target}_${Date.now()}_${file.file_name.replace(/[^a-zA-Z0-9._-]/g, "_")}`;
      const { data: blob, error: dlError } = await supabase.storage.from("order-files").download(file.file_path);
      if (dlError || !blob) throw dlError || new Error("Download failed");
      const { error: upError } = await supabase.storage.from("order-files").upload(newPath, blob);
      if (upError) throw upError;

      const { error: dbError } = await supabase.from("order_files").insert({
        order_id: orderId,
        file_name: prefixedName,
        file_path: newPath,
        file_type: file.file_type,
      });
      if (dbError) throw dbError;

      setCopiedFiles((prev) => ({ ...prev, [key]: true }));
      handleInfoSent(orderId, target);
      toast({ title: `Файл скопирован для ${target === "constructor" ? "конструктора" : "снабжения"}` });
    } catch (err: any) {
      toast({ title: "Ошибка копирования", description: err.message, variant: "destructive" });
    } finally {
      setCopyingFile(null);
    }
  };

  // Send a comment to a specialist stage
  const sendComment = async (orderId: string, target: "constructor" | "supply") => {
    const key = `${orderId}_${target}`;
    const text = commentText[key]?.trim();
    if (!text) return;
    try {
      const { data: session } = await supabase.auth.getSession();
      const userId = session?.session?.user?.id;
      if (!userId) return;
      const { error } = await supabase.from("order_comments").insert({
        order_id: orderId,
        user_id: userId,
        stage: target,
        content: text,
      });
      if (error) throw error;
      setCommentText((prev) => ({ ...prev, [key]: "" }));
      toast({ title: `Комментарий отправлен ${target === "constructor" ? "конструктору" : "в снабжение"}` });
    } catch (err: any) {
      toast({ title: "Ошибка", description: err.message, variant: "destructive" });
    }
  };

  const createOrder = async () => {
    if (!newOrder.client_name.trim() || !newOrder.client_phone.trim()) {
      toast({ title: "Заполните имя и телефон", variant: "destructive" });
      return;
    }
    setAddingOrder(true);
    try {
      const { data, error } = await supabase.from("orders").insert({
        client_name: newOrder.client_name.trim(),
        client_phone: newOrder.client_phone.trim(),
        client_email: newOrder.client_email.trim() || null,
        description: newOrder.description.trim() || null,
        order_type: newOrder.order_type,
        status: "clarifying",
      }).select().single();
      if (error) throw error;

      // Upload attached files
      if (data && newOrderFiles.length > 0) {
        for (const file of newOrderFiles) {
          const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, "_");
          const filePath = `${data.id}/${Date.now()}_${safeName}`;
          const { error: uploadError } = await supabase.storage
            .from("order-files")
            .upload(filePath, file);
          if (uploadError) {
            console.error("Upload error:", uploadError);
            continue;
          }
          await supabase.from("order_files").insert({
            order_id: data.id,
            file_name: file.name,
            file_path: filePath,
            file_type: file.type || null,
          });
        }
      }

      toast({ title: "Заказ создан" + (newOrderFiles.length > 0 ? ` (${newOrderFiles.length} файлов)` : "") });
      setCreatedOrder(data);
      setAddFormTab("services");
      // Pre-fill client profile
      setClientProfile({
        company_name: "",
        position: "",
        full_name: newOrder.client_name.trim(),
        phone: newOrder.client_phone.trim(),
        email: newOrder.client_email.trim(),
      });
      setNewOrderFiles([]);
      onRefresh();
    } catch (err: any) {
      toast({ title: "Ошибка", description: err.message, variant: "destructive" });
    } finally {
      setAddingOrder(false);
    }
  };

  const closeAddForm = () => {
    setShowAddForm(false);
    setCreatedOrder(null);
    setAddFormTab("info");
    setNewOrder({ client_name: "", client_phone: "", client_email: "", description: "", order_type: "new_order" });
  };

  const saveClientProfile = async () => {
    if (!createdOrder) return;
    setSavingProfile(true);
    try {
      // Update order with latest info
      const { error: orderErr } = await supabase.from("orders").update({
        client_name: clientProfile.full_name || createdOrder.client_name,
        client_phone: clientProfile.phone || createdOrder.client_phone,
        client_email: clientProfile.email || null,
      }).eq("id", createdOrder.id);
      if (orderErr) throw orderErr;

      // Upsert profile if user_id exists
      if (createdOrder.user_id) {
        await supabase.from("profiles").upsert({
          user_id: createdOrder.user_id,
          full_name: clientProfile.full_name || null,
          phone: clientProfile.phone || null,
          email: clientProfile.email || null,
          company_name: clientProfile.company_name || null,
          position: clientProfile.position || null,
        }, { onConflict: "user_id" });
      }

      toast({ title: "Данные клиента сохранены" });
      onRefresh();
    } catch (err: any) {
      toast({ title: "Ошибка", description: err.message, variant: "destructive" });
    } finally {
      setSavingProfile(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Tracking Boards */}
      <ManagerTrackingBoards orders={orders} onOrderClick={(order) => toggleExpand(order)} onRefresh={onRefresh} onAddOrder={() => setShowAddForm(true)} />

      <div className="border-t pt-4 space-y-4">
      {/* Search bar + Add button */}
      <div className="flex gap-2">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Поиск по имени, телефону, email, номеру..."
            className="pl-9"
          />
        </div>
        <Button
          onClick={() => showAddForm ? closeAddForm() : setShowAddForm(true)}
          variant={showAddForm ? "secondary" : "default"}
          className="shrink-0"
        >
          {showAddForm ? <X className="mr-1.5 h-4 w-4" /> : <Plus className="mr-1.5 h-4 w-4" />}
          {showAddForm ? "Закрыть" : "Добавить заказ"}
        </Button>
      </div>

      {/* Add order form */}
      {showAddForm && (
        <Card className="border-primary/30 border-dashed">
          <CardContent className="pt-4 pb-4 space-y-3">
            {/* Header with order info if created */}
            {createdOrder ? (
              <div className="flex items-center gap-2 flex-wrap">
                <Badge variant="default" className="text-xs">ID{createdOrder.order_number}</Badge>
                <span className="text-sm font-medium">{createdOrder.client_name}</span>
                <span className="text-xs text-muted-foreground">{createdOrder.client_phone}</span>
                <Button size="sm" variant="ghost" className="ml-auto h-7 text-xs" onClick={closeAddForm}>
                  <CheckCircle2 className="mr-1 h-3.5 w-3.5" /> Готово
                </Button>
              </div>
            ) : (
              <p className="text-sm font-medium">Новый заказ</p>
            )}

            {!createdOrder ? (
              /* Step 1: Create order */
              <>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  <div>
                    <label className="text-xs text-muted-foreground">Имя клиента *</label>
                    <Input value={newOrder.client_name} onChange={(e) => setNewOrder(f => ({ ...f, client_name: e.target.value }))} placeholder="ФИО клиента" />
                  </div>
                  <div>
                    <label className="text-xs text-muted-foreground">Телефон *</label>
                    <Input value={newOrder.client_phone} onChange={(e) => setNewOrder(f => ({ ...f, client_phone: e.target.value }))} placeholder="+7..." />
                  </div>
                  <div>
                    <label className="text-xs text-muted-foreground">Email</label>
                    <Input value={newOrder.client_email} onChange={(e) => setNewOrder(f => ({ ...f, client_email: e.target.value }))} placeholder="email@example.com" />
                  </div>
                  <div>
                    <label className="text-xs text-muted-foreground">Тип заказа</label>
                    <select
                      className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                      value={newOrder.order_type}
                      onChange={(e) => setNewOrder(f => ({ ...f, order_type: e.target.value }))}
                    >
                      {Object.entries(ORDER_TYPE_LABELS).map(([k, v]) => (
                        <option key={k} value={k}>{v}</option>
                      ))}
                    </select>
                  </div>
                  <div className="md:col-span-2">
                    <label className="text-xs text-muted-foreground">Описание</label>
                    <Textarea value={newOrder.description} onChange={(e) => setNewOrder(f => ({ ...f, description: e.target.value }))} placeholder="Описание заказа..." className="min-h-[60px]" />
                  </div>
                  <div className="md:col-span-2">
                    <label className="text-xs text-muted-foreground">Файлы</label>
                    <input
                      ref={fileInputRef}
                      type="file"
                      multiple
                      className="hidden"
                      onChange={(e) => {
                        if (e.target.files) {
                          setNewOrderFiles(prev => [...prev, ...Array.from(e.target.files!)]);
                        }
                      }}
                    />
                    <div className="flex flex-wrap gap-2 mt-1">
                      <Button type="button" variant="outline" size="sm" onClick={() => fileInputRef.current?.click()}>
                        <Paperclip className="mr-1.5 h-3.5 w-3.5" />
                        Прикрепить файл
                      </Button>
                      {newOrderFiles.map((f, i) => (
                        <Badge key={i} variant="secondary" className="gap-1 text-xs">
                          {f.name}
                          <button onClick={() => setNewOrderFiles(prev => prev.filter((_, idx) => idx !== i))} className="ml-1 hover:text-destructive">
                            <X className="h-3 w-3" />
                          </button>
                        </Badge>
                      ))}
                    </div>
                  </div>
                </div>
                <Button onClick={createOrder} disabled={addingOrder} className="w-full sm:w-auto">
                  <Plus className="mr-1.5 h-4 w-4" />
                  {addingOrder ? "Создание..." : "Создать заказ"}
                </Button>
              </>
            ) : (
              /* Step 2: Tabs for blanks, documents, client profile */
              <Tabs value={addFormTab} onValueChange={(v) => setAddFormTab(v as any)}>
                <TabsList className="w-full grid grid-cols-4">
                  <TabsTrigger value="services" className="text-xs gap-1">
                    📋 Бланк услуг
                  </TabsTrigger>
                  <TabsTrigger value="materials" className="text-xs gap-1">
                    🧱 Материалы
                  </TabsTrigger>
                  <TabsTrigger value="docs" className="text-xs gap-1">
                    <FileText className="h-3 w-3" /> PDF
                  </TabsTrigger>
                  <TabsTrigger value="client" className="text-xs gap-1">
                    <UserCircle className="h-3 w-3" /> Клиент
                  </TabsTrigger>
                </TabsList>

                <TabsContent value="services" className="mt-3">
                  <OrderBlanksManager order={createdOrder} />
                </TabsContent>

                <TabsContent value="materials" className="mt-3">
                  <MaterialBlank order={createdOrder} />
                </TabsContent>

                <TabsContent value="docs" className="mt-3">
                  <DocumentGenerator order={createdOrder} />
                </TabsContent>

                <TabsContent value="client" className="mt-3 space-y-3">
                  <p className="text-xs text-muted-foreground">
                    Заполните или отредактируйте данные клиента. Информация будет сохранена в карточке заказа.
                  </p>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    <div>
                      <label className="text-xs text-muted-foreground">ФИО</label>
                      <Input value={clientProfile.full_name} onChange={(e) => setClientProfile(p => ({ ...p, full_name: e.target.value }))} />
                    </div>
                    <div>
                      <label className="text-xs text-muted-foreground">Телефон</label>
                      <Input value={clientProfile.phone} onChange={(e) => setClientProfile(p => ({ ...p, phone: e.target.value }))} />
                    </div>
                    <div>
                      <label className="text-xs text-muted-foreground">Email</label>
                      <Input value={clientProfile.email} onChange={(e) => setClientProfile(p => ({ ...p, email: e.target.value }))} />
                    </div>
                    <div>
                      <label className="text-xs text-muted-foreground">Компания</label>
                      <Input value={clientProfile.company_name} onChange={(e) => setClientProfile(p => ({ ...p, company_name: e.target.value }))} placeholder="Название компании" />
                    </div>
                    <div>
                      <label className="text-xs text-muted-foreground">Должность</label>
                      <Input value={clientProfile.position} onChange={(e) => setClientProfile(p => ({ ...p, position: e.target.value }))} placeholder="Должность клиента" />
                    </div>
                  </div>
                  <Button onClick={saveClientProfile} disabled={savingProfile} className="w-full sm:w-auto">
                    <Save className="mr-1.5 h-4 w-4" />
                    {savingProfile ? "Сохранение..." : "Сохранить в карточку клиента"}
                  </Button>
                </TabsContent>
              </Tabs>
            )}
          </CardContent>
        </Card>
      )}

      {/* Stats */}
      <div className="flex gap-3 text-sm">
        <Badge variant="outline" className="gap-1.5">
          Получено: {managerOrders.filter((o) => o.status === "received").length}
        </Badge>
        <Badge variant="outline" className="gap-1.5">
          В работе: {managerOrders.filter((o) => o.status === "clarifying").length}
        </Badge>
        <Badge variant="secondary" className="gap-1.5">
          Всего: {filtered.length}
        </Badge>
      </div>

      {/* Orders list */}
      {filtered.length === 0 ? (
        <div className="text-center py-12 text-muted-foreground">
          {search ? "Ничего не найдено" : "Нет заказов на этапе менеджера"}
        </div>
      ) : (
        <div className="space-y-3">
          {filtered.map((order) => {
            const isExpanded = expandedId === order.id;
            const isEditing = editingId === order.id;
            const files = orderFiles[order.id] || [];

            return (
              <Card key={order.id} className="border shadow-card">
                {/* Header row */}
                <div
                  className="flex items-center gap-3 px-4 py-3 cursor-pointer hover:bg-muted/30 transition-colors"
                  onClick={() => toggleExpand(order)}
                >
                  <span className="text-lg font-mono text-primary font-bold">ID{order.order_number}</span>
                  <span className="font-medium text-sm flex-1">{order.client_name}</span>
                  {blankTotals[order.id] > 0 && (
                    <Badge variant="outline" className="text-[10px] font-mono text-emerald-600 border-emerald-200">
                      {blankTotals[order.id].toLocaleString("ru-RU")} ₸
                    </Badge>
                  )}
                  <span className="text-xs text-muted-foreground font-mono">{order.client_phone}</span>
                  <Badge variant={order.order_type === "reclamation" ? "destructive" : order.order_type === "small_order" ? "secondary" : "default"} className="text-xs rounded-full">
                    {ORDER_TYPE_LABELS[order.order_type] ?? order.order_type}
                  </Badge>
                  <Badge variant="outline" className="text-xs">
                    {STATUS_LABELS[order.status] ?? order.status}
                  </Badge>
                  <span className="text-xs text-muted-foreground">
                    {new Date(order.created_at).toLocaleDateString("ru-RU")}
                  </span>
                  {isExpanded ? <ChevronUp className="h-4 w-4 text-muted-foreground" /> : <ChevronDown className="h-4 w-4 text-muted-foreground" />}
                </div>

                {/* Expanded content */}
                {isExpanded && (
                  <CardContent className="pt-0 pb-4 px-4 border-t space-y-4">
                    {/* Order details / edit form */}
                    {isEditing ? (
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-3">
                        <div>
                          <label className="text-xs text-muted-foreground">Имя клиента</label>
                          <Input value={editForm.client_name} onChange={(e) => setEditForm((f) => ({ ...f, client_name: e.target.value }))} />
                        </div>
                        <div>
                          <label className="text-xs text-muted-foreground">Телефон</label>
                          <Input value={editForm.client_phone} onChange={(e) => setEditForm((f) => ({ ...f, client_phone: e.target.value }))} />
                        </div>
                        <div>
                          <label className="text-xs text-muted-foreground">Email</label>
                          <Input value={editForm.client_email} onChange={(e) => setEditForm((f) => ({ ...f, client_email: e.target.value }))} />
                        </div>
                        <div>
                          <label className="text-xs text-muted-foreground">Тип</label>
                          <select
                            className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                            value={editForm.order_type}
                            onChange={(e) => setEditForm((f) => ({ ...f, order_type: e.target.value }))}
                          >
                            {Object.entries(ORDER_TYPE_LABELS).map(([k, v]) => (
                              <option key={k} value={k}>{v}</option>
                            ))}
                          </select>
                        </div>
                        <div className="md:col-span-2">
                          <label className="text-xs text-muted-foreground">Описание</label>
                          <Textarea value={editForm.description} onChange={(e) => setEditForm((f) => ({ ...f, description: e.target.value }))} className="min-h-[80px]" />
                        </div>
                        <div className="md:col-span-2 flex gap-2">
                          <Button size="sm" onClick={() => saveEdit(order.id)} disabled={saving}>
                            <Save className="mr-1.5 h-3.5 w-3.5" />
                            {saving ? "Сохранение..." : "Сохранить"}
                          </Button>
                          <Button size="sm" variant="ghost" onClick={() => setEditingId(null)}>Отмена</Button>
                        </div>
                      </div>
                    ) : (
                      <div className="pt-3 space-y-3">
                        <div className="flex items-start justify-between">
                          <div className="grid grid-cols-2 md:grid-cols-4 gap-x-6 gap-y-2 text-sm flex-1">
                            <div>
                              <span className="text-xs text-muted-foreground">Телефон</span>
                              <p className="font-medium font-mono">{order.client_phone}</p>
                            </div>
                            <div>
                              <span className="text-xs text-muted-foreground">Email</span>
                              <p className="font-medium">{order.client_email || "—"}</p>
                            </div>
                            <div>
                              <span className="text-xs text-muted-foreground">Дата</span>
                              <p className="font-medium">{new Date(order.created_at).toLocaleString("ru-RU")}</p>
                            </div>
                            <div>
                              <span className="text-xs text-muted-foreground">Тип</span>
                              <p className="font-medium">{ORDER_TYPE_LABELS[order.order_type] ?? order.order_type}</p>
                            </div>
                          </div>
                          <Button size="sm" variant="ghost" onClick={() => startEdit(order)} className="shrink-0">
                            <Edit2 className="h-3.5 w-3.5 mr-1" />
                            Редактировать
                          </Button>
                        </div>

                        {order.description && (
                          <div>
                            <span className="text-xs text-muted-foreground">Описание:</span>
                            <p className="text-sm whitespace-pre-wrap mt-1">{order.description}</p>
                          </div>
                        )}

                        {/* Checklist */}
                        {Array.isArray(order.checklist_items) && (order.checklist_items as string[]).length > 0 && (
                          <div>
                            <span className="text-xs text-muted-foreground">Чек-лист:</span>
                            <ul className="mt-1 space-y-0.5">
                              {(order.checklist_items as string[]).map((item, i) => (
                                <li key={i} className="text-sm flex items-start gap-1.5">
                                  <span className="text-primary">✓</span> {item}
                                </li>
                              ))}
                            </ul>
                          </div>
                        )}
                      </div>
                    )}

                    {/* Quick status change */}
                    {order.status === "received" && (
                      <div className="pt-2 border-t">
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => handleStatusChangeAndRefresh(order.id, "clarifying")}
                          className="w-full sm:w-auto"
                        >
                          Взять в работу →
                        </Button>
                      </div>
                    )}
                    {order.status === "clarifying" && (
                      <div className="pt-2 border-t">
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => handleStatusChangeAndRefresh(order.id, "processed")}
                          className="w-full sm:w-auto"
                        >
                          ✅ Обработан менеджером
                        </Button>
                      </div>
                    )}

                    {/* Files folder */}
                    {(() => {
                      const clientFiles = files.filter(f => !f.file_name.startsWith("constructor_") && !f.file_name.startsWith("supply_"));
                      if (clientFiles.length === 0) return null;
                      const folderKey = `folder_${order.id}`;
                      const isFolderOpen = expandedId === order.id; // folder always open when card is expanded
                      return (
                        <FilesFolderSection
                          files={clientFiles}
                          orderId={order.id}
                          copiedFiles={copiedFiles}
                          copyingFile={copyingFile}
                          onDownload={handleDownload}
                          onCopyFile={copyFileToTarget}
                          onInfoSent={handleInfoSent}
                        />
                      );
                    })()}
                    {/* Comments to specialists */}
                    <div className="pt-2 border-t space-y-2">
                      <p className="text-xs text-muted-foreground font-medium">Комментарий специалистам:</p>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        <div className="space-y-1">
                          <Textarea
                            value={commentText[`${order.id}_constructor`] || ""}
                            onChange={(e) => setCommentText(prev => ({ ...prev, [`${order.id}_constructor`]: e.target.value }))}
                            placeholder="Комментарий конструктору..."
                            className="min-h-[50px] text-xs"
                          />
                          <Button size="sm" variant="outline" className="w-full" onClick={() => sendComment(order.id, "constructor")}>
                            <Send className="mr-1.5 h-3 w-3" /> 📐 Отправить конструктору
                          </Button>
                        </div>
                        <div className="space-y-1">
                          <Textarea
                            value={commentText[`${order.id}_supply`] || ""}
                            onChange={(e) => setCommentText(prev => ({ ...prev, [`${order.id}_supply`]: e.target.value }))}
                            placeholder="Комментарий в снабжение..."
                            className="min-h-[50px] text-xs"
                          />
                          <Button size="sm" variant="outline" className="w-full" onClick={() => sendComment(order.id, "supply")}>
                            <Send className="mr-1.5 h-3 w-3" /> 📦 Отправить в снабжение
                          </Button>
                        </div>
                      </div>
                    </div>

                    {/* Price list (read-only for manager) */}
                    <div className="pt-2 border-t">
                      <ReadOnlyPriceList />
                    </div>

                    {/* Order Blanks with list/edit */}
                    <div className="pt-2 border-t">
                      <OrderBlanksManager order={order} />
                    </div>

                    {/* Documents */}
                    <div className="pt-2 border-t">
                      <DocumentGenerator order={order} />
                    </div>

                  </CardContent>
                )}
              </Card>
            );
          })}
        </div>
      )}
      </div>

      {/* Clients section — collapsible */}
      <CollapsibleClientsSection />
    </div>
  );
}
