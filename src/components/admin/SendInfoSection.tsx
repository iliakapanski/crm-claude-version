import { useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Paperclip, Send, X, FileText, CheckCircle2 } from "lucide-react";
import { toast } from "@/hooks/use-toast";
import type { Tables } from "@/integrations/supabase/types";

type Order = Tables<"orders">;

interface SendInfoSectionProps {
  order: Order;
  targetStage: string;
  filePrefix: string;
  label: string;
  icon: string;
  alreadySent?: boolean;
  onSent?: () => void;
}

export function SendInfoSection({
  order,
  targetStage,
  filePrefix,
  label,
  icon,
  alreadySent = false,
  onSent,
}: SendInfoSectionProps) {
  const [expanded, setExpanded] = useState(false);
  const [pendingFiles, setPendingFiles] = useState<File[]>([]);
  const [comment, setComment] = useState("");
  const [sending, setSending] = useState(false);
  

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const fileList = e.target.files;
    if (!fileList || fileList.length === 0) return;
    setPendingFiles((prev) => [...prev, ...Array.from(fileList)]);
    e.target.value = "";
  };

  const removeFile = (index: number) => {
    setPendingFiles((prev) => prev.filter((_, i) => i !== index));
  };

  const handleSend = async () => {
    if (pendingFiles.length === 0 && !comment.trim()) {
      toast({ title: "Прикрепите файлы или напишите комментарий", variant: "destructive" });
      return;
    }
    setSending(true);
    try {
      // Upload attached files
      for (const file of pendingFiles) {
        const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, "_");
        const filePath = `${order.id}/${filePrefix}_${Date.now()}_${safeName}`;
        const { error: uploadError } = await supabase.storage
          .from("order-files")
          .upload(filePath, file);
        if (uploadError) throw uploadError;

        const { error: dbError } = await supabase.from("order_files").insert({
          order_id: order.id,
          file_name: `${filePrefix}_${safeName}`,
          file_path: filePath,
          file_type: file.type || null,
        });
        if (dbError) throw dbError;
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
          if (commentError) throw commentError;
        }
      }

      toast({ title: `Данные отправлены: ${label}` });
      setPendingFiles([]);
      setComment("");
      setExpanded(false);
      onSent?.();
    } catch (err: any) {
      toast({ title: "Ошибка отправки", description: err.message, variant: "destructive" });
    } finally {
      setSending(false);
    }
  };

  if (!expanded) {
    return (
      <Button
        variant={alreadySent ? "secondary" : "outline"}
        size="sm"
        className="w-full justify-start gap-2"
        onClick={() => setExpanded(true)}
      >
        <span>{icon}</span>
        {label}
        {alreadySent ? (
          <CheckCircle2 className="ml-auto h-3.5 w-3.5 text-green-600" />
        ) : (
          <Send className="ml-auto h-3.5 w-3.5" />
        )}
      </Button>
    );
  }

  return (
    <div className="border rounded-lg p-3 space-y-3 bg-muted/30">
      <div className="flex items-center justify-between">
        <span className="text-sm font-medium flex items-center gap-2">
          <span>{icon}</span> {label}
          {alreadySent && <span className="text-xs text-green-600">(отправлено ранее)</span>}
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

      <Textarea
        value={comment}
        onChange={(e) => setComment(e.target.value)}
        placeholder="Комментарий для специалиста..."
        className="min-h-[50px] text-xs"
      />

      <Button size="sm" onClick={handleSend} disabled={sending} className="w-full">
        <Send className="mr-2 h-3.5 w-3.5" />
        {sending ? "Отправка..." : alreadySent ? "Отправить ещё" : "Отправить"}
      </Button>
    </div>
  );
}
