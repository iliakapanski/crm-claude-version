import { useState, useEffect, useRef } from "react";
import { supabase } from "@/integrations/supabase/client";
import { downloadStorageFile } from "@/lib/downloadFile";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Download, Upload, Trash2, Plus, Send, Check, Package, FileText } from "lucide-react";
import { toast } from "@/hooks/use-toast";
import { jsPDF } from "jspdf";
import { loadFonts, applyFonts, loadLogoBase64 } from "@/lib/pdfFonts";
import { DocumentGenerator } from "@/components/admin/DocumentGenerator";
import type { Tables } from "@/integrations/supabase/types";

type Order = Tables<"orders">;

interface SupplyMaterial {
  id: string;
  material_name: string;
  unit: string;
  qty_required: number;
  qty_received: number;
  supplier: string | null;
  status: string;
}

interface Comment {
  id: string;
  content: string;
  created_at: string;
  stage: string;
}

interface SupplyPanelProps {
  order: Order;
}

export function SupplyPanel({ order }: SupplyPanelProps) {
  const [materials, setMaterials] = useState<SupplyMaterial[]>([]);
  const [comments, setComments] = useState<Comment[]>([]);
  const [newComment, setNewComment] = useState("");
  const [sendingComment, setSendingComment] = useState(false);
  const [files, setFiles] = useState<Tables<"order_files">[]>([]);
  const [uploading, setUploading] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  // New material form
  const [newMat, setNewMat] = useState({ name: "", unit: "шт", qty: "", supplier: "" });

  useEffect(() => {
    fetchMaterials();
    fetchComments();
    fetchFiles();
  }, [order.id]);

  // --- MATERIALS ---
  const fetchMaterials = async () => {
    const { data } = await supabase
      .from("supply_materials")
      .select("*")
      .eq("order_id", order.id)
      .order("created_at", { ascending: true });
    setMaterials((data as SupplyMaterial[]) || []);
  };

  const addMaterial = async () => {
    if (!newMat.name.trim()) return;
    const { error } = await supabase.from("supply_materials").insert({
      order_id: order.id,
      material_name: newMat.name.trim(),
      unit: newMat.unit || "шт",
      qty_required: parseFloat(newMat.qty) || 0,
      supplier: newMat.supplier.trim() || null,
    });
    if (error) {
      toast({ title: "Ошибка", variant: "destructive" });
    } else {
      setNewMat({ name: "", unit: "шт", qty: "", supplier: "" });
      fetchMaterials();
    }
  };

  const updateReceived = async (id: string, qty: number) => {
    const mat = materials.find((m) => m.id === id);
    if (!mat) return;
    const newStatus = qty >= mat.qty_required ? "received" : qty > 0 ? "partial" : "pending";
    await supabase
      .from("supply_materials")
      .update({ qty_received: qty, status: newStatus })
      .eq("id", id);
    fetchMaterials();
  };

  const deleteMaterial = async (id: string) => {
    await supabase.from("supply_materials").delete().eq("id", id);
    fetchMaterials();
  };

  // Import specs from constructor
  const importFromSpecs = async () => {
    const specs = (order as any).specifications;
    if (!Array.isArray(specs) || specs.length === 0) {
      toast({ title: "Спецификация пуста", variant: "destructive" });
      return;
    }
    for (const s of specs) {
      if (!s.material) continue;
      await supabase.from("supply_materials").insert({
        order_id: order.id,
        material_name: s.material,
        unit: "шт",
        qty_required: parseFloat(s.qty) || 1,
        supplier: null,
      });
    }
    fetchMaterials();
    toast({ title: "Материалы импортированы из спецификации" });
  };

  // --- FILES ---
  const fetchFiles = async () => {
    const { data } = await supabase
      .from("order_files")
      .select("*")
      .eq("order_id", order.id)
      .like("file_name", "supply_%");
    setFiles(data || []);
  };

  const uploadFile = async (file: File) => {
    setUploading(true);
    try {
      const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, "_");
      const filePath = `${order.id}/supply_${Date.now()}_${safeName}`;
      const { error } = await supabase.storage.from("order-files").upload(filePath, file);
      if (error) throw error;
      await supabase.from("order_files").insert({
        order_id: order.id,
        file_name: `supply_${safeName}`,
        file_path: filePath,
        file_type: file.type || null,
      });
      toast({ title: "Файл загружен" });
      fetchFiles();
    } catch (err: any) {
      toast({ title: "Ошибка", description: err.message, variant: "destructive" });
    } finally {
      setUploading(false);
    }
  };

  const deleteFile = async (fileId: string, filePath: string) => {
    await supabase.storage.from("order-files").remove([filePath]);
    await supabase.from("order_files").delete().eq("id", fileId);
    fetchFiles();
  };

  const handleDownload = (filePath: string, fileName: string) => {
    downloadStorageFile("order-files", filePath, fileName);
  };

  // --- COMMENTS ---
  const fetchComments = async () => {
    const { data } = await supabase
      .from("order_comments")
      .select("*")
      .eq("order_id", order.id)
      .eq("stage", "supply")
      .order("created_at", { ascending: true });
    setComments((data as Comment[]) || []);
  };

  const sendComment = async () => {
    if (!newComment.trim()) return;
    setSendingComment(true);
    const { data: session } = await supabase.auth.getSession();
    const userId = session?.session?.user?.id;
    if (!userId) return;
    const { error } = await supabase.from("order_comments").insert({
      order_id: order.id, user_id: userId, stage: "supply", content: newComment.trim(),
    });
    if (!error) { setNewComment(""); fetchComments(); }
    setSendingComment(false);
  };

  const deleteComment = async (id: string) => {
    await supabase.from("order_comments").delete().eq("id", id);
    fetchComments();
  };

  // --- PDF: Material Issue Document ---
  const generateIssuePdf = async () => {
    try {
      toast({ title: "Подготовка PDF..." });
      await loadFonts();
      const logoData = await loadLogoBase64();
      const today = new Date().toLocaleDateString("ru-RU");
      const doc = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" });
      applyFonts(doc);

      const L = 15;
      const R = 195;

      // Header
      try {
        const logoW = 50; const logoH = 16;
        doc.addImage(logoData, "PNG", R - logoW + 4, 5, logoW, logoH);
      } catch {}

      doc.setFontSize(12);
      doc.setFont("Roboto", "bold");
      doc.text('ТОО "QazJihaz"', L, 14);
      doc.setFontSize(9);
      doc.text("БИН 250640007940 · ул. Станиславского 43, Алматы", L, 20);

      doc.setLineWidth(0.3);
      doc.line(L, 24, R, 24);

      let y = 32;
      doc.setFontSize(14);
      doc.setFont("Roboto", "bold");
      doc.text("Накладная на выдачу материала в производство", L, y);
      y += 8;
      doc.setFontSize(10);
      doc.setFont("Roboto", "normal");
      doc.text(`Дата: ${today}`, L, y);
      doc.text(`Заказчик: ${order.client_name}`, L + 60, y);
      y += 6;
      doc.text(`Телефон: ${order.client_phone}`, L, y);
      y += 10;

      // Table header
      const cols = [
        { x: L, w: 10, label: "№" },
        { x: L + 10, w: 70, label: "Материал" },
        { x: L + 80, w: 20, label: "Ед." },
        { x: L + 100, w: 25, label: "Требуется" },
        { x: L + 125, w: 25, label: "Получено" },
        { x: L + 150, w: 30, label: "Поставщик" },
      ];
      const tableR = L + 180;
      const rowH = 7;

      doc.setFont("Roboto", "bold");
      doc.setFontSize(9);
      doc.setDrawColor(0);
      doc.setLineWidth(0.4);
      doc.line(L, y, tableR, y);
      cols.forEach((col) => {
        doc.text(col.label, col.x + 2, y + 5);
      });
      doc.line(L, y, L, y + rowH);
      cols.forEach((col) => doc.line(col.x + col.w, y, col.x + col.w, y + rowH));
      doc.line(L, y + rowH, tableR, y + rowH);
      y += rowH;

      // Data rows
      doc.setFont("Roboto", "normal");
      const issueMaterials = materials.filter((m) => m.qty_required > 0);
      issueMaterials.forEach((mat, idx) => {
        if (y + rowH > 270) { doc.addPage(); applyFonts(doc); y = 20; }
        const textY = y + 5;
        doc.text(String(idx + 1), cols[0].x + 2, textY);
        doc.text(doc.splitTextToSize(mat.material_name, cols[1].w - 4)[0] || "", cols[1].x + 2, textY);
        doc.text(mat.unit, cols[2].x + 2, textY);
        doc.text(String(mat.qty_required), cols[3].x + 2, textY);
        doc.text(String(mat.qty_received), cols[4].x + 2, textY);
        doc.text(mat.supplier || "—", cols[5].x + 2, textY);
        doc.line(L, y + rowH, tableR, y + rowH);
        doc.line(L, y, L, y + rowH);
        cols.forEach((col) => doc.line(col.x + col.w, y, col.x + col.w, y + rowH));
        y += rowH;
      });

      y += 15;
      doc.setFontSize(9);
      doc.setFont("Roboto", "bold");
      doc.text("Выдал: _________________________", L, y);
      doc.text("Принял: _________________________", L + 100, y);
      y += 10;
      doc.setFont("Roboto", "normal");
      doc.setFontSize(7.5);
      doc.text(`Документ сформирован ${today}`, R, 287, { align: "right" });

      doc.save(`Накладная_${order.client_name.replace(/\s+/g, "_")}_${today.replace(/\./g, "-")}.pdf`);
      toast({ title: "PDF скачан!" });
    } catch (err: any) {
      toast({ title: "Ошибка PDF", description: err.message, variant: "destructive" });
    }
  };

  const statusBadge = (status: string) => {
    const map: Record<string, { label: string; variant: "default" | "secondary" | "destructive" }> = {
      pending: { label: "Ожидает", variant: "secondary" },
      partial: { label: "Частично", variant: "default" },
      received: { label: "Получено", variant: "default" },
    };
    const s = map[status] || map.pending;
    return <Badge variant={s.variant} className="text-[10px] rounded-full">{s.label}</Badge>;
  };

  return (
    <div className="space-y-6 text-sm">
      {/* --- Materials Tracking --- */}
      <section>
        <div className="flex items-center justify-between mb-2">
          <h3 className="font-semibold">📦 Материалы и комплектующие</h3>
          {(order as any).specifications && Array.isArray((order as any).specifications) && (order as any).specifications.length > 0 && (
            <Button variant="ghost" size="sm" className="h-7 text-xs text-primary" onClick={importFromSpecs}>
              📋 Импорт из спецификации
            </Button>
          )}
        </div>

        {materials.length > 0 && (
          <div className="border rounded-md overflow-hidden mb-3">
            <div className="grid bg-muted/50 border-b text-[10px] font-semibold text-muted-foreground"
              style={{ gridTemplateColumns: "1fr 50px 60px 60px 90px 70px 28px" }}>
              <div className="px-2 py-1.5">Материал</div>
              <div className="px-2 py-1.5">Ед.</div>
              <div className="px-2 py-1.5 text-right">Нужно</div>
              <div className="px-2 py-1.5 text-right">Получ.</div>
              <div className="px-2 py-1.5">Поставщик</div>
              <div className="px-2 py-1.5">Статус</div>
              <div />
            </div>
            <div className="divide-y max-h-48 overflow-y-auto">
              {materials.map((mat) => (
                <div key={mat.id} className="grid items-center text-xs"
                  style={{ gridTemplateColumns: "1fr 50px 60px 60px 90px 70px 28px" }}>
                  <div className="px-2 py-1.5 truncate">{mat.material_name}</div>
                  <div className="px-2 py-1.5 text-muted-foreground">{mat.unit}</div>
                  <div className="px-2 py-1.5 text-right tabular-nums">{mat.qty_required}</div>
                  <div className="px-1 py-1">
                    <Input
                      type="number" min={0}
                      value={mat.qty_received}
                      onChange={(e) => updateReceived(mat.id, parseFloat(e.target.value) || 0)}
                      className="h-6 text-xs text-right px-1 w-full"
                    />
                  </div>
                  <div className="px-2 py-1.5 text-muted-foreground truncate">{mat.supplier || "—"}</div>
                  <div className="px-2 py-1.5">{statusBadge(mat.status)}</div>
                  <div className="flex justify-center">
                    <button onClick={() => deleteMaterial(mat.id)} className="text-muted-foreground hover:text-destructive p-1">
                      <Trash2 className="h-3 w-3" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Add material form */}
        <div className="grid grid-cols-[1fr_50px_60px_90px] gap-1 mb-2">
          <Input value={newMat.name} onChange={(e) => setNewMat((p) => ({ ...p, name: e.target.value }))} placeholder="Название материала" className="h-8 text-xs" />
          <Input value={newMat.unit} onChange={(e) => setNewMat((p) => ({ ...p, unit: e.target.value }))} placeholder="шт" className="h-8 text-xs" />
          <Input value={newMat.qty} onChange={(e) => setNewMat((p) => ({ ...p, qty: e.target.value }))} placeholder="Кол-во" type="number" className="h-8 text-xs" />
          <Input value={newMat.supplier} onChange={(e) => setNewMat((p) => ({ ...p, supplier: e.target.value }))} placeholder="Поставщик" className="h-8 text-xs" />
        </div>
        <Button variant="outline" size="sm" onClick={addMaterial} disabled={!newMat.name.trim()}>
          <Plus className="mr-1.5 h-3 w-3" />
          Добавить материал
        </Button>
      </section>

      {/* --- Generate Issue Document --- */}
      <section>
        <h3 className="font-semibold mb-2">📄 Накладная на выдачу в производство</h3>
        <Button size="sm" onClick={generateIssuePdf} disabled={materials.length === 0}>
          <Download className="mr-2 h-3.5 w-3.5" />
          Скачать накладную PDF
        </Button>
      </section>

      {/* --- Document Generator (Blank) --- */}
      <section>
        <h3 className="font-semibold mb-2">📋 Бланк документов</h3>
        <DocumentGenerator order={order} />
      </section>

      {/* --- Files --- */}
      <section>
        <h3 className="font-semibold mb-2">📎 Документы снабжения</h3>
        <input ref={fileRef} type="file" className="hidden" multiple onChange={(e) => {
          if (e.target.files) Array.from(e.target.files).forEach(uploadFile);
          e.target.value = "";
        }} />
        <Button variant="outline" size="sm" onClick={() => fileRef.current?.click()} disabled={uploading} className="mb-2">
          <Upload className="mr-2 h-3.5 w-3.5" />
          {uploading ? "Загрузка..." : "Загрузить документ"}
        </Button>
        {files.length > 0 ? (
          <div className="space-y-1">
            {files.map((f) => (
              <div key={f.id} className="flex items-center gap-2">
                <Button variant="ghost" size="sm" className="flex-1 justify-start text-xs" onClick={() => handleDownload(f.file_path, f.file_name)}>
                  <Download className="mr-1.5 h-3 w-3" />
                  {f.file_name.replace(/^supply_/, "")}
                </Button>
                <Button variant="ghost" size="icon" className="h-7 w-7 text-destructive" onClick={() => deleteFile(f.id, f.file_path)}>
                  <Trash2 className="h-3 w-3" />
                </Button>
              </div>
            ))}
          </div>
        ) : (
          <p className="text-xs text-muted-foreground">Нет загруженных документов</p>
        )}
      </section>

      {/* --- Comments --- */}
      <section>
        <h3 className="font-semibold mb-2">💬 Комментарии</h3>
        {comments.length > 0 ? (
          <div className="space-y-2 mb-3 max-h-48 overflow-y-auto">
            {comments.map((c) => (
              <div key={c.id} className="bg-muted/50 rounded-lg px-3 py-2 flex items-start gap-2">
                <div className="flex-1">
                  <p className="whitespace-pre-wrap text-xs">{c.content}</p>
                  <p className="text-[10px] text-muted-foreground mt-1">{new Date(c.created_at).toLocaleString("ru-RU")}</p>
                </div>
                <Button variant="ghost" size="icon" className="h-6 w-6 text-destructive shrink-0" onClick={() => deleteComment(c.id)}>
                  <Trash2 className="h-3 w-3" />
                </Button>
              </div>
            ))}
          </div>
        ) : (
          <p className="text-xs text-muted-foreground mb-2">Нет комментариев</p>
        )}
        <div className="flex gap-2">
          <Textarea value={newComment} onChange={(e) => setNewComment(e.target.value)} placeholder="Написать комментарий..." className="min-h-[60px] text-xs" />
          <Button size="icon" className="shrink-0 self-end" disabled={sendingComment || !newComment.trim()} onClick={sendComment}>
            <Send className="h-4 w-4" />
          </Button>
        </div>
      </section>
    </div>
  );
}
