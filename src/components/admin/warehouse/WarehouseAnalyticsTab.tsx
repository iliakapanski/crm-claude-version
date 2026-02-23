import { useState, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { BarChart3, Package, AlertTriangle, TrendingUp, TrendingDown, ArrowDownToLine, ArrowUpFromLine } from "lucide-react";
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, PieChart, Pie, Cell, Legend } from "recharts";
import { Button } from "@/components/ui/button";
import { jsPDF } from "jspdf";
import { loadFonts, applyFonts, loadLogoBase64 } from "@/lib/pdfFonts";
import { toast } from "@/hooks/use-toast";
import { Download } from "lucide-react";

interface WarehouseItemExt {
  id: string;
  name: string;
  category: string;
  unit: string;
  qty_on_hand: number;
  min_qty: number;
  zone: string | null;
}

interface Movement {
  id: string;
  item_id: string;
  movement_type: string;
  qty: number;
  created_at: string;
}

interface WarehouseAnalyticsTabProps {
  items: WarehouseItemExt[];
}

const CHART_COLORS = ["hsl(220, 70%, 50%)", "hsl(152, 60%, 42%)", "hsl(38, 92%, 50%)", "hsl(280, 60%, 50%)", "hsl(0, 70%, 50%)"];

export function WarehouseAnalyticsTab({ items }: WarehouseAnalyticsTabProps) {
  const [movements, setMovements] = useState<Movement[]>([]);

  useEffect(() => {
    supabase.from("warehouse_movements").select("*").order("created_at", { ascending: false }).limit(500)
      .then(({ data }) => setMovements((data as Movement[]) || []));
  }, []);

  const materials = items.filter(i => i.category === "material");
  const finished = items.filter(i => i.category === "finished");
  const lowStock = materials.filter(i => i.min_qty > 0 && i.qty_on_hand <= i.min_qty);
  const totalMaterialQty = materials.reduce((s, i) => s + i.qty_on_hand, 0);
  const totalFinishedQty = finished.reduce((s, i) => s + i.qty_on_hand, 0);

  // Zone distribution
  const zoneMap: Record<string, number> = {};
  items.forEach(i => { const z = i.zone || "?"; zoneMap[z] = (zoneMap[z] || 0) + i.qty_on_hand; });
  const zoneData = Object.entries(zoneMap).map(([name, value]) => ({ name: `Зона ${name}`, value }));

  // Movement stats (last 30 days)
  const thirtyDaysAgo = new Date(); thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);
  const recentMovements = movements.filter(m => new Date(m.created_at) >= thirtyDaysAgo);
  const totalIn = recentMovements.filter(m => m.movement_type === "in").reduce((s, m) => s + m.qty, 0);
  const totalOut = recentMovements.filter(m => m.movement_type === "out").reduce((s, m) => s + m.qty, 0);
  const totalWriteoff = recentMovements.filter(m => m.movement_type === "writeoff").reduce((s, m) => s + m.qty, 0);

  // Top 10 items by qty
  const topItems = [...materials].sort((a, b) => b.qty_on_hand - a.qty_on_hand).slice(0, 10)
    .map(i => ({ name: i.name.length > 15 ? i.name.slice(0, 15) + "…" : i.name, qty: i.qty_on_hand }));

  // PDF report
  const generateReport = async () => {
    try {
      await loadFonts();
      const logoData = await loadLogoBase64();
      const today = new Date().toLocaleDateString("ru-RU");
      const doc = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" });
      applyFonts(doc);
      const L = 15; const R = 195;

      try { doc.addImage(logoData, "PNG", R - 46, 5, 50, 16); } catch {}
      doc.setFontSize(12); doc.setFont("Roboto", "bold");
      doc.text('ТОО "QazJihaz"', L, 14);
      doc.setFontSize(9); doc.setFont("Roboto", "normal");
      doc.text("БИН 250640007940 · ул. Станиславского 43, Алматы", L, 20);
      doc.line(L, 24, R, 24);

      let y = 32;
      doc.setFontSize(14); doc.setFont("Roboto", "bold");
      doc.text("Отчёт по складу", L, y); y += 8;
      doc.setFontSize(10); doc.setFont("Roboto", "normal");
      doc.text(`Дата: ${today}`, L, y); y += 10;

      // Stats
      doc.setFont("Roboto", "bold"); doc.text("Сводка:", L, y); y += 6;
      doc.setFont("Roboto", "normal");
      doc.text(`Материалов: ${materials.length} (${totalMaterialQty} ед.)`, L, y); y += 5;
      doc.text(`Готовой продукции: ${finished.length} (${totalFinishedQty} ед.)`, L, y); y += 5;
      doc.text(`Позиций с низким остатком: ${lowStock.length}`, L, y); y += 5;
      doc.text(`Движение за 30 дн: приход ${totalIn}, расход ${totalOut}, списание ${totalWriteoff}`, L, y); y += 10;

      // Materials table
      doc.setFont("Roboto", "bold"); doc.text("Материалы:", L, y); y += 6;
      const cols = [
        { x: L, w: 10, label: "№" },
        { x: L + 10, w: 70, label: "Название" },
        { x: L + 80, w: 20, label: "Ед." },
        { x: L + 100, w: 25, label: "Остаток" },
        { x: L + 125, w: 25, label: "Мин." },
        { x: L + 150, w: 30, label: "Адрес" },
      ];
      const tableR = L + 180; const rowH = 7;
      doc.setFontSize(9); doc.setFont("Roboto", "bold");
      doc.line(L, y, tableR, y);
      cols.forEach(c => doc.text(c.label, c.x + 2, y + 5));
      doc.line(L, y, L, y + rowH); cols.forEach(c => doc.line(c.x + c.w, y, c.x + c.w, y + rowH));
      doc.line(L, y + rowH, tableR, y + rowH); y += rowH;

      doc.setFont("Roboto", "normal");
      materials.forEach((m, i) => {
        if (y + rowH > 275) { doc.addPage(); applyFonts(doc); y = 20; }
        const tY = y + 5;
        doc.text(String(i + 1), cols[0].x + 2, tY);
        doc.text(doc.splitTextToSize(m.name, 66)[0] || "", cols[1].x + 2, tY);
        doc.text(m.unit, cols[2].x + 2, tY);
        doc.text(String(m.qty_on_hand), cols[3].x + 2, tY);
        doc.text(String(m.min_qty || "—"), cols[4].x + 2, tY);
        doc.text(m.zone || "—", cols[5].x + 2, tY);
        doc.line(L, y + rowH, tableR, y + rowH);
        doc.line(L, y, L, y + rowH); cols.forEach(c => doc.line(c.x + c.w, y, c.x + c.w, y + rowH));
        y += rowH;
      });

      doc.setFontSize(7.5); doc.setFont("Roboto", "normal");
      doc.text(`Отчёт сформирован ${today}`, R, 287, { align: "right" });
      doc.save(`Отчёт_склад_${today.replace(/\./g, "-")}.pdf`);
      toast({ title: "Отчёт скачан!" });
    } catch (err: any) {
      toast({ title: "Ошибка PDF", description: err.message, variant: "destructive" });
    }
  };

  return (
    <div className="space-y-6">
      {/* Summary cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <Card>
          <CardContent className="pt-4 pb-3 text-center">
            <Package className="h-5 w-5 mx-auto mb-1 text-primary" />
            <div className="text-2xl font-bold">{materials.length}</div>
            <div className="text-[10px] text-muted-foreground">Материалов</div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-4 pb-3 text-center">
            <Package className="h-5 w-5 mx-auto mb-1 text-emerald-600" />
            <div className="text-2xl font-bold">{finished.length}</div>
            <div className="text-[10px] text-muted-foreground">Готовая продукция</div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-4 pb-3 text-center">
            <AlertTriangle className={`h-5 w-5 mx-auto mb-1 ${lowStock.length > 0 ? "text-destructive" : "text-muted-foreground"}`} />
            <div className="text-2xl font-bold">{lowStock.length}</div>
            <div className="text-[10px] text-muted-foreground">Мало на складе</div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-4 pb-3 text-center">
            <BarChart3 className="h-5 w-5 mx-auto mb-1 text-amber-600" />
            <div className="text-2xl font-bold">{recentMovements.length}</div>
            <div className="text-[10px] text-muted-foreground">Движений (30 дн)</div>
          </CardContent>
        </Card>
      </div>

      {/* Movement summary */}
      <div className="flex gap-3 flex-wrap">
        <Badge variant="outline" className="gap-1"><ArrowDownToLine className="h-3 w-3 text-emerald-600" /> Приход: {totalIn}</Badge>
        <Badge variant="outline" className="gap-1"><ArrowUpFromLine className="h-3 w-3 text-amber-600" /> Расход: {totalOut}</Badge>
        {totalWriteoff > 0 && <Badge variant="destructive" className="gap-1">Списание: {totalWriteoff}</Badge>}
      </div>

      {/* Charts */}
      <div className="grid md:grid-cols-2 gap-4">
        {topItems.length > 0 && (
          <Card>
            <CardContent className="pt-4">
              <h4 className="text-xs font-semibold mb-3">Топ-10 материалов по остатку</h4>
              <ResponsiveContainer width="100%" height={200}>
                <BarChart data={topItems} layout="vertical" margin={{ left: 0, right: 10 }}>
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis type="number" tick={{ fontSize: 10 }} />
                  <YAxis type="category" dataKey="name" width={100} tick={{ fontSize: 9 }} />
                  <Tooltip />
                  <Bar dataKey="qty" fill="hsl(220, 70%, 50%)" radius={[0, 4, 4, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </CardContent>
          </Card>
        )}

        {zoneData.length > 0 && (
          <Card>
            <CardContent className="pt-4">
              <h4 className="text-xs font-semibold mb-3">Распределение по зонам</h4>
              <ResponsiveContainer width="100%" height={200}>
                <PieChart>
                  <Pie data={zoneData} cx="50%" cy="50%" outerRadius={70} dataKey="value" label={{ fontSize: 10 }}>
                    {zoneData.map((_, i) => <Cell key={i} fill={CHART_COLORS[i % CHART_COLORS.length]} />)}
                  </Pie>
                  <Tooltip />
                  <Legend wrapperStyle={{ fontSize: 10 }} />
                </PieChart>
              </ResponsiveContainer>
            </CardContent>
          </Card>
        )}
      </div>

      {/* PDF export */}
      <Button variant="outline" onClick={generateReport}>
        <Download className="mr-2 h-4 w-4" /> Скачать отчёт по складу (PDF)
      </Button>
    </div>
  );
}
