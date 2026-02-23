import { useState, useMemo, useEffect, forwardRef } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { FileText, Download, Search, Save, Filter, X, Percent } from "lucide-react";
import { PRICE_LIST, CATEGORIES, type PriceItem } from "@/lib/priceList";
import type { Tables } from "@/integrations/supabase/types";
import { jsPDF } from "jspdf";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { loadFonts, applyFonts, loadLogoBase64 } from "@/lib/pdfFonts";

type Order = Tables<"orders">;
type SavedBlank = Tables<"order_blanks">;

interface OrderBlanksProps {
  order: Order;
  priceList?: PriceItem[];
  editBlank?: SavedBlank | null;
  onSaved?: () => void;
}

interface BlankLine {
  itemId: string;
  qty: number;
  customPrice?: number; // override price
  discount?: number; // percent discount
}

const CATEGORY_COLORS: Record<string, string> = {
  "Распил листами": "bg-[hsl(200,40%,85%)]",
  "Кромление": "bg-[hsl(200,40%,85%)]",
  "Пазы": "bg-[hsl(200,40%,85%)]",
  "Присадка отверстий": "bg-[hsl(200,40%,85%)]",
  "Распил деталями": "bg-[hsl(200,40%,85%)]",
  "Прочие услуги": "bg-[hsl(45,60%,88%)]",
  "Шпонирование": "bg-[hsl(200,40%,85%)]",
  "Фасады": "bg-[hsl(140,30%,85%)]",
  "Фасады — фрезеровка": "bg-[hsl(140,30%,85%)]",
  "Готовые фасады (шпон)": "bg-[hsl(35,50%,88%)]",
  "Готовые фасады (крашеные)": "bg-[hsl(35,50%,88%)]",
  "Готовые фасады (крашеные + фреза)": "bg-[hsl(35,50%,88%)]",
  "Проектирование": "bg-[hsl(200,40%,85%)]",
};

