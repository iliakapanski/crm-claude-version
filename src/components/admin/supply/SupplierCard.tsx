import { useState, useEffect, useRef, useCallback } from "react";
import { supabase } from "@/integrations/supabase/client";
import { downloadStorageFile } from "@/lib/downloadFile";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Card, CardContent } from "@/components/ui/card";
import {
  ArrowLeft, Save, Upload, Download, Trash2, FileText, Plus, Search,
  Phone, Mail, MapPin, User, Edit2, X, RefreshCw, Package, Loader2
} from "lucide-react";
import { parsePriceFile } from "@/lib/parsePrice";
import { toast } from "sonner";

interface Supplier {
  id: string; name: string; contact_person: string | null; phone: string | null;
  email: string | null; address: string | null; category: string | null; notes: string | null; created_at: string;
}
interface PriceEntry {
  id: string; supplier_id: string; material_name: string; price: number; unit: string; currency: string; updated_at: string;
}
interface PriceFile {
  id: string; supplier_id: string; file_name: string; file_path: string; file_type: string | null; created_at: string;
}
interface DeliveryRow {
  id: string; material_name: string; qty: number; unit: string; status: string;
  expected_date: string | null; actual_date: string | null; notes: string | null;
  order_id: string | null; order_number?: number;
}
interface WarehouseLink {
  id: string; name: string; qty_on_hand: number; unit: string; category: string;
  zone: string | null; shelf: string | null; cell: string | null;
}

const CATEGORIES = [
  { value: "general", label: "Общий" }, { value: "wood", label: "Дерево / ДСП" },
  { value: "metal", label: "Металл" }, { value: "fabric", label: "Ткань / Обивка" },
  { value: "hardware", label: "Фурнитура" }, { value: "glass", label: "Стекло / Зеркала" },
  { value: "paint", label: "ЛКМ / Покрытия" }, { value: "other", label: "Другое" },
];

interface SupplierCardProps {
  supplierId: string;
  onBack: () => void;
  onDeleted?: () => void;
}

