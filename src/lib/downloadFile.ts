import { supabase } from "@/integrations/supabase/client";
import { toast } from "@/hooks/use-toast";

/**
 * Download a file from a Supabase storage bucket using the SDK.
 * Creates a blob URL and triggers a browser download.
 */
export async function downloadStorageFile(
  bucket: string,
  filePath: string,
  fileName?: string
) {
  try {
    const { data, error } = await supabase.storage
      .from(bucket)
      .download(filePath);
    if (error || !data) {
      toast({
        title: "Ошибка скачивания",
        description: error?.message || "Не удалось скачать файл",
        variant: "destructive",
      });
      return;
    }
    const url = URL.createObjectURL(data);
    const a = document.createElement("a");
    a.href = url;
    a.download = fileName || filePath.split("/").pop() || "file";
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    // Delay revoking so the browser has time to start the download
    setTimeout(() => URL.revokeObjectURL(url), 5000);
  } catch (err: any) {
    toast({
      title: "Ошибка скачивания",
      description: err.message,
      variant: "destructive",
    });
  }
}
