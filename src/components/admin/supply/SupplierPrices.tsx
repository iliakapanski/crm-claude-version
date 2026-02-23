import { useState, useEffect, useRef } from "react";
import { supabase } from "@/integrations/supabase/client";
import { downloadStorageFile } from "@/lib/downloadFile";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Plus, Trash2, Save, Upload, Download, Search, FileText } from "lucide-react";
import { toast } from "@/hooks/use-toast";

interface Supplier { id: string; name: string; }
interface PriceEntry { id: string; supplier_id: string; material_name: string; price: number; unit: string; currency: string; updated_at: string; }
interface PriceFile { id: string; supplier_id: string; file_name: string; file_path: string; file_type: string | null; created_at: string; }

export function SupplierPrices() {
  const [suppliers, setSuppliers] = useState<Supplier[]>([]);
  const [prices, setPrices] = useState<PriceEntry[]>([]);
  const [files, setFiles] = useState<PriceFile[]>([]);
  const [allFiles, setAllFiles] = useState<(PriceFile & { supplier_name?: string })[]>([]);
  const [selectedSupplier, setSelectedSupplier] = useState("");
  const [search, setSearch] = useState("");
  const [newRow, setNewRow] = useState({ material: "", price: "", unit: "шт" });
  const [uploading, setUploading] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    supabase.from("suppliers").select("id, name").order("name").then(({ data }) => {
      const list = (data as Supplier[]) || [];
      setSuppliers(list);
      if (list.length > 0 && !selectedSupplier) setSelectedSupplier(list[0].id);
    });
    fetchAllFiles();
  }, []);

  useEffect(() => {
    if (!selectedSupplier) return;
    fetchPrices();
    fetchFiles();
  }, [selectedSupplier]);

  const fetchPrices = async () => {
    const { data } = await supabase.from("supplier_prices").select("*").eq("supplier_id", selectedSupplier).order("material_name");
    setPrices((data as PriceEntry[]) || []);
  };

  const fetchFiles = async () => {
    const { data } = await supabase.from("supplier_price_files").select("*").eq("supplier_id", selectedSupplier).order("created_at", { ascending: false });
    setFiles((data as PriceFile[]) || []);
  };

  const fetchAllFiles = async () => {
    const { data: filesData } = await supabase.from("supplier_price_files").select("*").order("created_at", { ascending: false });
    const { data: suppData } = await supabase.from("suppliers").select("id, name");
    const nameMap: Record<string, string> = {};
    (suppData || []).forEach((s: any) => { nameMap[s.id] = s.name; });
    setAllFiles((filesData || []).map((f: any) => ({ ...f, supplier_name: nameMap[f.supplier_id] || "—" })));
  };

  const addPrice = async () => {
    if (!newRow.material.trim() || !selectedSupplier) return;
    const { error } = await supabase.from("supplier_prices").insert({
      supplier_id: selectedSupplier, material_name: newRow.material.trim(),
      price: parseFloat(newRow.price) || 0, unit: newRow.unit || "шт",
    });
    if (error) { toast({ title: "Ошибка", variant: "destructive" }); return; }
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

  const uploadFile = async (file: File) => {
    if (!selectedSupplier) return;
    setUploading(true);
    try {
      const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, "_");
      const filePath = `suppliers/${selectedSupplier}/${Date.now()}_${safeName}`;
      const { error } = await supabase.storage.from("supplier-files").upload(filePath, file);
      if (error) throw error;
      await supabase.from("supplier_price_files").insert({
        supplier_id: selectedSupplier, file_name: safeName, file_path: filePath, file_type: file.type || null,
      });
      toast({ title: "Файл загружен" }); fetchFiles(); fetchAllFiles();
    } catch (err: any) {
      toast({ title: "Ошибка загрузки", description: err.message, variant: "destructive" });
    } finally { setUploading(false); }
  };

  const handleDownload = (filePath: string, fileName: string) => {
    downloadStorageFile("supplier-files", filePath, fileName);
  };

  const deleteFile = async (id: string, filePath: string) => {
    await supabase.storage.from("supplier-files").remove([filePath]);
    await supabase.from("supplier_price_files").delete().eq("id", id);
    fetchFiles(); fetchAllFiles();
  };

  const filtered = prices.filter(p => !search.trim() || p.material_name.toLowerCase().includes(search.toLowerCase()));
  const supplierName = suppliers.find(s => s.id === selectedSupplier)?.name || "";

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-3">
        <select value={selectedSupplier} onChange={e => setSelectedSupplier(e.target.value)}
          className="h-10 rounded-md border border-input bg-background px-3 text-sm min-w-[200px]">
          {suppliers.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
        </select>
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input value={search} onChange={e => setSearch(e.target.value)} placeholder="Поиск по материалу..." className="pl-9" />
        </div>
      </div>

      {!selectedSupplier ? (
        <div className="text-center py-8 text-muted-foreground text-sm">Выберите поставщика</div>
      ) : (
        <Tabs defaultValue="table">
          <TabsList>
            <TabsTrigger value="table">📊 Таблица цен</TabsTrigger>
            <TabsTrigger value="files">📁 Файлы ({files.length})</TabsTrigger>
            <TabsTrigger value="all-files">📂 Все файлы поставщиков ({allFiles.length})</TabsTrigger>
          </TabsList>

          <TabsContent value="table" className="space-y-3">
            {filtered.length > 0 && (
              <div className="border rounded-md overflow-hidden">
                <div className="grid bg-muted/50 border-b text-[10px] font-semibold text-muted-foreground"
                  style={{ gridTemplateColumns: "1fr 80px 60px 80px 28px" }}>
                  <div className="px-3 py-2">Материал</div>
                  <div className="px-2 py-2 text-right">Цена</div>
                  <div className="px-2 py-2">Ед.</div>
                  <div className="px-2 py-2">Валюта</div>
                  <div />
                </div>
                <div className="divide-y max-h-[400px] overflow-y-auto">
                  {filtered.map(p => (
                    <div key={p.id} className="grid items-center text-xs" style={{ gridTemplateColumns: "1fr 80px 60px 80px 28px" }}>
                      <div className="px-3 py-2 font-medium">{p.material_name}</div>
                      <div className="px-1 py-1">
                        <Input type="number" value={p.price} onChange={e => updatePrice(p.id, parseFloat(e.target.value) || 0)}
                          className="h-7 text-xs text-right px-2" />
                      </div>
                      <div className="px-2 py-2 text-muted-foreground">{p.unit}</div>
                      <div className="px-2 py-2 text-muted-foreground">{p.currency}</div>
                      <div className="flex justify-center">
                        <button onClick={() => deletePrice(p.id)} className="text-muted-foreground hover:text-destructive p-1">
                          <Trash2 className="h-3 w-3" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div className="grid grid-cols-[1fr_80px_60px] gap-1.5">
              <Input value={newRow.material} onChange={e => setNewRow(p => ({ ...p, material: e.target.value }))} placeholder="Название материала" className="h-8 text-xs" />
              <Input value={newRow.price} onChange={e => setNewRow(p => ({ ...p, price: e.target.value }))} placeholder="Цена" type="number" className="h-8 text-xs" />
              <Input value={newRow.unit} onChange={e => setNewRow(p => ({ ...p, unit: e.target.value }))} placeholder="шт" className="h-8 text-xs" />
            </div>
            <Button variant="outline" size="sm" onClick={addPrice} disabled={!newRow.material.trim()}>
              <Plus className="mr-1.5 h-3 w-3" /> Добавить позицию
            </Button>
          </TabsContent>

          <TabsContent value="files" className="space-y-3">
            <input ref={fileRef} type="file" className="hidden" accept=".pdf,.xlsx,.xls,.csv,.doc,.docx" onChange={e => {
              if (e.target.files) Array.from(e.target.files).forEach(uploadFile);
              e.target.value = "";
            }} />
            <Button variant="outline" size="sm" onClick={() => fileRef.current?.click()} disabled={uploading}>
              <Upload className="mr-2 h-3.5 w-3.5" /> {uploading ? "Загрузка..." : "Загрузить прайс-лист"}
            </Button>
            {files.length > 0 ? (
              <div className="space-y-1.5">
                {files.map(f => (
                  <div key={f.id} className="flex items-center gap-2 border rounded-md px-3 py-2">
                    <FileText className="h-4 w-4 text-muted-foreground shrink-0" />
                    <span className="text-sm flex-1 truncate">{f.file_name}</span>
                    <span className="text-[10px] text-muted-foreground">{new Date(f.created_at).toLocaleDateString("ru-RU")}</span>
                    <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => handleDownload(f.file_path, f.file_name)}><Download className="h-3 w-3" /></Button>
                    <Button variant="ghost" size="icon" className="h-7 w-7 text-destructive" onClick={() => deleteFile(f.id, f.file_path)}><Trash2 className="h-3 w-3" /></Button>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-xs text-muted-foreground">Нет загруженных прайс-листов</p>
            )}
          </TabsContent>

          <TabsContent value="all-files" className="space-y-3">
            {allFiles.length > 0 ? (
              <div className="space-y-1.5">
                {allFiles.map(f => (
                  <div key={f.id} className="flex items-center gap-2 border rounded-md px-3 py-2">
                    <FileText className="h-4 w-4 text-muted-foreground shrink-0" />
                    <div className="flex-1 min-w-0">
                      <span className="text-sm truncate block">{f.file_name}</span>
                      <span className="text-[10px] text-muted-foreground">{f.supplier_name}</span>
                    </div>
                    <Badge variant="default" className="text-[9px] py-0 shrink-0">Актуальный</Badge>
                    <span className="text-[10px] text-muted-foreground shrink-0">{new Date(f.created_at).toLocaleDateString("ru-RU")}</span>
                    <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => handleDownload(f.file_path, f.file_name)}><Download className="h-3 w-3" /></Button>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-xs text-muted-foreground">Нет загруженных файлов от поставщиков</p>
            )}
          </TabsContent>
        </Tabs>
      )}
    </div>
  );
}
