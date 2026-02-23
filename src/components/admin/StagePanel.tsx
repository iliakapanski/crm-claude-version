import { useState, useEffect, useRef, useCallback } from "react";
import { supabase } from "@/integrations/supabase/client";
import { downloadStorageFile } from "@/lib/downloadFile";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import { Download, Upload, Trash2, Send, Plus, X } from "lucide-react";
import { toast } from "@/hooks/use-toast";
import type { Tables } from "@/integrations/supabase/types";

type Order = Tables<"orders">;

interface SpecLine {
  material: string;
  size: string;
  qty: string;
  note: string;
}

interface Comment {
  id: string;
  content: string;
  created_at: string;
  stage: string;
}

interface StagePanelProps {
  order: Order;
  stageKey: string;        // e.g. "constructor", "production", "warehouse"
  filePrefix: string;      // prefix for uploaded files
  title: string;           // display title
  showSpecs?: boolean;     // show specification table (only for constructor)
  onOrderUpdated?: () => void;
}

export function StagePanel({ order, stageKey, filePrefix, title, showSpecs = false, onOrderUpdated }: StagePanelProps) {
  // --- Files ---
  const [files, setFiles] = useState<Tables<"order_files">[]>([]);
  const [uploading, setUploading] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  // --- Specifications (only if showSpecs) ---
  const [specs, setSpecs] = useState<SpecLine[]>([]);
  const [colWidths, setColWidths] = useState([250, 140, 60, 250]);
  const dragging = useRef<{ col: number; startX: number; startW: number } | null>(null);
  // --- Comments ---
  const [comments, setComments] = useState<Comment[]>([]);
  const [newComment, setNewComment] = useState("");
  const [sendingComment, setSendingComment] = useState(false);

  useEffect(() => {
    fetchFiles();
    fetchComments();
    if (showSpecs) loadSpecs();
  }, [order.id]);

  // ---- FILES ----
  const fetchFiles = async () => {
    const { data } = await supabase
      .from("order_files")
      .select("*")
      .eq("order_id", order.id)
      .like("file_name", `${filePrefix}_%`);
    setFiles(data || []);
  };

  const uploadFile = async (file: File) => {
    setUploading(true);
    try {
      const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, "_");
      const filePath = `${order.id}/${filePrefix}_${Date.now()}_${safeName}`;
      const { error: uploadError } = await supabase.storage
        .from("order-files")
        .upload(filePath, file);
      if (uploadError) throw uploadError;

      await supabase.from("order_files").insert({
        order_id: order.id,
        file_name: `${filePrefix}_${safeName}`,
        file_path: filePath,
        file_type: file.type || null,
      });
      toast({ title: "Файл загружен" });
      fetchFiles();
    } catch (err: any) {
      toast({ title: "Ошибка загрузки", description: err.message, variant: "destructive" });
    } finally {
      setUploading(false);
    }
  };

  const deleteFile = async (fileId: string, filePath: string) => {
    await supabase.storage.from("order-files").remove([filePath]);
    await supabase.from("order_files").delete().eq("id", fileId);
    fetchFiles();
  };

  const downloadFile = (filePath: string, fileName: string) => {
    downloadStorageFile("order-files", filePath, fileName);
  };

  // ---- SPECIFICATIONS ----
  const loadSpecs = () => {
    const raw = (order as any).specifications;
    if (Array.isArray(raw) && raw.length > 0) {
      setSpecs(raw as SpecLine[]);
    } else {
      setSpecs([{ material: "", size: "", qty: "", note: "" }]);
    }
  };

  const updateSpec = (index: number, field: keyof SpecLine, value: string) => {
    setSpecs((prev) => prev.map((s, i) => (i === index ? { ...s, [field]: value } : s)));
  };

  const addSpecLine = () => {
    setSpecs((prev) => [...prev, { material: "", size: "", qty: "", note: "" }]);
  };

  const removeSpecLine = (index: number) => {
    setSpecs((prev) => prev.filter((_, i) => i !== index));
  };

  const saveSpecs = async () => {
    const filtered = specs.filter((s) => s.material || s.size || s.qty || s.note);
    const { error } = await supabase
      .from("orders")
      .update({ specifications: filtered as any })
      .eq("id", order.id);
    if (error) {
      toast({ title: "Ошибка сохранения", variant: "destructive" });
    } else {
      toast({ title: "Спецификация сохранена" });
      onOrderUpdated?.();
    }
  };

  // ---- COMMENTS ----
  const fetchComments = async () => {
    const { data } = await supabase
      .from("order_comments")
      .select("*")
      .eq("order_id", order.id)
      .eq("stage", stageKey)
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
      order_id: order.id,
      user_id: userId,
      stage: stageKey,
      content: newComment.trim(),
    });
    if (error) {
      toast({ title: "Ошибка", variant: "destructive" });
    } else {
      setNewComment("");
      fetchComments();
    }
    setSendingComment(false);
  };

  const deleteComment = async (id: string) => {
    await supabase.from("order_comments").delete().eq("id", id);
    fetchComments();
  };

  const fileLabels: Record<string, { icon: string; uploadLabel: string }> = {
    constructor: { icon: "📐", uploadLabel: "Загрузить чертёж" },
    production: { icon: "🏭", uploadLabel: "Загрузить фото/документ" },
    warehouse: { icon: "📦", uploadLabel: "Загрузить накладную" },
  };
  const fl = fileLabels[stageKey] ?? { icon: "📎", uploadLabel: "Загрузить файл" };

  return (
    <div className="space-y-6 text-sm">
      {/* --- Files --- */}
      <section>
        <h3 className="font-semibold mb-2">{fl.icon} Файлы — {title}</h3>
        <input
          ref={fileRef}
          type="file"
          className="hidden"
          multiple
          onChange={(e) => {
            const fileList = e.target.files;
            if (fileList) Array.from(fileList).forEach(uploadFile);
            e.target.value = "";
          }}
        />
        <Button
          variant="outline"
          size="sm"
          onClick={() => fileRef.current?.click()}
          disabled={uploading}
          className="mb-2"
        >
          <Upload className="mr-2 h-3.5 w-3.5" />
          {uploading ? "Загрузка..." : fl.uploadLabel}
        </Button>
        {files.length > 0 ? (
          <div className="space-y-1">
            {files.map((f) => (
              <div key={f.id} className="flex items-center gap-2">
                <Button variant="ghost" size="sm" className="flex-1 justify-start text-xs" onClick={() => downloadFile(f.file_path, f.file_name)}>
                  <Download className="mr-1.5 h-3 w-3" />
                  {f.file_name.replace(new RegExp(`^${filePrefix}_`), "")}
                </Button>
                <Button variant="ghost" size="icon" className="h-7 w-7 text-destructive" onClick={() => deleteFile(f.id, f.file_path)}>
                  <Trash2 className="h-3 w-3" />
                </Button>
              </div>
            ))}
          </div>
        ) : (
          <p className="text-xs text-muted-foreground">Нет загруженных файлов</p>
        )}
      </section>

      {/* --- Specifications (only for constructor) --- */}
      {showSpecs && (
        <section>
          <h3 className="font-semibold mb-2">📋 Спецификация</h3>
          <div className="space-y-2 overflow-x-auto">
            <div className="flex items-center gap-0 text-xs font-medium text-muted-foreground select-none" style={{ minWidth: "fit-content" }}>
              {["Материал", "Размер", "Кол-во", "Примечание"].map((label, ci) => (
                <div key={ci} className="relative flex items-center" style={{ width: colWidths[ci] }}>
                  <span className="px-1">{label}</span>
                  <div
                    className="absolute -right-1 top-0 bottom-0 w-3 cursor-col-resize z-10 group flex items-center justify-center"
                    onMouseDown={(e) => {
                      e.preventDefault();
                      e.stopPropagation();
                      const startX = e.clientX;
                      const startW = colWidths[ci];
                      const onMove = (ev: MouseEvent) => {
                        const diff = ev.clientX - startX;
                        const newW = Math.max(40, startW + diff);
                        setColWidths(prev => prev.map((w, i) => i === ci ? newW : w));
                      };
                      const onUp = () => {
                        window.removeEventListener("mousemove", onMove);
                        window.removeEventListener("mouseup", onUp);
                      };
                      window.addEventListener("mousemove", onMove);
                      window.addEventListener("mouseup", onUp);
                    }}
                  >
                    <div className="w-[2px] h-4 bg-border rounded-full group-hover:bg-primary transition-colors" />
                  </div>
                </div>
              ))}
              <div style={{ width: 32 }} />
            </div>
            {specs.map((spec, i) => (
              <div key={i} className="flex items-center gap-0" style={{ minWidth: "fit-content" }}>
                <div style={{ width: colWidths[0] }} className="pr-1">
                  <Input value={spec.material} onChange={(e) => updateSpec(i, "material", e.target.value)} placeholder="МДФ 16мм" className="h-8 text-xs" />
                </div>
                <div style={{ width: colWidths[1] }} className="pr-1">
                  <Input value={spec.size} onChange={(e) => updateSpec(i, "size", e.target.value)} placeholder="600×400" className="h-8 text-xs" />
                </div>
                <div style={{ width: colWidths[2] }} className="pr-1">
                  <Input value={spec.qty} onChange={(e) => updateSpec(i, "qty", e.target.value)} placeholder="2" className="h-8 text-xs" />
                </div>
                <div style={{ width: colWidths[3] }} className="pr-1">
                  <Input value={spec.note} onChange={(e) => updateSpec(i, "note", e.target.value)} placeholder="—" className="h-8 text-xs" />
                </div>
                <Button variant="ghost" size="icon" className="h-8 w-8 text-destructive shrink-0" onClick={() => removeSpecLine(i)}>
                  <X className="h-3 w-3" />
                </Button>
              </div>
            ))}
          </div>
          <div className="flex gap-2 mt-2">
            <Button variant="outline" size="sm" onClick={addSpecLine}>
              <Plus className="mr-1.5 h-3 w-3" />
              Строка
            </Button>
            <Button size="sm" onClick={saveSpecs}>
              Сохранить спецификацию
            </Button>
          </div>
        </section>
      )}

      {/* --- Comments --- */}
      <section>
        <h3 className="font-semibold mb-2">💬 Комментарии</h3>
        {comments.length > 0 ? (
          <div className="space-y-2 mb-3 max-h-48 overflow-y-auto">
            {comments.map((c) => (
              <div key={c.id} className="bg-muted/50 rounded-lg px-3 py-2 flex items-start gap-2">
                <div className="flex-1">
                  <p className="whitespace-pre-wrap text-xs">{c.content}</p>
                  <p className="text-[10px] text-muted-foreground mt-1">
                    {new Date(c.created_at).toLocaleString("ru-RU")}
                  </p>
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
          <Textarea
            value={newComment}
            onChange={(e) => setNewComment(e.target.value)}
            placeholder="Написать комментарий..."
            className="min-h-[60px] text-xs"
          />
          <Button size="icon" className="shrink-0 self-end" disabled={sendingComment || !newComment.trim()} onClick={sendComment}>
            <Send className="h-4 w-4" />
          </Button>
        </div>
      </section>
    </div>
  );
}
