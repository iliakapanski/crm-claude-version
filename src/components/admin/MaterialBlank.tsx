import { useState, useEffect, useMemo } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Checkbox } from "@/components/ui/checkbox";
import { Badge } from "@/components/ui/badge";
import { Download, Search, Plus, Trash2, Filter, ChevronDown } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { jsPDF } from "jspdf";
import { loadFonts, applyFonts, loadLogoBase64 } from "@/lib/pdfFonts";
import type { Tables } from "@/integrations/supabase/types";

type Order = Tables<"orders">;
type Supplier = Tables<"suppliers">;

interface PriceItem {
  id: string;
  material_name: string;
  price: number;
  unit: string;
  supplier_id: string;
}

interface MaterialLine {
  id: string;
  name: string;
  qty: number;
  unit: string;
  price: number;
  supplier: string;
  isManual: boolean;
}

interface MaterialBlankProps {
  order: Order;
}

export function MaterialBlank({ order }: MaterialBlankProps) {
  const [suppliers, setSuppliers] = useState<Supplier[]>([]);
  const [selectedSupplierId, setSelectedSupplierId] = useState<string>("");
  const [priceItems, setPriceItems] = useState<PriceItem[]>([]);
  const [lines, setLines] = useState<MaterialLine[]>([]);
  const [search, setSearch] = useState("");
  const [loadingPrices, setLoadingPrices] = useState(false);

  // Fetch suppliers
  useEffect(() => {
    supabase.from("suppliers").select("*").order("name").then(({ data }) => {
      if (data) setSuppliers(data);
    });
  }, []);

  // Fetch price items when supplier changes
  useEffect(() => {
    if (!selectedSupplierId) {
      setPriceItems([]);
      return;
    }
    setLoadingPrices(true);
    supabase
      .from("supplier_prices")
      .select("id, material_name, price, unit, supplier_id")
      .eq("supplier_id", selectedSupplierId)
      .order("material_name")
      .then(({ data }) => {
        setPriceItems(data || []);
        setLoadingPrices(false);
      });
  }, [selectedSupplierId]);

  const supplierName = useMemo(
    () => suppliers.find((s) => s.id === selectedSupplierId)?.name || "",
    [suppliers, selectedSupplierId]
  );

  const selectedIds = useMemo(() => new Set(lines.map((l) => l.id)), [lines]);

  const filteredPriceItems = useMemo(() => {
    if (!search.trim()) return priceItems;
    const q = search.trim().toLowerCase();
    return priceItems.filter((p) => p.material_name.toLowerCase().includes(q));
  }, [priceItems, search]);

  const toggleItem = (item: PriceItem) => {
    setLines((prev) => {
      if (prev.find((l) => l.id === item.id)) {
        return prev.filter((l) => l.id !== item.id);
      }
      return [
        ...prev,
        {
          id: item.id,
          name: item.material_name,
          qty: 1,
          unit: item.unit,
          price: item.price,
          supplier: supplierName,
          isManual: false,
        },
      ];
    });
  };

  const updateLine = (id: string, update: Partial<MaterialLine>) => {
    setLines((prev) => prev.map((l) => (l.id === id ? { ...l, ...update } : l)));
  };

  const addManualLine = () => {
    const id = `manual_${Date.now()}`;
    setLines((prev) => [
      ...prev,
      { id, name: "", qty: 1, unit: "шт.", price: 0, supplier: "", isManual: true },
    ]);
  };

  const removeLine = (id: string) => {
    setLines((prev) => prev.filter((l) => l.id !== id));
  };

  const total = useMemo(
    () => lines.reduce((sum, l) => sum + Math.round(l.price / 1.16) * l.qty, 0),
    [lines]
  );
  const nds = useMemo(
    () => lines.reduce((sum, l) => sum + Math.round(l.price - l.price / 1.16) * l.qty, 0),
    [lines]
  );

  const manualLines = lines.filter((l) => l.isManual);

  const downloadPdf = async () => {
    try {
      toast.info("Подготовка PDF...");
      await loadFonts();
      const logoData = await loadLogoBase64();
      const today = new Date().toLocaleDateString("ru-RU");
      const doc = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" });
      applyFonts(doc);

      const L = 15, R = 195;
      const logoW = 62, logoH = 20, clipOffset = 4;
      const logoX = R - logoW + clipOffset, logoY = 5;
      try {
        doc.saveGraphicsState();
        (doc as any).rect(logoX + clipOffset, logoY, logoW - clipOffset, logoH);
        (doc as any).clip();
        (doc as any).discardPath();
        doc.addImage(logoData, "PNG", logoX, logoY, logoW, logoH);
        doc.restoreGraphicsState();
        doc.setDrawColor(0);
      } catch { /* skip */ }

      doc.setFontSize(12);
      doc.setFont("Roboto", "bold");
      doc.text('ТОО "QazJihaz"', L, 14);
      doc.setFontSize(10);
      doc.text("БИН 250640007940", L, 20);
      doc.text("ул. Станиславского 43, Алматы, 050018", L, 26);
      doc.text("тел.: +7 700 023 8044  e-mail: info@qaz-jihaz.kz", L, 32);
      doc.setLineWidth(0.3);
      doc.line(L, 36, R, 36);

      let y = 42;
      doc.setFontSize(11);
      doc.setFont("Roboto", "bold");
      doc.text(`Заказчик: ${order.client_name}   тел.: ${order.client_phone}`, L + 2, y);
      y += 10;
      doc.setFontSize(15);
      doc.text(`Бланк материалов ID ${order.order_number} от ${today}`, L, y);
      y += 10;

      const cols = [
        { x: L, w: 10, label: "№" },
        { x: L + 10, w: 65, label: "Материал" },
        { x: L + 75, w: 15, label: "Кол-во" },
        { x: L + 90, w: 15, label: "Ед." },
        { x: L + 105, w: 25, label: "Цена" },
        { x: L + 130, w: 25, label: "Сумма" },
        { x: L + 155, w: 25, label: "Поставщик" },
      ];
      const tableR = L + 180;
      const rowH = 7;

      doc.setFontSize(9);
      doc.setFont("Roboto", "bold");
      doc.setLineWidth(0.4);
      doc.line(L, y, tableR, y);
      cols.forEach((c) => doc.text(c.label, c.x + 2, y + 5));
      doc.line(L, y, L, y + rowH);
      cols.forEach((c) => doc.line(c.x + c.w, y, c.x + c.w, y + rowH));
      doc.line(L, y + rowH, tableR, y + rowH);
      y += rowH;

      doc.setFont("Roboto", "normal");
      lines.forEach((line, idx) => {
        if (y + rowH > 270) { doc.addPage(); applyFonts(doc); y = 20; }
        const priceNoNds = Math.round(line.price / 1.16);
        const sum = priceNoNds * line.qty;
        doc.text(String(idx + 1), L + 2, y + 5);
        const nameLines = doc.splitTextToSize(line.name || "—", 61);
        doc.text(nameLines, L + 12, y + 5);
        doc.text(String(line.qty), L + 77, y + 5);
        doc.text(line.unit, L + 92, y + 5);
        doc.text(fmtNum(priceNoNds), L + 107, y + 5);
        doc.text(fmtNum(sum), L + 132, y + 5);
        const supName = doc.splitTextToSize(line.supplier || "—", 23);
        doc.text(supName, L + 157, y + 5);
        const currentRowH = Math.max(rowH, nameLines.length * 4 + 3);
        doc.line(L, y + currentRowH, tableR, y + currentRowH);
        doc.line(L, y, L, y + currentRowH);
        cols.forEach((c) => doc.line(c.x + c.w, y, c.x + c.w, y + currentRowH));
        y += currentRowH;
      });

      y += 5;
      doc.setFont("Roboto", "bold");
      doc.text(`Итого к оплате: ${fmtNum(total + nds)} тенге`, R, y, { align: "right" });
      doc.setFontSize(7.5);
      doc.setFont("Roboto", "normal");
      doc.text(`Дата создания документа ${today}`, R, 287, { align: "right" });

      doc.save(`Бланк_материалов_ID${order.order_number}_${order.client_name.replace(/\s+/g, "_")}.pdf`);
      toast.success("PDF скачан!");
    } catch (err: any) {
      toast.error("Ошибка: " + err.message);
    }
  };

  return (
    <div className="space-y-3">
      <p className="text-xs text-muted-foreground">
        Выберите поставщика, отметьте материалы, укажите количество и сформируйте бланк.
      </p>

      {/* Supplier filter */}
      <div className="flex items-center gap-2 flex-wrap">
        <div className="relative flex-1 min-w-[180px]">
          <select
            value={selectedSupplierId}
            onChange={(e) => setSelectedSupplierId(e.target.value)}
            className="h-8 text-xs border rounded-md px-3 pr-8 w-full bg-background text-foreground appearance-none cursor-pointer"
          >
            <option value="">— Выберите поставщика —</option>
            {suppliers.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>
          <ChevronDown className="absolute right-2 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground pointer-events-none" />
        </div>
        {selectedSupplierId && (
          <div className="relative flex-1 min-w-[150px]">
            <Search className="absolute left-2 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
            <Input
              placeholder="Поиск по прайсу..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="h-8 text-xs pl-7"
            />
          </div>
        )}
        {lines.length > 0 && (
          <Badge variant="secondary" className="text-[10px]">
            Выбрано: {lines.length}
          </Badge>
        )}
      </div>

      {/* Supplier price list */}
      {selectedSupplierId && (
        <div className="border rounded-md overflow-hidden">
          <div
            className="grid text-[10px] font-bold"
            style={{
              gridTemplateColumns: "28px 1fr 80px 50px 70px",
              background: "hsl(var(--primary) / 0.12)",
              borderBottom: "2px solid hsl(var(--primary) / 0.3)",
              color: "hsl(var(--primary))",
            }}
          >
            <div className="px-1 py-1.5 text-center">✓</div>
            <div className="px-2 py-1.5">Материал</div>
            <div className="px-1 py-1.5 text-right">Цена−НДС</div>
            <div className="px-1 py-1.5 text-center">Ед.</div>
            <div className="px-1 py-1.5 text-center">Кол-во</div>
          </div>
          <div className="max-h-[250px] overflow-y-auto">
            {loadingPrices ? (
              <div className="text-xs text-muted-foreground text-center py-6">Загрузка прайса...</div>
            ) : filteredPriceItems.length === 0 ? (
              <div className="text-xs text-muted-foreground text-center py-6">Прайс пуст</div>
            ) : (
              filteredPriceItems.map((item, idx) => {
                const line = lines.find((l) => l.id === item.id);
                const isSelected = !!line;
                return (
                  <div
                    key={item.id}
                    className="grid items-center text-[11px] border-b cursor-pointer transition-colors"
                    style={{
                      gridTemplateColumns: "28px 1fr 80px 50px 70px",
                      background: isSelected
                        ? "hsl(var(--primary) / 0.08)"
                        : idx % 2 === 0
                        ? "hsl(var(--muted) / 0.25)"
                        : "transparent",
                    }}
                    onClick={() => !isSelected && toggleItem(item)}
                  >
                    <div className="flex justify-center" onClick={(e) => e.stopPropagation()}>
                      <Checkbox
                        checked={isSelected}
                        onCheckedChange={() => toggleItem(item)}
                        className="h-3.5 w-3.5"
                      />
                    </div>
                    <div className="px-2 py-1 truncate">{item.material_name}</div>
                    <div className="px-1 py-1 text-right tabular-nums font-mono">
                      {Math.round(item.price / 1.16).toLocaleString("ru-RU")}
                    </div>
                    <div className="px-1 py-1 text-center text-muted-foreground">{item.unit}</div>
                    <div className="px-1 py-0.5 text-center" onClick={(e) => e.stopPropagation()}>
                      {isSelected ? (
                        <Input
                          type="number"
                          min={1}
                          value={line!.qty}
                          onChange={(e) =>
                            updateLine(item.id, { qty: Math.max(1, Number(e.target.value)) })
                          }
                          className="h-6 text-xs text-center px-1 w-16 mx-auto"
                        />
                      ) : (
                        <span className="text-muted-foreground">—</span>
                      )}
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}

      {!selectedSupplierId && (
        <div className="text-xs text-muted-foreground text-center py-6 border rounded-md">
          Выберите поставщика чтобы увидеть прайс-лист
        </div>
      )}

      {/* Manual lines */}
      {manualLines.length > 0 && (
        <div className="border rounded-md overflow-hidden">
          <div className="px-3 py-1.5 bg-muted/40 border-b text-[11px] font-bold">
            Добавленные вручную
          </div>
          <div className="divide-y">
            {manualLines.map((line) => (
              <div
                key={line.id}
                className="grid items-center gap-1 px-2 py-1.5 text-xs"
                style={{ gridTemplateColumns: "1fr 50px 45px 65px 65px 80px 24px" }}
              >
                <Input
                  value={line.name}
                  onChange={(e) => updateLine(line.id, { name: e.target.value })}
                  className="h-6 text-xs"
                  placeholder="Название"
                />
                <Input
                  type="number"
                  min={1}
                  value={line.qty}
                  onChange={(e) => updateLine(line.id, { qty: Math.max(1, Number(e.target.value)) })}
                  className="h-6 text-xs text-center"
                />
                <Input
                  value={line.unit}
                  onChange={(e) => updateLine(line.id, { unit: e.target.value })}
                  className="h-6 text-xs text-center"
                />
                <Input
                  type="number"
                  value={line.price}
                  onChange={(e) => updateLine(line.id, { price: Number(e.target.value) || 0 })}
                  className="h-6 text-xs text-right"
                />
                <div className="text-right tabular-nums font-mono text-xs">
                  {(Math.round(line.price / 1.16) * line.qty).toLocaleString("ru-RU")}
                </div>
                <select
                  value={line.supplier}
                  onChange={(e) => updateLine(line.id, { supplier: e.target.value })}
                  className="h-6 text-xs border rounded px-1 bg-background"
                >
                  <option value="">—</option>
                  {suppliers.map((s) => (
                    <option key={s.id} value={s.name}>
                      {s.name}
                    </option>
                  ))}
                </select>
                <button
                  onClick={() => removeLine(line.id)}
                  className="text-muted-foreground hover:text-destructive"
                >
                  <Trash2 className="h-3 w-3" />
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      <Button size="sm" variant="outline" className="h-7 text-xs gap-1" onClick={addManualLine}>
        <Plus className="h-3 w-3" /> Добавить вручную
      </Button>

      {/* Totals & PDF */}
      {lines.length > 0 && (
        <>
          <div className="border rounded-md overflow-hidden divide-y">
            <div className="flex justify-between items-center px-4 py-1.5 text-xs">
              <span className="text-muted-foreground">Итого (без НДС):</span>
              <span className="tabular-nums">{total.toLocaleString("ru-RU")} тг</span>
            </div>
            <div className="flex justify-between items-center px-4 py-1.5 text-xs">
              <span className="text-muted-foreground">НДС 16% (вычтен):</span>
              <span className="tabular-nums">{nds.toLocaleString("ru-RU")} тг</span>
            </div>
            <div className="flex justify-between items-center px-4 py-1.5 text-xs font-bold">
              <span>Итого к оплате:</span>
              <span className="tabular-nums text-sm">{(total + nds).toLocaleString("ru-RU")} тг</span>
            </div>
          </div>
          <Button onClick={downloadPdf} className="gap-2 w-full">
            <Download className="h-4 w-4" />
            Скачать PDF
          </Button>
        </>
      )}
    </div>
  );
}

function fmtNum(n: number): string {
  return n.toLocaleString("ru-RU", { minimumFractionDigits: 0 });
}
