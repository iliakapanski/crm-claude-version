import { useState, useEffect, useCallback } from "react";
import { Button } from "@/components/ui/button";
import { FileText, Pencil, Trash2 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { OrderBlank } from "@/components/admin/OrderBlank";
import { PRICE_LIST, type PriceItem } from "@/lib/priceList";
import type { Tables } from "@/integrations/supabase/types";

type Order = Tables<"orders">;
type SavedBlank = Tables<"order_blanks">;

interface OrderBlanksManagerProps {
  order: Order;
  priceList?: PriceItem[];
}

export function OrderBlanksManager({ order, priceList }: OrderBlanksManagerProps) {
  const [customPrices] = useState<PriceItem[]>(priceList || [...PRICE_LIST]);
  const [savedBlanks, setSavedBlanks] = useState<SavedBlank[]>([]);
  const [editingBlank, setEditingBlank] = useState<SavedBlank | null>(null);
  const [blankMode, setBlankMode] = useState<"list" | "new" | "edit">("list");

  const fetchBlanks = useCallback(async () => {
    const { data } = await supabase
      .from("order_blanks")
      .select("*")
      .eq("order_id", order.id)
      .order("created_at", { ascending: false });
    if (data) setSavedBlanks(data);
  }, [order.id]);

  useEffect(() => {
    fetchBlanks();
  }, [fetchBlanks]);

  const deleteBlank = async (blankId: string) => {
    const { error } = await supabase.from("order_blanks").delete().eq("id", blankId);
    if (error) {
      toast.error("Ошибка удаления: " + error.message);
    } else {
      toast.success("Бланк удалён");
      fetchBlanks();
    }
  };

  return (
    <div className="space-y-3">
      {blankMode === "list" && (
        <>
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold">Сохранённые бланки услуг</h3>
            <Button size="sm" className="gap-1" onClick={() => { setEditingBlank(null); setBlankMode("new"); }}>
              <FileText className="h-3.5 w-3.5" /> Новый бланк услуг
            </Button>
          </div>
          {savedBlanks.length === 0 ? (
            <p className="text-xs text-muted-foreground py-4 text-center">
              Нет сохранённых бланков. Нажмите «Новый бланк услуг» чтобы создать.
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
        </>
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
    </div>
  );
}
