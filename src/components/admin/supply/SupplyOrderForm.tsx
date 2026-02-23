import { useState, useEffect, useRef } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Checkbox } from "@/components/ui/checkbox";
import { Download, Plus, Trash2, Search, ShoppingCart } from "lucide-react";
import { toast } from "@/hooks/use-toast";
import { jsPDF } from "jspdf";
import { loadFonts, applyFonts, loadLogoBase64 } from "@/lib/pdfFonts";
import type { Tables } from "@/integrations/supabase/types";

type Order = Tables<"orders">;

interface Supplier {
  id: string;
  name: string;
}

interface SupplierPrice {
  id: string;
  material_name: string;
  price: number;
  unit: string;
  currency: string;
}

interface PurchaseLine {
  material: string;
  qty: string;
  unit: string;
  price: string;
}

interface SupplyOrderFormProps {
  orders: Order[];
}

export function SupplyOrderForm({ orders }: SupplyOrderFormProps) {
  const [suppliers, setSuppliers] = useState<Supplier[]>([]);
  const [selectedSupplier, setSelectedSupplier] = useState("");
  const [selectedOrder, setSelectedOrder] = useState("");
  const [lines, setLines] = useState<PurchaseLine[]>([{ material: "", qty: "", unit: "шт", price: "" }]);
  const [notes, setNotes] = useState("");

  // Material picker state
  const [pickerOpen, setPickerOpen] = useState(false);
  const [supplierPrices, setSupplierPrices] = useState<SupplierPrice[]>([]);
  const [pickerSearch, setPickerSearch] = useState("");
  const [pickerSelected, setPickerSelected] = useState<Set<string>>(new Set());

  // Resizable material column
  const [materialColWidth, setMaterialColWidth] = useState(280);
  const [rowHeight, setRowHeight] = useState(32);
  const resizingCol = useRef(false);
  const resizingRow = useRef(false);
  const startX = useRef(0);
  const startY = useRef(0);
  const startW = useRef(0);
  const startH = useRef(0);

  useEffect(() => {
    supabase.from("suppliers").select("id, name").order("name").then(({ data }) => setSuppliers((data as Supplier[]) || []));
  }, []);

  // Load supplier prices when supplier changes
  useEffect(() => {
    if (!selectedSupplier) { setSupplierPrices([]); return; }
    supabase.from("supplier_prices").select("id, material_name, price, unit, currency")
      .eq("supplier_id", selectedSupplier)
      .order("material_name")
      .then(({ data }) => setSupplierPrices((data as SupplierPrice[]) || []));
  }, [selectedSupplier]);

  // Auto-fill prices from supplier_prices when supplier changes
  useEffect(() => {
    if (!selectedSupplier || supplierPrices.length === 0) return;
    setLines(prev => prev.map(l => {
      if (!l.material.trim() || l.price) return l;
      const match = supplierPrices.find(p =>
        l.material.toLowerCase().includes(p.material_name.toLowerCase().split(" ")[0]) ||
        p.material_name.toLowerCase().includes(l.material.toLowerCase().split(" ")[0])
      );
      if (match) return { ...l, price: String(match.price), unit: match.unit || l.unit };
      return l;
    }));
  }, [selectedSupplier, supplierPrices]);

  const supplyOrders = orders.filter(o => o.status === "supply" || o.status === "constructor" || o.status === "production");

  const addLine = () => setLines(p => [...p, { material: "", qty: "", unit: "шт", price: "" }]);
  const removeLine = (i: number) => setLines(p => p.filter((_, idx) => idx !== i));
  const updateLine = (i: number, field: keyof PurchaseLine, val: string) =>
    setLines(p => p.map((l, idx) => idx === i ? { ...l, [field]: val } : l));

  const total = lines.reduce((s, l) => s + (parseFloat(l.qty) || 0) * (parseFloat(l.price) || 0), 0);

  // Material picker handlers
  const togglePickerItem = (id: string) => {
    setPickerSelected(prev => {
      const next = new Set(prev);
      next.has(id) ? next.delete(id) : next.add(id);
      return next;
    });
  };

  const addSelectedMaterials = () => {
    const selected = supplierPrices.filter(p => pickerSelected.has(p.id));
    if (selected.length === 0) return;
    const newLines: PurchaseLine[] = selected.map(p => ({
      material: p.material_name,
      qty: "1",
      unit: p.unit,
      price: String(p.price),
    }));
    // Remove empty lines, then add new ones
    setLines(prev => {
      const nonEmpty = prev.filter(l => l.material.trim());
      return [...nonEmpty, ...newLines];
    });
    setPickerSelected(new Set());
    setPickerOpen(false);
    toast({ title: `Добавлено ${selected.length} позиций из прайса` });
  };

  const filteredPrices = supplierPrices.filter(p =>
    !pickerSearch.trim() || p.material_name.toLowerCase().includes(pickerSearch.toLowerCase())
  );

  // Column resize handlers
  const onColResizeStart = (e: React.MouseEvent) => {
    e.preventDefault();
    resizingCol.current = true;
    startX.current = e.clientX;
    startW.current = materialColWidth;
    const onMove = (ev: MouseEvent) => {
      if (!resizingCol.current) return;
      setMaterialColWidth(Math.max(120, startW.current + ev.clientX - startX.current));
    };
    const onUp = () => { resizingCol.current = false; window.removeEventListener("mousemove", onMove); window.removeEventListener("mouseup", onUp); };
    window.addEventListener("mousemove", onMove);
    window.addEventListener("mouseup", onUp);
  };

  const onRowResizeStart = (e: React.MouseEvent) => {
    e.preventDefault();
    resizingRow.current = true;
    startY.current = e.clientY;
    startH.current = rowHeight;
    const onMove = (ev: MouseEvent) => {
      if (!resizingRow.current) return;
      setRowHeight(Math.max(28, Math.min(80, startH.current + ev.clientY - startY.current)));
    };
    const onUp = () => { resizingRow.current = false; window.removeEventListener("mousemove", onMove); window.removeEventListener("mouseup", onUp); };
    window.addEventListener("mousemove", onMove);
    window.addEventListener("mouseup", onUp);
  };

  const generatePdf = async () => {
    const supplier = suppliers.find(s => s.id === selectedSupplier);
    if (!supplier) { toast({ title: "Выберите поставщика", variant: "destructive" }); return; }
    const validLines = lines.filter(l => l.material.trim());
    if (validLines.length === 0) { toast({ title: "Добавьте материалы", variant: "destructive" }); return; }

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
      doc.text("Заявка на закупку материалов", L, y); y += 8;
      doc.setFontSize(10); doc.setFont("Roboto", "normal");
      doc.text(`Дата: ${today}`, L, y);
      doc.text(`Поставщик: ${supplier.name}`, L + 60, y); y += 6;
      if (selectedOrder) {
        const ord = orders.find(o => o.id === selectedOrder);
        if (ord) { doc.text(`Заказ: ID${ord.order_number} — ${ord.client_name}`, L, y); y += 6; }
      }
      if (notes.trim()) { doc.text(`Примечание: ${notes}`, L, y); y += 6; }
      y += 4;

      // Table
      const cols = [
        { x: L, w: 10, label: "№" },
        { x: L + 10, w: 80, label: "Материал" },
        { x: L + 90, w: 20, label: "Ед." },
        { x: L + 110, w: 25, label: "Кол-во" },
        { x: L + 135, w: 25, label: "Цена" },
        { x: L + 160, w: 30, label: "Сумма" },
      ];
      const tableR = L + 190; const rowH = 7;
      doc.setFont("Roboto", "bold"); doc.setFontSize(9);
      doc.line(L, y, tableR, y);
      cols.forEach(c => doc.text(c.label, c.x + 2, y + 5));
      doc.line(L, y, L, y + rowH); cols.forEach(c => doc.line(c.x + c.w, y, c.x + c.w, y + rowH));
      doc.line(L, y + rowH, tableR, y + rowH); y += rowH;

      doc.setFont("Roboto", "normal");
      validLines.forEach((l, i) => {
        if (y + rowH > 270) { doc.addPage(); applyFonts(doc); y = 20; }
        const tY = y + 5;
        const sum = (parseFloat(l.qty) || 0) * (parseFloat(l.price) || 0);
        doc.text(String(i + 1), cols[0].x + 2, tY);
        doc.text(doc.splitTextToSize(l.material, 76)[0] || "", cols[1].x + 2, tY);
        doc.text(l.unit, cols[2].x + 2, tY);
        doc.text(l.qty || "0", cols[3].x + 2, tY);
        doc.text(l.price || "0", cols[4].x + 2, tY);
        doc.text(sum.toLocaleString("ru-RU"), cols[5].x + 2, tY);
        doc.line(L, y + rowH, tableR, y + rowH);
        doc.line(L, y, L, y + rowH); cols.forEach(c => doc.line(c.x + c.w, y, c.x + c.w, y + rowH));
        y += rowH;
      });

      y += 4; doc.setFont("Roboto", "bold");
      doc.text(`Итого: ${total.toLocaleString("ru-RU")} KZT`, R - 5, y, { align: "right" });
      y += 15;
      doc.setFont("Roboto", "normal"); doc.setFontSize(9);
      doc.text("Заказчик: _________________________", L, y);
      doc.text("Снабженец: _________________________", L + 100, y);

      doc.save(`Заявка_${supplier.name.replace(/\s+/g, "_")}_${today.replace(/\./g, "-")}.pdf`);
      toast({ title: "PDF сформирован!" });
    } catch (err: any) {
      toast({ title: "Ошибка PDF", description: err.message, variant: "destructive" });
    }
  };

  // Import materials from order's supply_materials
  const importFromOrder = async () => {
    if (!selectedOrder) return;
    const { data } = await supabase.from("supply_materials").select("*").eq("order_id", selectedOrder);
    if (!data || data.length === 0) { toast({ title: "Нет материалов в заказе", variant: "destructive" }); return; }
    const newLines = data.map(m => ({
      material: m.material_name,
      qty: String(m.qty_required),
      unit: m.unit,
      price: "",
    }));
    setLines(newLines);
    toast({ title: `Импортировано ${newLines.length} позиций` });
  };

  return (
    <div className="space-y-4">
      <Card>
        <CardContent className="pt-4 space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-medium text-muted-foreground mb-1 block">Поставщик *</label>
              <select value={selectedSupplier} onChange={e => setSelectedSupplier(e.target.value)}
                className="w-full h-10 rounded-md border border-input bg-background px-3 text-sm">
                <option value="">— Выберите поставщика —</option>
                {suppliers.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
              </select>
            </div>
            <div>
              <label className="text-xs font-medium text-muted-foreground mb-1 block">Привязать к заказу</label>
              <div className="flex gap-2">
                <select value={selectedOrder} onChange={e => setSelectedOrder(e.target.value)}
                  className="flex-1 h-10 rounded-md border border-input bg-background px-3 text-sm">
                  <option value="">— Без привязки —</option>
                  {supplyOrders.map(o => <option key={o.id} value={o.id}>ID{o.order_number} — {o.client_name}</option>)}
                </select>
                {selectedOrder && (
                  <Button variant="outline" size="sm" className="h-10" onClick={importFromOrder}>📋 Импорт</Button>
                )}
              </div>
            </div>
          </div>

          {/* Materials section */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <label className="text-xs font-medium text-muted-foreground">Материалы</label>
              <div className="flex items-center gap-2">
                {/* Resize hint */}
                <span className="text-[10px] text-muted-foreground/60">Потяните границы заголовков для изменения размера</span>
                {selectedSupplier && (
                  <Dialog open={pickerOpen} onOpenChange={setPickerOpen}>
                    <DialogTrigger asChild>
                      <Button variant="outline" size="sm" className="h-7 text-xs gap-1">
                        <ShoppingCart className="h-3 w-3" /> Из прайса ({supplierPrices.length})
                      </Button>
                    </DialogTrigger>
                    <DialogContent className="max-w-lg max-h-[80vh] flex flex-col">
                      <DialogHeader>
                        <DialogTitle className="text-sm">Выбор из прайса поставщика</DialogTitle>
                      </DialogHeader>
                      <div className="relative">
                        <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
                        <Input
                          value={pickerSearch}
                          onChange={e => setPickerSearch(e.target.value)}
                          placeholder="Поиск материала..."
                          className="pl-8 h-8 text-xs"
                        />
                      </div>
                      <div className="flex-1 overflow-y-auto border rounded-md divide-y max-h-[50vh]">
                        {filteredPrices.length === 0 ? (
                          <div className="text-center py-8 text-muted-foreground text-xs">
                            {supplierPrices.length === 0 ? "Прайс поставщика пуст" : "Ничего не найдено"}
                          </div>
                        ) : (
                          filteredPrices.map(p => (
                            <label
                              key={p.id}
                              className="flex items-center gap-3 px-3 py-2 hover:bg-muted/50 cursor-pointer transition-colors"
                            >
                              <Checkbox
                                checked={pickerSelected.has(p.id)}
                                onCheckedChange={() => togglePickerItem(p.id)}
                              />
                              <span className="flex-1 text-xs font-medium truncate">{p.material_name}</span>
                              <span className="text-xs text-muted-foreground">{p.unit}</span>
                              <span className="text-xs font-mono font-semibold">
                                {p.price.toLocaleString("ru-RU")} {p.currency}
                              </span>
                            </label>
                          ))
                        )}
                      </div>
                      {pickerSelected.size > 0 && (
                        <Button onClick={addSelectedMaterials} size="sm" className="w-full">
                          Добавить выбранные ({pickerSelected.size})
                        </Button>
                      )}
                    </DialogContent>
                  </Dialog>
                )}
              </div>
            </div>

            {/* Table header with resize handles */}
            <div className="flex items-center gap-1.5 mb-1 text-[10px] font-semibold text-muted-foreground uppercase tracking-wider">
              <div className="relative" style={{ width: materialColWidth }}>
                Материал
                <div
                  className="absolute right-0 top-0 bottom-0 w-1.5 cursor-col-resize hover:bg-primary/30 rounded"
                  onMouseDown={onColResizeStart}
                  title="Изменить ширину"
                />
              </div>
              <div className="w-[60px]">Ед.</div>
              <div className="w-[70px]">Кол-во</div>
              <div className="w-[70px] relative">
                Цена
                <div
                  className="absolute right-0 top-0 bottom-0 w-1.5 cursor-row-resize hover:bg-primary/30 rounded"
                  onMouseDown={onRowResizeStart}
                  title="Изменить высоту строк"
                />
              </div>
              <div className="w-[28px]" />
            </div>

            <div className="space-y-1.5">
              {lines.map((l, i) => (
                <div key={i} className="flex gap-1.5 items-center">
                  <Input
                    value={l.material}
                    onChange={e => updateLine(i, "material", e.target.value)}
                    placeholder="Название"
                    className="text-xs"
                    style={{ width: materialColWidth, height: rowHeight }}
                  />
                  <Input value={l.unit} onChange={e => updateLine(i, "unit", e.target.value)} placeholder="шт" className="w-[60px] text-xs" style={{ height: rowHeight }} />
                  <Input value={l.qty} onChange={e => updateLine(i, "qty", e.target.value)} placeholder="Кол-во" type="number" className="w-[70px] text-xs" style={{ height: rowHeight }} />
                  <Input value={l.price} onChange={e => updateLine(i, "price", e.target.value)} placeholder="Цена" type="number" className="w-[70px] text-xs" style={{ height: rowHeight }} />
                  <button onClick={() => removeLine(i)} className="text-muted-foreground hover:text-destructive p-1"><Trash2 className="h-3 w-3" /></button>
                </div>
              ))}
            </div>
            <Button variant="ghost" size="sm" onClick={addLine} className="mt-2 text-xs">
              <Plus className="mr-1 h-3 w-3" /> Добавить строку
            </Button>
          </div>

          {total > 0 && (
            <div className="text-right">
              <Badge variant="outline" className="text-sm font-mono">Итого: {total.toLocaleString("ru-RU")} KZT</Badge>
            </div>
          )}

          <Input value={notes} onChange={e => setNotes(e.target.value)} placeholder="Примечание к заявке..." className="text-sm" />

          <Button onClick={generatePdf} disabled={!selectedSupplier || lines.every(l => !l.material.trim())}>
            <Download className="mr-2 h-4 w-4" /> Сформировать заявку PDF
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}
