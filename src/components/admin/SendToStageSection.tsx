import { useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Paperclip, Send, X, FileText } from "lucide-react";
import { toast } from "@/hooks/use-toast";
import type { Tables } from "@/integrations/supabase/types";

type Order = Tables<"orders">;

interface SendToStageSectionProps {
  order: Order;
  targetStage: string;
  filePrefix: string;
  label: string;
  icon: string;
  onStatusChange?: (orderId: string, newStatus: string) => Promise<void>;
  onSent?: () => void;
}

export function SendToStageSection({
  order,
  targetStage,
  filePrefix,
  label,
  icon,
  onStatusChange,
  onSent,
}: SendToStageSectionProps) {
  const [expanded, setExpanded] = useState(false);
  const [pendingFiles, setPendingFiles] = useState<File[]>([]);
  const [comment, setComment] = useState("");
  const [sending, setSending] = useState(false);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const fileList = e.target.files;
    console.log("[SendToStageSection] File input onChange fired, files:", fileList?.length);
    if (!fileList || fileList.length === 0) return;
    const newFiles = Array.from(fileList);
    console.log("[SendToStageSection] Adding files:", newFiles.map(f => f.name));
    setPendingFiles((prev) => {
      const updated = [...prev, ...newFiles];
      console.log("[SendToStageSection] Updated pendingFiles count:", updated.length);
      return updated;
    });
    // Reset input so the same file can be re-selected
    e.target.value = "";
  };

  const removeFile = (index: number) => {
    setPendingFiles((prev) => prev.filter((_, i) => i !== index));
  };

  const handleSend = async () => {
    setSending(true);
    try {
      // Upload attached files
      for (const file of pendingFiles) {
        const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, "_");
        const filePath = `${order.id}/${filePrefix}_${Date.now()}_${safeName}`;
        console.log("[SendToStageSection] Uploading file:", filePath);
        const { error: uploadError } = await supabase.storage
          .from("order-files")
          .upload(filePath, file);
        if (uploadError) {
          console.error("[SendToStageSection] Storage upload error:", uploadError);
          throw uploadError;
        }

        const { error: dbError } = await supabase.from("order_files").insert({
          order_id: order.id,
          file_name: `${filePrefix}_${safeName}`,
          file_path: filePath,
          file_type: file.type || null,
        });
        if (dbError) {
          console.error("[SendToStageSection] DB insert error:", dbError);
          throw dbError;
        }
      }

      // Add comment if provided
      if (comment.trim()) {
        const { data: session } = await supabase.auth.getSession();
        const userId = session?.session?.user?.id;
        if (userId) {
          const { error: commentError } = await supabase.from("order_comments").insert({
            order_id: order.id,
            user_id: userId,
            stage: targetStage,
            content: comment.trim(),
          });
          if (commentError) {
            console.error("[SendToStageSection] Comment insert error:", commentError);
            throw commentError;
          }
        }
      }

      // Do NOT move order — only files and comments are sent independently
      toast({ title: `Информация отправлена: ${label}` });
      setPendingFiles([]);
      setComment("");
      setExpanded(false);
      onSent?.();
    } catch (err: any) {
      console.error("[SendToStageSection] handleSend error:", err);
      toast({ title: "Ошибка отправки", description: err.message, variant: "destructive" });
    } finally {
      setSending(false);
    }
  };

  if (!expanded) {
    return (
      <Button variant="outline" size="sm" className="w-full justify-start gap-2" onClick={() => setExpanded(true)}>
        <span>{icon}</span>
        {label}
        <Send className="ml-auto h-3.5 w-3.5" />
      </Button>
    );
  }

  return (
    <div className="border rounded-lg p-3 space-y-3 bg-muted/30">
      <div className="flex items-center justify-between">
        <span className="text-sm font-medium flex items-center gap-2">
          <span>{icon}</span> {label}
        </span>
        <Button variant="ghost" size="icon" className="h-6 w-6" onClick={() => { setExpanded(false); setPendingFiles([]); setComment(""); }}>
          <X className="h-3.5 w-3.5" />
        </Button>
      </div>

      {/* File attachment - native label+input, no portals, no refs */}
      <div>
        <label
          className="inline-flex items-center justify-center h-8 w-8 rounded-md border border-input bg-background hover:bg-accent hover:text-accent-foreground cursor-pointer transition-colors mb-2"
          title="Прикрепить файлы"
          onClickCapture={(e) => {
            // Prevent Radix Dialog from intercepting
            e.stopPropagation();
          }}
        >
          <Paperclip className="h-4 w-4" />
          <input
            type="file"
            multiple
            className="sr-only"
            tabIndex={-1}
            onChange={handleFileChange}
          />
        </label>
        {pendingFiles.length > 0 && (
          <div className="space-y-1">
            {pendingFiles.map((f, i) => (
              <div key={i} className="flex items-center gap-2 text-xs bg-background rounded px-2 py-1">
                <FileText className="h-3 w-3 text-muted-foreground shrink-0" />
                <span className="truncate flex-1">{f.name}</span>
                <button onClick={() => removeFile(i)} className="text-muted-foreground hover:text-destructive">
                  <X className="h-3 w-3" />
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Comment */}
      <Textarea
        value={comment}
        onChange={(e) => setComment(e.target.value)}
        placeholder="Комментарий (необязательно)..."
        className="min-h-[50px] text-xs"
      />

      <Button size="sm" onClick={handleSend} disabled={sending} className="w-full">
        <Send className="mr-2 h-3.5 w-3.5" />
        {sending ? "Отправка..." : "Отправить"}
      </Button>
    </div>
  );
}