export function SupplierCard({ supplierId, onBack, onDeleted }: SupplierCardProps) {
  const [supplier, setSupplier] = useState<Supplier | null>(null);
  const [editing, setEditing] = useState(false);
  const [form, setForm] = useState({ name: "", contact_person: "", phone: "", email: "", address: "", category: "general", notes: "" });

  // Prices
  const [prices, setPrices] = useState<PriceEntry[]>([]);
  const [priceSearch, setPriceSearch] = useState("");
  const [newRow, setNewRow] = useState({ material: "", price: "", unit: "шт" });

  // Files
  const [files, setFiles] = useState<PriceFile[]>([]);
  const [uploading, setUploading] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  // Deliveries
  const [deliveries, setDeliveries] = useState<DeliveryRow[]>([]);

  // Warehouse
  const [warehouseItems, setWarehouseItems] = useState<WarehouseLink[]>([]);

  const fetchSupplier = useCallback(async () => {
    const { data } = await supabase.from("suppliers").select("*").eq("id", supplierId).single();
    if (data) {
      setSupplier(data as Supplier);
      setForm({
        name: data.name, contact_person: data.contact_person || "", phone: data.phone || "",
        email: data.email || "", address: data.address || "", category: data.category || "general", notes: data.notes || "",
      });
    }
  }, [supplierId]);

  const fetchPrices = useCallback(async () => {
    const { data } = await supabase.from("supplier_prices").select("*").eq("supplier_id", supplierId).order("material_name");
    setPrices((data as PriceEntry[]) || []);
  }, [supplierId]);

  const fetchFiles = useCallback(async () => {
    const { data } = await supabase.from("supplier_price_files").select("*").eq("supplier_id", supplierId).order("created_at", { ascending: false });
    setFiles((data as PriceFile[]) || []);
  }, [supplierId]);

  const fetchDeliveries = useCallback(async () => {
    const { data } = await supabase
      .from("supply_deliveries")
      .select("*")
      .eq("supplier_id", supplierId)
      .order("created_at", { ascending: false })
      .limit(50);
    if (data) {
      // fetch order numbers
      const orderIds = [...new Set(data.filter(d => d.order_id).map(d => d.order_id!))];
      let orderMap: Record<string, number> = {};
      if (orderIds.length > 0) {
        const { data: orders } = await supabase.from("orders").select("id, order_number").in("id", orderIds);
        if (orders) orders.forEach(o => { orderMap[o.id] = o.order_number; });
      }
      setDeliveries(data.map(d => ({ ...d, order_number: d.order_id ? orderMap[d.order_id] : undefined })) as DeliveryRow[]);
    }
  }, [supplierId]);

  const fetchWarehouse = useCallback(async () => {
    const { data } = await supabase.from("warehouse_items").select("id, name, qty_on_hand, unit, category, zone, shelf, cell").eq("supplier_id", supplierId);
    setWarehouseItems((data as WarehouseLink[]) || []);
  }, [supplierId]);

  useEffect(() => {
    fetchSupplier();
    fetchPrices();
    fetchFiles();
    fetchDeliveries();
    fetchWarehouse();
  }, [supplierId]);

  // --- Info actions ---
  const saveInfo = async () => {
    if (!form.name.trim()) return;
    const { error } = await supabase.from("suppliers").update({
      name: form.name.trim(), contact_person: form.contact_person.trim() || null,
      phone: form.phone.trim() || null, email: form.email.trim() || null,
      address: form.address.trim() || null, category: form.category, notes: form.notes.trim() || null,
    }).eq("id", supplierId);
    if (error) { toast.error("Ошибка сохранения"); return; }
    toast.success("Данные обновлены");
    setEditing(false);
    fetchSupplier();
  };

  const deleteSupplier = async () => {
    if (!confirm("Удалить поставщика и все его данные?")) return;
    await supabase.from("supplier_prices").delete().eq("supplier_id", supplierId);
    await supabase.from("supplier_price_files").delete().eq("supplier_id", supplierId);
    await supabase.from("suppliers").delete().eq("id", supplierId);
    toast.success("Поставщик удалён");
    onDeleted?.();
    onBack();
  };

  // --- Price actions ---
  const addPrice = async () => {
    if (!newRow.material.trim()) return;
    const { error } = await supabase.from("supplier_prices").insert({
      supplier_id: supplierId, material_name: newRow.material.trim(),
      price: parseFloat(newRow.price) || 0, unit: newRow.unit || "шт",
    });
    if (error) { toast.error("Ошибка"); return; }
    setNewRow({ material: "", price: "", unit: "шт" });
    fetchPrices();
  };

  const updatePrice = async (id: string, price: number) => {
    await supabase.from("supplier_prices").update({ price }).eq("id", id);
    fetchPrices();
  };

  const deletePrice = async (id: string) => {
    await supabase.from("supplier_prices").delete().eq("id", id);
    fetchPrices();
  };

  // --- File actions ---
  const uploadFile = async (file: File) => {
    setUploading(true);
    try {
      const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, "_");
      const filePath = `suppliers/${supplierId}/${Date.now()}_${safeName}`;
      const { error } = await supabase.storage.from("supplier-files").upload(filePath, file);
      if (error) throw error;
      await supabase.from("supplier_price_files").insert({
        supplier_id: supplierId, file_name: file.name, file_path: filePath, file_type: file.type || null,
      });
      toast.success("Прайс загружен");
      fetchFiles();

      // Auto-parse Excel/CSV into supplier_prices
      const ext = file.name.toLowerCase();
      if (ext.endsWith(".xlsx") || ext.endsWith(".xls") || ext.endsWith(".csv")) {
        try {
          const parsed = await parsePriceFile(file);
          if (parsed.length > 0) {
            // Merge: update existing by material_name, add new ones
            const { data: existing } = await supabase.from("supplier_prices").select("id, material_name").eq("supplier_id", supplierId);
            const existingMap = new Map((existing || []).map(e => [e.material_name.toLowerCase(), e.id]));
            
            const toInsert: any[] = [];
            const updates: PromiseLike<any>[] = [];
            
            for (const p of parsed) {
              const key = p.material_name.toLowerCase();
              const existId = existingMap.get(key);
              if (existId) {
                // Update price for existing material
                updates.push(supabase.from("supplier_prices").update({ price: p.price, unit: p.unit }).eq("id", existId).then());
              } else {
                toInsert.push({ supplier_id: supplierId, material_name: p.material_name, price: p.price, unit: p.unit });
              }
            }
            
            await Promise.all(updates);
            if (toInsert.length > 0) {
              const { error: insertErr } = await supabase.from("supplier_prices").insert(toInsert);
              if (insertErr) throw insertErr;
            }
            toast.success(`Прайс распознан: ${parsed.length} позиций (${toInsert.length} новых, ${updates.length} обновлено)`);
            fetchPrices();
          } else {
            toast.info("Файл загружен, но позиции не распознаны. Проверьте формат.");
          }
        } catch (parseErr: any) {
          toast.error("Ошибка парсинга прайса: " + parseErr.message);
        }
      }
    } catch (err: any) {
      toast.error("Ошибка загрузки: " + err.message);
    } finally { setUploading(false); }
  };

  const replaceFile = async (oldFile: PriceFile, newFile: File) => {
    // Delete old
    await supabase.storage.from("supplier-files").remove([oldFile.file_path]);
    await supabase.from("supplier_price_files").delete().eq("id", oldFile.id);
    // Upload new
    await uploadFile(newFile);
  };

  const handleDownload = (filePath: string, fileName: string) => {
    downloadStorageFile("supplier-files", filePath, fileName);
  };

  const deleteFile = async (id: string, filePath: string) => {
    if (!confirm("Удалить файл прайса?")) return;
    await supabase.storage.from("supplier-files").remove([filePath]);
    await supabase.from("supplier_price_files").delete().eq("id", id);
    fetchFiles();
  };

  const reparseAllFiles = async () => {
    if (!files.length) { toast.info("Нет файлов для парсинга"); return; }
    setUploading(true);
    try {

      const { data: existing } = await supabase.from("supplier_prices").select("id, material_name").eq("supplier_id", supplierId);
      const existingMap = new Map((existing || []).map(e => [e.material_name.toLowerCase(), e.id]));

      let totalNew = 0, totalUpdated = 0;

      for (const f of files) {
        const ext = f.file_name.toLowerCase();
        if (!ext.endsWith(".xlsx") && !ext.endsWith(".xls") && !ext.endsWith(".csv")) continue;

        const { data: signData, error: signError } = await supabase.storage.from("supplier-files").createSignedUrl(f.file_path, 60);
        if (signError || !signData?.signedUrl) { console.error("Sign error:", signError); continue; }

        const fileRes = await fetch(signData.signedUrl);
        const blob = await fileRes.blob();
        const fileObj = new File([blob], f.file_name, { type: blob.type });

        const parsed = await parsePriceFile(fileObj);
        const toInsert: any[] = [];
        const updates: PromiseLike<any>[] = [];

        for (const p of parsed) {
          const key = p.material_name.toLowerCase();
          if (existingMap.has(key)) {
            updates.push(supabase.from("supplier_prices").update({ price: p.price, unit: p.unit }).eq("id", existingMap.get(key)!).then());
          } else {
            toInsert.push({ supplier_id: supplierId, material_name: p.material_name, price: p.price, unit: p.unit });
            existingMap.set(key, "new");
          }
        }

        await Promise.all(updates);
        if (toInsert.length > 0) {
          await supabase.from("supplier_prices").insert(toInsert);
        }
        totalNew += toInsert.length;
        totalUpdated += updates.length;
      }

      toast.success(`Перепарсинг: ${totalNew} новых, ${totalUpdated} обновлено`);
      fetchPrices();
    } catch (err: any) {
      toast.error("Ошибка перепарсинга: " + err.message);
    } finally { setUploading(false); }
  };

  const filteredPrices = prices.filter(p => !priceSearch.trim() || p.material_name.toLowerCase().includes(priceSearch.toLowerCase()));
  const catLabel = CATEGORIES.find(c => c.value === supplier?.category)?.label || supplier?.category || "Общий";

  const statusLabels: Record<string, string> = {
    pending: "Ожидается", in_transit: "В пути", delivered: "Доставлено", cancelled: "Отменено",
  };

  if (!supplier) return <div className="text-center py-8 text-muted-foreground">Загрузка...</div>;

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex items-center gap-3">
        <Button variant="ghost" size="sm" onClick={onBack} className="gap-1">
          <ArrowLeft className="h-4 w-4" /> Назад
        </Button>
        <div className="flex-1">
          <h3 className="text-lg font-bold">{supplier.name}</h3>
          <Badge variant="secondary" className="text-xs">{catLabel}</Badge>
        </div>
        <Button variant="destructive" size="sm" onClick={deleteSupplier} className="gap-1">
          <Trash2 className="h-3.5 w-3.5" /> Удалить
        </Button>
      </div>

      <Tabs defaultValue="info">
        <TabsList className="flex-wrap h-auto gap-1">
          <TabsTrigger value="info">📋 Информация</TabsTrigger>
          <TabsTrigger value="prices">💰 Прайс ({prices.length})</TabsTrigger>
          <TabsTrigger value="files">📁 Файлы ({files.length})</TabsTrigger>
          <TabsTrigger value="deliveries">🚚 Поставки ({deliveries.length})</TabsTrigger>
          <TabsTrigger value="warehouse">🏭 Склад ({warehouseItems.length})</TabsTrigger>
        </TabsList>

        {/* --- INFO TAB --- */}
        <TabsContent value="info" className="space-y-4">
          {editing ? (
            <Card>
              <CardContent className="pt-4 space-y-3">
                <div className="grid grid-cols-2 gap-3">
                  <Input value={form.name} onChange={e => setForm(p => ({ ...p, name: e.target.value }))} placeholder="Название *" />
                  <Input value={form.contact_person} onChange={e => setForm(p => ({ ...p, contact_person: e.target.value }))} placeholder="Контактное лицо" />
                  <Input value={form.phone} onChange={e => setForm(p => ({ ...p, phone: e.target.value }))} placeholder="Телефон" />
                  <Input value={form.email} onChange={e => setForm(p => ({ ...p, email: e.target.value }))} placeholder="Email" />
                  <Input value={form.address} onChange={e => setForm(p => ({ ...p, address: e.target.value }))} placeholder="Адрес" className="col-span-2" />
                  <select value={form.category} onChange={e => setForm(p => ({ ...p, category: e.target.value }))}
                    className="h-10 rounded-md border border-input bg-background px-3 text-sm">
                    {CATEGORIES.map(c => <option key={c.value} value={c.value}>{c.label}</option>)}
                  </select>
                </div>
                <Textarea value={form.notes} onChange={e => setForm(p => ({ ...p, notes: e.target.value }))} placeholder="Заметки..." className="min-h-[60px]" />
                <div className="flex gap-2">
                  <Button size="sm" onClick={saveInfo}><Save className="mr-1.5 h-3.5 w-3.5" /> Сохранить</Button>
                  <Button size="sm" variant="ghost" onClick={() => { setEditing(false); fetchSupplier(); }}><X className="mr-1.5 h-3.5 w-3.5" /> Отмена</Button>
                </div>
              </CardContent>
            </Card>
          ) : (
            <Card>
              <CardContent className="pt-4 space-y-3">
                <div className="flex justify-between items-start">
                  <div className="space-y-2 text-sm">
                    {supplier.contact_person && <div className="flex items-center gap-2"><User className="h-4 w-4 text-muted-foreground" /> {supplier.contact_person}</div>}
                    {supplier.phone && <div className="flex items-center gap-2"><Phone className="h-4 w-4 text-muted-foreground" /> {supplier.phone}</div>}
                    {supplier.email && <div className="flex items-center gap-2"><Mail className="h-4 w-4 text-muted-foreground" /> {supplier.email}</div>}
                    {supplier.address && <div className="flex items-center gap-2"><MapPin className="h-4 w-4 text-muted-foreground" /> {supplier.address}</div>}
                    {!supplier.contact_person && !supplier.phone && !supplier.email && !supplier.address && (
                      <span className="text-muted-foreground">Контактные данные не указаны</span>
                    )}
                  </div>
                  <Button variant="outline" size="sm" onClick={() => setEditing(true)} className="gap-1">
                    <Edit2 className="h-3.5 w-3.5" /> Редактировать
                  </Button>
                </div>
                {supplier.notes && <p className="text-sm text-muted-foreground italic border-t pt-3">{supplier.notes}</p>}
                <div className="border-t pt-3 text-xs text-muted-foreground">
                  Добавлен: {new Date(supplier.created_at).toLocaleDateString("ru-RU")}
                </div>
              </CardContent>
            </Card>
          )}
        </TabsContent>

        {/* --- PRICES TAB (Excel-style) --- */}
        <TabsContent value="prices" className="space-y-3">
          <div className="flex items-center gap-2">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input value={priceSearch} onChange={e => setPriceSearch(e.target.value)} placeholder="Поиск по материалу..." className="pl-9 h-9" />
            </div>
            <Button variant="outline" size="sm" onClick={reparseAllFiles} disabled={uploading} className="gap-1.5 shrink-0">
              <RefreshCw className="h-3.5 w-3.5" /> Перепарсить файлы
            </Button>
            <Badge variant="secondary" className="text-xs shrink-0">{filteredPrices.length} из {prices.length}</Badge>
          </div>

          {filteredPrices.length > 0 ? (
            <div className="border border-border rounded-md overflow-hidden shadow-sm">
              {/* Excel-style header */}
              <div className="grid text-[10px] font-bold uppercase tracking-wider"
                style={{
                  gridTemplateColumns: "36px 1fr 100px 60px 90px 28px",
                  background: "hsl(var(--primary) / 0.12)",
                  borderBottom: "2px solid hsl(var(--primary) / 0.3)",
                  color: "hsl(var(--primary))",
                }}>
                <div className="px-1 py-2 text-center border-r border-border/50">№</div>
                <div className="px-3 py-2 border-r border-border/50">Наименование</div>
                <div className="px-2 py-2 text-right border-r border-border/50">Цена (KZT)</div>
                <div className="px-2 py-2 text-center border-r border-border/50">Ед.</div>
                <div className="px-2 py-2 text-center">Обновлено</div>
                <div />
              </div>
              {/* Rows */}
              <div className="max-h-[500px] overflow-y-auto">
                {filteredPrices.map((p, idx) => (
                  <div key={p.id}
                    className="grid items-center text-xs border-b border-border/40 hover:bg-accent/40 transition-colors"
                    style={{
                      gridTemplateColumns: "36px 1fr 100px 60px 90px 28px",
                      background: idx % 2 === 0 ? "hsl(var(--muted) / 0.25)" : "transparent",
                    }}>
                    <div className="px-1 py-1.5 text-center text-muted-foreground font-mono text-[10px] border-r border-border/30">{idx + 1}</div>
                    <div className="px-3 py-1.5 font-medium truncate border-r border-border/30">{p.material_name}</div>
                    <div className="px-1 py-0.5 border-r border-border/30">
                      <Input type="number" value={p.price} onChange={e => updatePrice(p.id, parseFloat(e.target.value) || 0)}
                        className="h-7 text-xs text-right px-2 font-mono border-0 bg-transparent shadow-none focus-visible:ring-1" />
                    </div>
                    <div className="px-2 py-1.5 text-center text-muted-foreground border-r border-border/30">{p.unit}</div>
                    <div className="px-2 py-1.5 text-center text-muted-foreground text-[10px]">
                      {new Date(p.updated_at).toLocaleDateString("ru-RU")}
                    </div>
                    <div className="flex justify-center">
                      <button onClick={() => deletePrice(p.id)} className="text-muted-foreground hover:text-destructive p-1 opacity-40 hover:opacity-100 transition-opacity">
                        <Trash2 className="h-3 w-3" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
              {/* Footer / total */}
              <div className="grid text-[10px] font-semibold border-t-2 border-border"
                style={{ gridTemplateColumns: "36px 1fr 100px 60px 90px 28px", background: "hsl(var(--muted) / 0.5)" }}>
                <div className="px-1 py-2 text-center text-muted-foreground">Σ</div>
                <div className="px-3 py-2 text-muted-foreground">{filteredPrices.length} позиций</div>
                <div className="px-2 py-2 text-right font-mono font-bold">
                  {filteredPrices.reduce((s, p) => s + p.price, 0).toLocaleString("ru-RU")}
                </div>
                <div /><div /><div />
              </div>
            </div>
          ) : (
            <div className="text-center py-8 text-muted-foreground text-sm border border-dashed rounded-md">
              {priceSearch ? "Ничего не найдено" : "Прайс пуст. Загрузите Excel/CSV файл во вкладке «Файлы» или добавьте позиции вручную."}
            </div>
          )}

          {/* Add row */}
          <div className="flex gap-1.5 items-end">
            <div className="flex-1">
              <label className="text-[10px] text-muted-foreground mb-0.5 block">Материал</label>
              <Input value={newRow.material} onChange={e => setNewRow(p => ({ ...p, material: e.target.value }))} placeholder="Название" className="h-8 text-xs" />
            </div>
            <div className="w-20">
              <label className="text-[10px] text-muted-foreground mb-0.5 block">Цена</label>
              <Input value={newRow.price} onChange={e => setNewRow(p => ({ ...p, price: e.target.value }))} placeholder="0" type="number" className="h-8 text-xs font-mono" />
            </div>
            <div className="w-16">
              <label className="text-[10px] text-muted-foreground mb-0.5 block">Ед.</label>
              <Input value={newRow.unit} onChange={e => setNewRow(p => ({ ...p, unit: e.target.value }))} placeholder="шт" className="h-8 text-xs" />
            </div>
            <Button variant="outline" size="sm" onClick={addPrice} disabled={!newRow.material.trim()} className="h-8">
              <Plus className="mr-1 h-3 w-3" /> Добавить
            </Button>
          </div>
        </TabsContent>

        {/* --- FILES TAB --- */}
        <TabsContent value="files" className="space-y-3">
          <input ref={fileRef} type="file" className="hidden" accept=".pdf,.xlsx,.xls,.csv,.doc,.docx,.jpg,.jpeg,.png"
            onChange={e => {
              if (e.target.files) Array.from(e.target.files).forEach(uploadFile);
              e.target.value = "";
            }} />

          <div className="flex gap-2">
            <Button variant="outline" size="sm" onClick={() => fileRef.current?.click()} disabled={uploading} className="gap-1.5">
              <Upload className="h-3.5 w-3.5" /> {uploading ? "Загрузка..." : "Загрузить прайс поставщика"}
            </Button>
          </div>

          {files.length > 0 ? (
            <div className="space-y-2">
              {files.map((f, idx) => (
                <Card key={f.id} className={idx === 0 ? "border-primary/40" : ""}>
                  <CardContent className="py-3 px-4 flex items-center gap-3">
                    <FileText className="h-5 w-5 text-muted-foreground shrink-0" />
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium truncate">{f.file_name}</p>
                      <p className="text-[10px] text-muted-foreground">
                        {new Date(f.created_at).toLocaleDateString("ru-RU")}
                        <Badge variant="default" className="ml-2 text-[9px] py-0">Актуальный</Badge>
                      </p>
                    </div>
                    <div className="flex gap-1 shrink-0">
                      <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => handleDownload(f.file_path, f.file_name)}>
                        <Download className="h-3.5 w-3.5" />
                      </Button>
                      <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => {
                        const inp = document.createElement("input");
                        inp.type = "file";
                        inp.accept = ".pdf,.xlsx,.xls,.csv,.doc,.docx,.jpg,.jpeg,.png";
                        inp.onchange = (ev) => {
                          const target = ev.target as HTMLInputElement;
                          if (target.files?.[0]) replaceFile(f, target.files[0]);
                        };
                        inp.click();
                      }}>
                        <RefreshCw className="h-3.5 w-3.5" />
                      </Button>
                      <Button variant="ghost" size="icon" className="h-8 w-8 text-destructive" onClick={() => deleteFile(f.id, f.file_path)}>
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          ) : (
            <div className="text-center py-8 text-muted-foreground text-sm">
              Нет загруженных прайс-листов
            </div>
          )}
        </TabsContent>

        {/* --- DELIVERIES TAB --- */}
        <TabsContent value="deliveries" className="space-y-3">
          {deliveries.length > 0 ? (
            <div className="border rounded-md overflow-hidden">
              <div className="grid bg-muted/50 border-b text-[10px] font-semibold text-muted-foreground"
                style={{ gridTemplateColumns: "1fr 60px 50px 80px 80px 70px" }}>
                <div className="px-3 py-2">Материал</div>
                <div className="px-2 py-2 text-center">Кол-во</div>
                <div className="px-2 py-2">Ед.</div>
                <div className="px-2 py-2">Ожидание</div>
                <div className="px-2 py-2">Факт</div>
                <div className="px-2 py-2">Статус</div>
              </div>
              <div className="divide-y max-h-[400px] overflow-y-auto">
                {deliveries.map(d => (
                  <div key={d.id} className="grid items-center text-xs" style={{ gridTemplateColumns: "1fr 60px 50px 80px 80px 70px" }}>
                    <div className="px-3 py-2">
                      <span className="font-medium">{d.material_name}</span>
                      {d.order_number && <span className="text-muted-foreground ml-1 text-[10px]">ID{d.order_number}</span>}
                    </div>
                    <div className="px-2 py-2 text-center">{d.qty}</div>
                    <div className="px-2 py-2 text-muted-foreground">{d.unit}</div>
                    <div className="px-2 py-2 text-muted-foreground">
                      {d.expected_date ? new Date(d.expected_date).toLocaleDateString("ru-RU") : "—"}
                    </div>
                    <div className="px-2 py-2 text-muted-foreground">
                      {d.actual_date ? new Date(d.actual_date).toLocaleDateString("ru-RU") : "—"}
                    </div>
                    <div className="px-2 py-2">
                      <Badge variant={d.status === "delivered" ? "default" : d.status === "cancelled" ? "destructive" : "secondary"}
                        className="text-[9px]">
                        {statusLabels[d.status] || d.status}
                      </Badge>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ) : (
            <div className="text-center py-8 text-muted-foreground text-sm">Нет записей о поставках</div>
          )}
        </TabsContent>

        {/* --- WAREHOUSE TAB --- */}
        <TabsContent value="warehouse" className="space-y-3">
          {warehouseItems.length > 0 ? (
            <div className="border rounded-md overflow-hidden">
              <div className="grid bg-muted/50 border-b text-[10px] font-semibold text-muted-foreground"
                style={{ gridTemplateColumns: "1fr 60px 50px 100px 80px" }}>
                <div className="px-3 py-2">Наименование</div>
                <div className="px-2 py-2 text-center">Остаток</div>
                <div className="px-2 py-2">Ед.</div>
                <div className="px-2 py-2">Адрес</div>
                <div className="px-2 py-2">Категория</div>
              </div>
              <div className="divide-y max-h-[400px] overflow-y-auto">
                {warehouseItems.map(w => (
                  <div key={w.id} className="grid items-center text-xs" style={{ gridTemplateColumns: "1fr 60px 50px 100px 80px" }}>
                    <div className="px-3 py-2 font-medium">{w.name}</div>
                    <div className="px-2 py-2 text-center tabular-nums">{w.qty_on_hand}</div>
                    <div className="px-2 py-2 text-muted-foreground">{w.unit}</div>
                    <div className="px-2 py-2 text-muted-foreground text-[10px]">
                      {[w.zone, w.shelf, w.cell].filter(Boolean).join(" / ") || "—"}
                    </div>
                    <div className="px-2 py-2">
                      <Badge variant="secondary" className="text-[9px]">{w.category}</Badge>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ) : (
            <div className="text-center py-8 text-muted-foreground text-sm">
              <Package className="h-8 w-8 mx-auto mb-2 text-muted-foreground/50" />
              Нет позиций на складе от этого поставщика
            </div>
          )}
        </TabsContent>
      </Tabs>
    </div>
  );
}