export const OrderBlank = forwardRef<HTMLDivElement, OrderBlanksProps>(function OrderBlank({ order, priceList: priceListProp, editBlank, onSaved }, ref) {
  const effectivePriceList = priceListProp ?? PRICE_LIST;
  const effectiveCategories = [...new Set(effectivePriceList.map((i) => i.category))];

  const [lines, setLines] = useState<BlankLine[]>([]);
  const [manager, setManager] = useState("");
  const [plannedDate, setPlannedDate] = useState("");
  const [orderTitle, setOrderTitle] = useState(order.client_name);
  const [hasBasisModel, setHasBasisModel] = useState<"Нет" | "Да">("Нет");
  const [clientMaterial, setClientMaterial] = useState<"Нет" | "Да">("Нет");
  const [notes, setNotes] = useState("");
  const [saving, setSaving] = useState(false);

  // Filters
  const [search, setSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState<string>("all");
  const [showSelectedOnly, setShowSelectedOnly] = useState(false);

  useEffect(() => {
    if (editBlank) {
      setManager(editBlank.manager || "");
      setPlannedDate(editBlank.planned_date || "");
      setOrderTitle(editBlank.order_title || order.client_name);
      setHasBasisModel((editBlank.has_basis_model as "Нет" | "Да") || "Нет");
      setClientMaterial((editBlank.client_material as "Нет" | "Да") || "Нет");
      setNotes(editBlank.notes || "");
      const blankLines = Array.isArray(editBlank.lines) ? (editBlank.lines as any[]) : [];
      setLines(blankLines.map((l: any) => ({
        itemId: l.itemId,
        qty: l.qty || 1,
        customPrice: l.customPrice,
        discount: l.discount,
      })));
    }
  }, [editBlank]);

  const selectedIds = useMemo(() => new Set(lines.map(l => l.itemId)), [lines]);

  const filteredItems = useMemo(() => {
    let items = effectivePriceList;
    if (showSelectedOnly) {
      items = items.filter(i => selectedIds.has(i.id));
    }
    if (categoryFilter !== "all") {
      items = items.filter(i => i.category === categoryFilter);
    }
    if (search.trim()) {
      const q = search.trim().toLowerCase();
      items = items.filter(i => i.name.toLowerCase().includes(q) || i.category.toLowerCase().includes(q));
    }
    return items;
  }, [effectivePriceList, search, categoryFilter, showSelectedOnly, selectedIds]);

  const groupedFiltered = useMemo(() => {
    const cats = [...new Set(filteredItems.map(i => i.category))];
    return cats.map(cat => ({
      category: cat,
      items: filteredItems.filter(i => i.category === cat),
    }));
  }, [filteredItems]);

  const toggleItem = (itemId: string) => {
    setLines(prev => {
      if (prev.find(l => l.itemId === itemId)) {
        return prev.filter(l => l.itemId !== itemId);
      }
      return [...prev, { itemId, qty: 1 }];
    });
  };

  const getLine = (itemId: string) => lines.find(l => l.itemId === itemId);

  const updateLine = (itemId: string, update: Partial<BlankLine>) => {
    setLines(prev => prev.map(l => l.itemId === itemId ? { ...l, ...update } : l));
  };

  // Prices minus 16% NDS (base prices include NDS, we subtract it)
  const getEffectivePrice = (item: PriceItem, line?: BlankLine) => {
    const base = line?.customPrice ?? item.price;
    const withoutNds = Math.round(base / 1.16);
    const disc = line?.discount ?? 0;
    return Math.round(withoutNds * (1 - disc / 100));
  };

  const total = useMemo(() =>
    lines.reduce((sum, line) => {
      const item = effectivePriceList.find(i => i.id === line.itemId);
      if (!item) return sum;
      return sum + getEffectivePrice(item, line) * line.qty;
    }, 0),
    [lines, effectivePriceList]
  );
  const nds = useMemo(() => {
    return lines.reduce((sum, line) => {
      const item = effectivePriceList.find(i => i.id === line.itemId);
      if (!item) return sum;
      const base = line.customPrice ?? item.price;
      const ndsAmount = Math.round(base - base / 1.16);
      return sum + ndsAmount * line.qty;
    }, 0);
  }, [lines, effectivePriceList]);

  const orderTypeLabel: Record<string, string> = {
    new_order: "Корпусная мебель",
    facades_order: "Изготовление фасадов",
    veneer_order: "Шпонирование",
    reclamation: "Рекламация",
    small_order: "Мелкий заказ",
  };

  const saveToDatabase = async () => {
    setSaving(true);
    try {
      const blankNum = order.order_number;
      const payload = {
        order_id: order.id,
        blank_number: blankNum,
        manager,
        planned_date: plannedDate,
        order_title: orderTitle,
        has_basis_model: hasBasisModel,
        client_material: clientMaterial,
        notes,
        lines: lines as any,
        total,
        nds,
      };

      if (editBlank) {
        const { error } = await supabase.from("order_blanks").update(payload).eq("id", editBlank.id);
        if (error) throw error;
        toast.success(`Бланк услуг ID ${blankNum} обновлён`);
      } else {
        const { error } = await supabase.from("order_blanks" as any).insert(payload);
        if (error) throw error;
        toast.success(`Бланк услуг ID ${blankNum} сохранён в базу данных`);
      }
      onSaved?.();
    } catch (err: any) {
      console.error("Save blank error:", err);
      toast.error("Ошибка сохранения: " + err.message);
    } finally {
      setSaving(false);
    }
  };

  const downloadPdf = async () => {
    try {
      toast.info("Подготовка PDF...");
      await loadFonts();
      const logoData = await loadLogoBase64();

      const blankNum = order.order_number;
      const today = new Date().toLocaleDateString("ru-RU");
      const doc = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" });
      applyFonts(doc);

      const pageW = 210;
      const L = 15;
      const R = pageW - 15;
      const colW = R - L;

      // === HEADER ===
      const logoW = 62;
      const logoH = 20;
      const clipOffset = 4;
      const logoX = R - logoW + clipOffset;
      const logoY = 5;
      try {
        doc.saveGraphicsState();
        doc.setDrawColor(255, 255, 255);
        doc.setLineWidth(0);
        (doc as any).rect(logoX + clipOffset, logoY, logoW - clipOffset, logoH);
        (doc as any).clip();
        (doc as any).discardPath();
        doc.addImage(logoData, "PNG", logoX, logoY, logoW, logoH);
        doc.restoreGraphicsState();
        doc.setDrawColor(0);
      } catch { /* logo failed */ }

      doc.setFontSize(12);
      doc.setFont("Roboto", "bold");
      doc.text('ТОО "QazJihaz"', L, 14);
      doc.setFontSize(10);
      doc.text("БИН 250640007940", L, 20);
      doc.text("ул. Станиславского 43, Алматы, 050018", L, 26);
      doc.text("тел.: +7 700 023 8044  e-mail: info@qaz-jihaz.kz", L, 32);

      doc.setLineWidth(0.3);
      doc.setDrawColor(0);
      doc.line(L, 36, R, 36);

      let y = 42;

      const infoRow = (label: string, value: string, yy: number, labelBold = true, valueBold = false) => {
        doc.setFontSize(11);
        if (labelBold) doc.setFont("Roboto", "bold");
        else doc.setFont("Roboto", "normal");
        doc.text(label, L + 2, yy);
        doc.setFont("Roboto", valueBold ? "bold" : "normal");
        doc.setFontSize(10);
        doc.text(value || "—", L + 60, yy);
      };

      infoRow("Заказчик:", `${order.client_name}   тел.: ${order.client_phone}`, y, true, true);
      doc.setLineWidth(0.2);
      doc.setDrawColor(180);
      doc.line(L, y + 2, R, y + 2);
      y += 7;

      infoRow("Заказ принят менеджером:", manager || "—", y);
      y += 7;

      doc.setFontSize(11);
      doc.setFont("Roboto", "bold");
      doc.text("Тип заказа: " + (orderTypeLabel[order.order_type] ?? order.order_type), L + 2, y);
      doc.setFont("Roboto", "bold");
      doc.text("Плановая дата готовности:", R - 70, y);
      doc.setFont("Roboto", "normal");
      doc.text(plannedDate || "", R, y, { align: "right" });
      y += 7;

      doc.setFont("Roboto", "bold");
      doc.setFontSize(11);
      doc.text("Модель базис мебельщик клиента: " + hasBasisModel, L + 2, y);
      y += 6;
      doc.text("Материал заказчика: " + clientMaterial, L + 2, y);
      y += 3;

      doc.setLineWidth(0.5);
      doc.setDrawColor(0);
      doc.line(L, y, R, y);
      y += 8;

      doc.setFontSize(15);
      doc.setFont("Roboto", "bold");
      doc.text(`Бланк услуг ID ${blankNum} от ${today}`, L, y);
      y += 8;
      doc.setFontSize(12);
      doc.text(orderTitle, L, y);
      const nameW = doc.getTextWidth(orderTitle);
      doc.setLineWidth(0.3);
      doc.line(L, y + 1, L + nameW, y + 1);
      y += 10;

      // === TABLE ===
      const cols = [
        { x: L, w: 12, label: "№", align: "center" as const },
        { x: L + 12, w: 90, label: "Товары (работы, услуги)", align: "left" as const },
        { x: L + 102, w: 18, label: "Кол-во", align: "right" as const },
        { x: L + 120, w: 14, label: "Ед.", align: "left" as const },
        { x: L + 134, w: 23, label: "Цена", align: "right" as const },
        { x: L + 157, w: 23, label: "Сумма", align: "right" as const },
      ];
      const tableR = L + 180;
      const rowH = 7;

      doc.setFontSize(10);
      doc.setFont("Roboto", "bold");
      doc.setDrawColor(0);
      doc.setLineWidth(0.5);
      doc.line(L, y, tableR, y);
      const headerY = y + 5;
      cols.forEach((col) => {
        const tx = col.align === "right" ? col.x + col.w - 2 : col.align === "center" ? col.x + col.w / 2 : col.x + 2;
        doc.text(col.label, tx, headerY, { align: col.align === "center" ? "center" : col.align === "right" ? "right" : "left" });
      });
      doc.line(L, y, L, y + rowH);
      cols.forEach((col) => doc.line(col.x + col.w, y, col.x + col.w, y + rowH));
      doc.line(L, y + rowH, tableR, y + rowH);
      y += rowH;

      doc.setFont("Roboto", "bold");
      doc.setFontSize(10);
      lines.forEach((line, idx) => {
        const item = effectivePriceList.find((i) => i.id === line.itemId);
        if (!item) return;
        const effectiveP = getEffectivePrice(item, line);
        const rowTotal = effectiveP * line.qty;

        const nameLines = doc.splitTextToSize(item.name, cols[1].w - 4);
        const currentRowH = Math.max(rowH, nameLines.length * 4.5 + 3);

        if (y + currentRowH > 270) { doc.addPage(); applyFonts(doc); y = 20; }

        const textY = y + currentRowH / 2 + 1.5;
        doc.text(String(idx + 1), cols[0].x + cols[0].w / 2, textY, { align: "center" });
        doc.text(nameLines, cols[1].x + 2, y + 4.5);
        doc.text(String(line.qty), cols[2].x + cols[2].w - 2, textY, { align: "right" });
        doc.text(item.unit, cols[3].x + 2, textY);
        doc.text(fmtNum(effectiveP), cols[4].x + cols[4].w - 2, textY, { align: "right" });
        doc.text(fmtNum(rowTotal), cols[5].x + cols[5].w - 2, textY, { align: "right" });

        doc.line(L, y + currentRowH, tableR, y + currentRowH);
        doc.line(L, y, L, y + currentRowH);
        cols.forEach((col) => doc.line(col.x + col.w, y, col.x + col.w, y + currentRowH));

        y += currentRowH;
      });

      y += 10;
      if (y > 250) { doc.addPage(); applyFonts(doc); y = 20; }

      const totalsLabelX = R - 85;
      const totalsValX = R;

      doc.setFontSize(10);
      doc.setFont("Roboto", "bold");
      doc.text("Итого (без НДС):", totalsLabelX, y, { align: "right" });
      doc.text(`${fmtNum(total)} тенге`, totalsValX, y, { align: "right" });
      y += 6;
      doc.text("НДС 16% (вычтен):", totalsLabelX, y, { align: "right" });
      doc.text(`${fmtNum(nds)} тенге`, totalsValX, y, { align: "right" });
      y += 6;

      doc.setFont("Roboto", "bold");
      doc.text("Итого к оплате:", totalsLabelX, y, { align: "right" });
      doc.text(`${fmtNum(total + nds)} тенге`, totalsValX, y, { align: "right" });
      y += 12;

      doc.setFont("Roboto", "bold");
      doc.setFontSize(10);
      doc.text("Важные нюансы заказа:", L, y);
      y += 5;
      doc.setFont("Roboto", "normal");
      doc.setFontSize(8.5);
      const notesText = notes.trim() || "";
      if (notesText) {
        doc.text(doc.splitTextToSize(notesText, colW), L, y);
      }

      doc.setFontSize(7.5);
      doc.setFont("Roboto", "normal");
      doc.text(`Дата создания документа ${today}`, R, 287, { align: "right" });

      doc.save(`Бланк_услуг_ID${blankNum}_${order.client_name.replace(/\s+/g, "_")}.pdf`);
      toast.success("PDF скачан!");
    } catch (err: any) {
      console.error("PDF error:", err);
      toast.error("Ошибка генерации PDF: " + err.message);
    }
  };

  return (
    <div className="flex flex-col gap-3">
      {/* Meta fields */}
      <div className="grid grid-cols-2 gap-2">
        <div className="space-y-1">
          <Label className="text-xs">Менеджер</Label>
          <Input placeholder="Имя менеджера" value={manager} onChange={(e) => setManager(e.target.value)} className="h-7 text-xs" />
        </div>
        <div className="space-y-1">
          <Label className="text-xs">Плановая дата готовности</Label>
          <Input type="text" value={plannedDate} readOnly disabled
            className="h-7 text-xs bg-muted cursor-not-allowed" placeholder="Устанавливается автоматически" />
        </div>
        <div className="space-y-1">
          <Label className="text-xs">Название заказа</Label>
          <Input placeholder="Например: Гардероб" value={orderTitle} onChange={(e) => setOrderTitle(e.target.value)} className="h-7 text-xs" />
        </div>
        <div className="space-y-1">
          <Label className="text-xs">Базис / Материал заказчика</Label>
          <div className="flex gap-2">
            <select value={hasBasisModel} onChange={(e) => setHasBasisModel(e.target.value as "Нет" | "Да")}
              className="h-7 text-xs border rounded px-1 flex-1 bg-background">
              <option value="Нет">Базис: Нет</option>
              <option value="Да">Базис: Да</option>
            </select>
            <select value={clientMaterial} onChange={(e) => setClientMaterial(e.target.value as "Нет" | "Да")}
              className="h-7 text-xs border rounded px-1 flex-1 bg-background">
              <option value="Нет">Матер.: Нет</option>
              <option value="Да">Матер.: Да</option>
            </select>
          </div>
        </div>
      </div>

      {/* Filters bar */}
      <div className="flex items-center gap-2 flex-wrap">
        <div className="relative flex-1 min-w-[150px]">
          <Search className="absolute left-2 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
          <Input
            placeholder="Поиск услуги..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="h-7 text-xs pl-7"
          />
          {search && (
            <button onClick={() => setSearch("")} className="absolute right-2 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground">
              <X className="h-3 w-3" />
            </button>
          )}
        </div>
        <select
          value={categoryFilter}
          onChange={(e) => setCategoryFilter(e.target.value)}
          className="h-7 text-xs border rounded px-2 bg-background max-w-[180px]"
        >
          <option value="all">Все категории</option>
          {effectiveCategories.map(cat => (
            <option key={cat} value={cat}>{cat}</option>
          ))}
        </select>
        <Button
          size="sm"
          variant={showSelectedOnly ? "default" : "outline"}
          className="h-7 text-xs gap-1 px-2"
          onClick={() => setShowSelectedOnly(!showSelectedOnly)}
        >
          <Filter className="h-3 w-3" />
          Выбранные ({lines.length})
        </Button>
      </div>

      {/* Unified price list table with checkboxes */}
      <div className="border rounded-md overflow-hidden">
        {/* Table header */}
        <div
          className="grid bg-muted/50 border-b text-[10px] font-bold text-foreground sticky top-0 z-10"
          style={{ gridTemplateColumns: "28px 1fr 60px 50px 70px 50px 70px" }}
        >
          <div className="px-1 py-1.5 text-center">✓</div>
          <div className="px-2 py-1.5">Наименование услуги</div>
          <div className="px-1 py-1.5 text-center">Кол-во</div>
          <div className="px-1 py-1.5 text-center">Ед.</div>
          <div className="px-1 py-1.5 text-right">Цена, тг</div>
          <div className="px-1 py-1.5 text-center" title="Скидка %">
            <Percent className="h-3 w-3 mx-auto" />
          </div>
          <div className="px-1 py-1.5 text-right">Сумма</div>
        </div>

        {/* Scrollable body */}
        <div className="max-h-[400px] overflow-y-auto">
          {groupedFiltered.length === 0 && (
            <div className="px-3 py-6 text-xs text-muted-foreground text-center">
              <FileText className="h-4 w-4 mx-auto mb-1" />
              Ничего не найдено
            </div>
          )}
          {groupedFiltered.map((group) => (
            <div key={group.category}>
              {/* Category header */}
              <div className={`px-3 py-1.5 text-[11px] font-bold text-foreground border-b ${CATEGORY_COLORS[group.category] || "bg-muted/30"}`}>
                {group.category}
              </div>
              {/* Items */}
              {group.items.map((item, idx) => {
                const line = getLine(item.id);
                const isSelected = !!line;
                const effectiveP = getEffectivePrice(item, line);
                const rowSum = isSelected ? effectiveP * line!.qty : 0;

                return (
                  <div
                    key={item.id}
                    className={`grid items-center text-[11px] border-b transition-colors cursor-pointer ${
                      isSelected
                        ? "bg-primary/5 hover:bg-primary/10"
                        : idx % 2 === 0 ? "bg-background hover:bg-muted/20" : "bg-muted/10 hover:bg-muted/20"
                    }`}
                    style={{ gridTemplateColumns: "28px 1fr 60px 50px 70px 50px 70px" }}
                    onClick={() => !isSelected && toggleItem(item.id)}
                  >
                    {/* Checkbox */}
                    <div className="flex justify-center" onClick={(e) => e.stopPropagation()}>
                      <Checkbox
                        checked={isSelected}
                        onCheckedChange={() => toggleItem(item.id)}
                        className="h-3.5 w-3.5"
                      />
                    </div>
                    {/* Name */}
                    <div className="px-2 py-1 leading-snug">{item.name}</div>
                    {/* Qty */}
                    <div className="px-1 py-0.5" onClick={(e) => e.stopPropagation()}>
                      {isSelected ? (
                        <Input
                          type="number"
                          min={1}
                          value={line!.qty}
                          onChange={(e) => updateLine(item.id, { qty: Math.max(1, Number(e.target.value)) })}
                          className="h-6 text-xs text-center px-1 w-full"
                        />
                      ) : (
                        <span className="text-muted-foreground text-center block">—</span>
                      )}
                    </div>
                    {/* Unit */}
                    <div className="px-1 py-1 text-center text-muted-foreground">{item.unit}</div>
                    {/* Price (with NDS) */}
                    <div className="px-1 py-0.5 text-right" onClick={(e) => e.stopPropagation()}>
                      {isSelected ? (
                        <Input
                          type="number"
                          value={line!.customPrice ?? item.price}
                          onChange={(e) => updateLine(item.id, { customPrice: Number(e.target.value) || undefined })}
                          className="h-6 text-xs text-right px-1 w-full"
                        />
                      ) : (
                        <span className="tabular-nums">{Math.round(item.price / 1.16).toLocaleString("ru-RU")}</span>
                      )}
                    </div>
                    {/* Discount */}
                    <div className="px-1 py-0.5 text-center" onClick={(e) => e.stopPropagation()}>
                      {isSelected ? (
                        <Input
                          type="number"
                          min={0}
                          max={100}
                          value={line!.discount ?? 0}
                          onChange={(e) => updateLine(item.id, { discount: Math.min(100, Math.max(0, Number(e.target.value))) })}
                          className="h-6 text-xs text-center px-1 w-full"
                        />
                      ) : (
                        <span className="text-muted-foreground">—</span>
                      )}
                    </div>
                    {/* Sum */}
                    <div className="px-2 py-1 text-right font-mono font-medium tabular-nums">
                      {isSelected ? rowSum.toLocaleString("ru-RU") : "—"}
                    </div>
                  </div>
                );
              })}
            </div>
          ))}
        </div>
      </div>

      {/* Totals */}
      {lines.length > 0 && (
        <div className="border rounded-md overflow-hidden">
          <div className="space-y-0 divide-y">
            {[
              { label: "Итого (без НДС):", val: total, normal: true },
              { label: "НДС 16% (вычтен):", val: nds, normal: true },
              { label: "Итого к оплате:", val: total + nds, normal: false },
            ].map(({ label, val, normal }) => (
              <div key={label} className="flex justify-between items-center px-4 py-1.5 text-xs">
                <span className={normal ? "text-muted-foreground" : "font-bold"}>{label}</span>
                <span className={`tabular-nums ${normal ? "" : "font-bold text-sm"}`}>
                  {val.toLocaleString("ru-RU")} тг
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Notes */}
      <div className="space-y-1">
        <div className="flex items-center justify-between">
          <Label className="text-xs">Важные нюансы заказа</Label>
          {(() => {
            const specs = (order as any).specifications;
            if (!Array.isArray(specs) || specs.length === 0) return null;
            return (
              <Button
                variant="ghost"
                size="sm"
                className="h-6 text-xs text-primary"
                onClick={() => {
                  const specText = specs
                    .filter((s: any) => s.material || s.size || s.qty)
                    .map((s: any, i: number) => `${i + 1}. ${s.material || "—"} | ${s.size || "—"} | кол: ${s.qty || "—"}${s.note ? ` | ${s.note}` : ""}`)
                    .join("\n");
                  setNotes((prev) => prev ? `${prev}\n\n--- Спецификация ---\n${specText}` : `--- Спецификация ---\n${specText}`);
                }}
              >
                📋 Подтянуть спецификацию
              </Button>
            );
          })()}
        </div>
        <Textarea placeholder="Комментарии, особые условия..."
          value={notes} onChange={(e) => setNotes(e.target.value)}
          className="text-xs min-h-[48px] resize-none" />
      </div>

      {lines.length > 0 && (
        <div className="flex gap-2">
          <Button onClick={saveToDatabase} variant="secondary" className="gap-2 flex-1" disabled={saving}>
            <Save className="h-4 w-4" />
            {saving ? "Сохранение..." : "Сохранить в базу"}
          </Button>
          <Button onClick={downloadPdf} className="gap-2 flex-1">
            <Download className="h-4 w-4" />
            Скачать PDF
          </Button>
        </div>
      )}
    </div>
  );
});

function fmtNum(n: number): string {
  return n.toLocaleString("ru-RU", { minimumFractionDigits: 0 });
}
