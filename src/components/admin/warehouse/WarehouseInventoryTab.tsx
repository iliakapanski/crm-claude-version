import { useState, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { Check, AlertTriangle, ClipboardCheck } from "lucide-react";
import { toast } from "@/hooks/use-toast";

interface WarehouseItemExt {
  id: string;
  name: string;
  category: string;
  unit: string;
  qty_on_hand: number;
}

interface InventoryCheck {
  id: string;
  item_id: string;
  expected_qty: number;
  actual_qty: number;
  difference: number;
  notes: string | null;
  created_at: string;
}

interface WarehouseInventoryTabProps {
  items: WarehouseItemExt[];
  onRefresh: () => void;
}

export function WarehouseInventoryTab({ items, onRefresh }: WarehouseInventoryTabProps) {
  const [checks, setChecks] = useState<InventoryCheck[]>([]);
  const [mode, setMode] = useState<"view" | "check">("view");
  const [checkItems, setCheckItems] = useState<{ item_id: string; name: string; unit: string; expected: number; actual: string }[]>([]);

  useEffect(() => {
    fetchChecks();
  }, []);

  const fetchChecks = async () => {
    const { data } = await supabase.from("warehouse_inventory_checks").select("*").order("created_at", { ascending: false }).limit(100);
    setChecks((data as InventoryCheck[]) || []);
  };

  const startCheck = () => {
    setCheckItems(items.map(i => ({
      item_id: i.id, name: i.name, unit: i.unit, expected: i.qty_on_hand, actual: "",
    })));
    setMode("check");
  };

  const saveCheck = async () => {
    const { data: session } = await supabase.auth.getSession();
    const userId = session?.session?.user?.id;
    if (!userId) return;

    const rows = checkItems.filter(c => c.actual !== "").map(c => ({
      item_id: c.item_id,
      expected_qty: c.expected,
      actual_qty: parseFloat(c.actual) || 0,
      difference: (parseFloat(c.actual) || 0) - c.expected,
      checked_by: userId,
      notes: null,
    }));

    if (rows.length === 0) { toast({ title: "Заполните фактические остатки", variant: "destructive" }); return; }

    const { error } = await supabase.from("warehouse_inventory_checks").insert(rows);
    if (error) { toast({ title: "Ошибка", variant: "destructive" }); return; }

    // Update warehouse items with actual quantities
    for (const c of checkItems.filter(c => c.actual !== "")) {
      const actual = parseFloat(c.actual) || 0;
      await supabase.from("warehouse_items").update({ 
        qty_on_hand: actual,
        last_inventory_at: new Date().toISOString(),
      }).eq("id", c.item_id);
    }

    toast({ title: `Инвентаризация завершена: ${rows.length} позиций проверено` });
    setMode("view");
    onRefresh();
    fetchChecks();
  };

  const discrepancies = checks.filter(c => c.difference !== 0);

  if (mode === "check") {
    return (
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="font-semibold">📋 Инвентаризация — заполните фактические остатки</h3>
          <Button variant="ghost" size="sm" onClick={() => setMode("view")}>Отмена</Button>
        </div>
        <div className="border rounded-md overflow-hidden">
          <div className="grid bg-muted/50 border-b text-[10px] font-semibold text-muted-foreground"
            style={{ gridTemplateColumns: "1fr 60px 80px 80px 80px" }}>
            <div className="px-3 py-2">Позиция</div>
            <div className="px-2 py-2">Ед.</div>
            <div className="px-2 py-2 text-right">Учёт</div>
            <div className="px-2 py-2 text-right">Факт</div>
            <div className="px-2 py-2 text-right">Разница</div>
          </div>
          <div className="divide-y max-h-[500px] overflow-y-auto">
            {checkItems.map((c, i) => {
              const actual = parseFloat(c.actual) || 0;
              const diff = c.actual !== "" ? actual - c.expected : null;
              return (
                <div key={c.item_id} className={`grid items-center text-xs ${diff !== null && diff !== 0 ? "bg-amber-50 dark:bg-amber-950/20" : ""}`}
                  style={{ gridTemplateColumns: "1fr 60px 80px 80px 80px" }}>
                  <div className="px-3 py-2 font-medium">{c.name}</div>
                  <div className="px-2 py-2 text-muted-foreground">{c.unit}</div>
                  <div className="px-2 py-2 text-right tabular-nums">{c.expected}</div>
                  <div className="px-1 py-1">
                    <Input type="number" value={c.actual}
                      onChange={e => setCheckItems(p => p.map((x, j) => j === i ? { ...x, actual: e.target.value } : x))}
                      className="h-7 text-xs text-right px-2" placeholder="—" />
                  </div>
                  <div className={`px-2 py-2 text-right tabular-nums font-medium ${diff !== null && diff !== 0 ? (diff > 0 ? "text-emerald-600" : "text-destructive") : ""}`}>
                    {diff !== null ? (diff > 0 ? `+${diff}` : diff) : "—"}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
        <Button onClick={saveCheck}>
          <ClipboardCheck className="mr-2 h-4 w-4" /> Завершить инвентаризацию
        </Button>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div className="flex gap-2">
          <Badge variant="outline">Проверок: {checks.length}</Badge>
          {discrepancies.length > 0 && (
            <Badge variant="destructive" className="gap-1"><AlertTriangle className="h-3 w-3" /> Расхождений: {discrepancies.length}</Badge>
          )}
        </div>
        <Button size="sm" onClick={startCheck} disabled={items.length === 0}>
          <ClipboardCheck className="mr-1.5 h-3.5 w-3.5" /> Начать инвентаризацию
        </Button>
      </div>

      {checks.length === 0 ? (
        <div className="text-center py-8 text-muted-foreground text-sm">Нет записей инвентаризации</div>
      ) : (
        <div className="border rounded-md overflow-hidden">
          <div className="grid bg-muted/50 border-b text-[10px] font-semibold text-muted-foreground"
            style={{ gridTemplateColumns: "1fr 80px 80px 80px 100px" }}>
            <div className="px-3 py-2">Позиция</div>
            <div className="px-2 py-2 text-right">Учёт</div>
            <div className="px-2 py-2 text-right">Факт</div>
            <div className="px-2 py-2 text-right">Разница</div>
            <div className="px-2 py-2">Дата</div>
          </div>
          <div className="divide-y max-h-[400px] overflow-y-auto">
            {checks.map(c => {
              const item = items.find(i => i.id === c.item_id);
              return (
                <div key={c.id} className={`grid items-center text-xs ${c.difference !== 0 ? "bg-amber-50 dark:bg-amber-950/20" : ""}`}
                  style={{ gridTemplateColumns: "1fr 80px 80px 80px 100px" }}>
                  <div className="px-3 py-2 font-medium">{item?.name || "?"}</div>
                  <div className="px-2 py-2 text-right tabular-nums">{c.expected_qty}</div>
                  <div className="px-2 py-2 text-right tabular-nums">{c.actual_qty}</div>
                  <div className={`px-2 py-2 text-right tabular-nums font-medium ${c.difference !== 0 ? (c.difference > 0 ? "text-emerald-600" : "text-destructive") : ""}`}>
                    {c.difference > 0 ? `+${c.difference}` : c.difference}
                  </div>
                  <div className="px-2 py-2 text-muted-foreground">
                    {new Date(c.created_at).toLocaleString("ru-RU", { day: "2-digit", month: "2-digit", year: "2-digit", hour: "2-digit", minute: "2-digit" })}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
