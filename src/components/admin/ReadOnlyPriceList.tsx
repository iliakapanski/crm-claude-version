import { useState } from "react";
import { PRICE_LIST, CATEGORIES } from "@/lib/priceList";
import { ChevronDown, ChevronUp, FileText, Download } from "lucide-react";
import { Button } from "@/components/ui/button";
import { jsPDF } from "jspdf";
import { loadFonts, applyFonts, loadLogoBase64 } from "@/lib/pdfFonts";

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

const PDF_CAT_COLORS: Record<string, [number, number, number]> = {
  "Распил листами": [190, 215, 230],
  "Кромление": [190, 215, 230],
  "Пазы": [190, 215, 230],
  "Присадка отверстий": [190, 215, 230],
  "Распил деталями": [190, 215, 230],
  "Прочие услуги": [235, 225, 195],
  "Шпонирование": [190, 215, 230],
  "Фасады": [195, 225, 200],
  "Фасады — фрезеровка": [195, 225, 200],
  "Готовые фасады (шпон)": [230, 215, 190],
  "Готовые фасады (крашеные)": [230, 215, 190],
  "Готовые фасады (крашеные + фреза)": [230, 215, 190],
  "Проектирование": [190, 215, 230],
};

async function downloadPriceListPdf() {
  await loadFonts();
  const doc = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" });
  applyFonts(doc);

  const pw = doc.internal.pageSize.getWidth();
  const margin = 12;
  const colName = margin;
  const colUnit = pw - margin - 55;
  const colPrice = pw - margin - 5;
  const rowH = 5.5;
  let y = 12;

  // Logo & header
  try {
    const logo = await loadLogoBase64();
    doc.addImage(logo, "PNG", pw / 2 - 15, y, 30, 12);
    y += 15;
  } catch { y += 2; }

  doc.setFontSize(7);
  doc.setFont("Roboto", "normal");
  doc.setTextColor(120);
  doc.text("г. Алматы, ул. Стоковская 43.", pw / 2, y, { align: "center" });
  y += 4;
  doc.setFontSize(10);
  doc.setFont("Roboto", "bold");
  doc.setTextColor(0);
  doc.text("Основные услуги для рабочего подряда", pw / 2, y, { align: "center" });
  y += 7;

  // Table header
  doc.setFillColor(230, 230, 230);
  doc.rect(margin, y - 4, pw - margin * 2, rowH + 1, "F");
  doc.setFontSize(7);
  doc.setFont("Roboto", "bold");
  doc.text("Наименование услуги", colName + 2, y);
  doc.text("Ед. изм.", colUnit, y);
  doc.text("Цена, тг", colPrice, y, { align: "right" });
  y += rowH + 1;

  const grouped = CATEGORIES.map((cat) => ({
    category: cat,
    items: PRICE_LIST.filter((p) => p.category === cat),
  }));

  for (const group of grouped) {
    // Check page break
    if (y + rowH * (group.items.length + 2) > doc.internal.pageSize.getHeight() - 10) {
      doc.addPage();
      y = 12;
    }

    // Category header
    const catColor = PDF_CAT_COLORS[group.category] || [220, 220, 220];
    doc.setFillColor(catColor[0], catColor[1], catColor[2]);
    doc.rect(margin, y - 3.5, pw - margin * 2, rowH, "F");
    doc.setFont("Roboto", "bold");
    doc.setFontSize(7.5);
    doc.setTextColor(0);
    doc.text(group.category, colName + 2, y);
    y += rowH;

    // Items
    doc.setFont("Roboto", "normal");
    doc.setFontSize(7);
    group.items.forEach((item, idx) => {
      if (y > doc.internal.pageSize.getHeight() - 10) {
        doc.addPage();
        y = 12;
      }
      if (idx % 2 === 1) {
        doc.setFillColor(245, 245, 245);
        doc.rect(margin, y - 3.5, pw - margin * 2, rowH, "F");
      }
      doc.setTextColor(30);
      doc.text(item.name, colName + 2, y);
      doc.setTextColor(120);
      doc.text(item.unit, colUnit, y);
      doc.setTextColor(0);
      doc.text(item.price.toLocaleString("ru-RU"), colPrice, y, { align: "right" });
      y += rowH;
    });
  }

  doc.save("QazJihaz_Прайс-лист.pdf");
}

export function ReadOnlyPriceList() {
  const [open, setOpen] = useState(false);
  const [downloading, setDownloading] = useState(false);

  const grouped = CATEGORIES.map((cat) => ({
    category: cat,
    items: PRICE_LIST.filter((p) => p.category === cat),
  }));

  const handleDownload = async () => {
    setDownloading(true);
    try {
      await downloadPriceListPdf();
    } finally {
      setDownloading(false);
    }
  };

  return (
    <div className="border rounded-lg overflow-hidden">
      <button
        onClick={() => setOpen((o) => !o)}
        className="w-full flex items-center gap-2 px-3 py-2 bg-muted/40 hover:bg-muted/60 transition-colors text-left"
      >
        <FileText className="h-4 w-4 text-primary" />
        <span className="text-xs font-semibold flex-1">Прайс-лист</span>
        {open ? (
          <ChevronUp className="h-3.5 w-3.5 text-muted-foreground" />
        ) : (
          <ChevronDown className="h-3.5 w-3.5 text-muted-foreground" />
        )}
      </button>

      {open && (
        <div className="border-t overflow-y-auto max-h-[520px]">
          {/* Header + download */}
          <div className="flex items-center justify-between px-3 py-2 border-b bg-muted/20">
            <div className="text-center flex-1">
              <p className="text-[10px] text-muted-foreground">г. Алматы</p>
              <p className="text-xs font-bold">Основные услуги для рабочего подряда</p>
            </div>
            <Button
              variant="outline"
              size="sm"
              className="h-7 text-xs gap-1 shrink-0"
              onClick={handleDownload}
              disabled={downloading}
            >
              <Download className="h-3.5 w-3.5" />
              {downloading ? "..." : "PDF"}
            </Button>
          </div>

          {/* Table header */}
          <div
            className="grid bg-muted/50 border-b text-[10px] font-bold text-foreground sticky top-0 z-10"
            style={{ gridTemplateColumns: "1fr 60px 80px" }}
          >
            <div className="px-3 py-1.5">Наименование услуги</div>
            <div className="px-2 py-1.5 text-center">Ед. изм.</div>
            <div className="px-2 py-1.5 text-right">Цена, тг</div>
          </div>

          {grouped.map((group) => (
            <div key={group.category}>
              <div
                className={`px-3 py-1.5 text-[11px] font-bold text-foreground border-b ${
                  CATEGORY_COLORS[group.category] || "bg-muted/30"
                }`}
              >
                {group.category}
              </div>
              {group.items.map((item, idx) => (
                <div
                  key={item.id}
                  className={`grid items-center text-[11px] border-b ${
                    idx % 2 === 0 ? "bg-background" : "bg-muted/15"
                  }`}
                  style={{ gridTemplateColumns: "1fr 60px 80px" }}
                >
                  <div className="px-3 py-1">{item.name}</div>
                  <div className="px-2 py-1 text-center text-muted-foreground">
                    {item.unit}
                  </div>
                  <div className="px-2 py-1 text-right font-mono font-medium">
                    {item.price.toLocaleString("ru-RU")}
                  </div>
                </div>
              ))}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export { downloadPriceListPdf };
