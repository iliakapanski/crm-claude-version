import { useState, forwardRef } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { FileText, Download, ChevronDown, ChevronUp, X } from "lucide-react";
import { jsPDF } from "jspdf";
import { loadFonts, applyFonts, loadLogoBase64 } from "@/lib/pdfFonts";
import { toast } from "sonner";
import type { Tables } from "@/integrations/supabase/types";
import { OrderBlank } from "@/components/admin/OrderBlank";
import { MaterialBlank } from "@/components/admin/MaterialBlank";

type Order = Tables<"orders">;

const DOCUMENT_TYPES = [
  { id: "blank", label: "Бланк услуг", icon: "📋" },
  { id: "materials", label: "Бланк материалов", icon: "🧱" },
  { id: "act", label: "Акт (Казахстан)", icon: "📄" },
  { id: "invoice", label: "Счёт (Казахстан)", icon: "💰" },
  { id: "proxy", label: "Доверенность (Казахстан)", icon: "📝" },
  { id: "factura", label: "Счёт-фактура (Казахстан)", icon: "🧾" },
  { id: "waybill", label: "Накладная (Казахстан)", icon: "🚚" },
  { id: "commercial", label: "Коммерческое предложение (Казахстан)", icon: "💼" },
] as const;

type DocType = typeof DOCUMENT_TYPES[number]["id"];

interface DocumentGeneratorProps {
  order: Order;
}

// Helper for PDF header
async function addPdfHeader(doc: jsPDF, L: number, R: number) {
  const logoData = await loadLogoBase64();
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
}

function fmtNum(n: number) {
  return n.toLocaleString("ru-RU", { minimumFractionDigits: 0, maximumFractionDigits: 2 });
}

export const DocumentGenerator = forwardRef<HTMLDivElement, DocumentGeneratorProps>(function DocumentGenerator({ order }, ref) {
  const [expanded, setExpanded] = useState(false);
  const [activeDoc, setActiveDoc] = useState<DocType | null>(null);

  // Shared form fields for non-blank docs
  const [docNumber, setDocNumber] = useState(String(order.order_number));
  const [docDate, setDocDate] = useState(new Date().toLocaleDateString("ru-RU"));
  const [amount, setAmount] = useState("");
  const [description, setDescription] = useState("");
  const [proxyPerson, setProxyPerson] = useState("");
  const [proxyPassport, setProxyPassport] = useState("");
  const [items, setItems] = useState<{ name: string; qty: string; unit: string; price: string }[]>([
    { name: "", qty: "1", unit: "шт", price: "" },
  ]);

  const addItem = () => setItems(prev => [...prev, { name: "", qty: "1", unit: "шт", price: "" }]);
  const removeItem = (i: number) => setItems(prev => prev.filter((_, idx) => idx !== i));
  const updateItem = (i: number, field: string, value: string) => {
    setItems(prev => prev.map((item, idx) => idx === i ? { ...item, [field]: value } : item));
  };

  const totalAmount = items.reduce((s, it) => s + (parseFloat(it.price) || 0) * (parseFloat(it.qty) || 0), 0);
  const nds = Math.round(totalAmount * 0.16 * 100) / 100;

  const generatePdf = async (type: DocType) => {
    toast.info("Подготовка PDF...");
    await loadFonts();
    const doc = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" });
    applyFonts(doc);
    const L = 15, R = 195;
    await addPdfHeader(doc, L, R);

    let y = 42;
    const today = docDate;
    const num = docNumber || String(order.order_number);

    const orderTypeLabel: Record<string, string> = {
      new_order: "Корпусная мебель", facades_order: "Изготовление фасадов",
      veneer_order: "Шпонирование", reclamation: "Рекламация", small_order: "Мелкий заказ",
    };

    // Client info block
    const clientBlock = () => {
      doc.setFontSize(10);
      doc.setFont("Roboto", "bold");
      doc.text("Заказчик:", L, y);
      doc.setFont("Roboto", "normal");
      doc.text(`${order.client_name}   тел.: ${order.client_phone}`, L + 25, y);
      if (order.client_email) {
        y += 5;
        doc.text(`email: ${order.client_email}`, L + 25, y);
      }
      y += 8;
    };

    // Items table
    const drawItemsTable = () => {
      const cols = [
        { x: L, w: 10, label: "№" },
        { x: L + 10, w: 80, label: "Наименование" },
        { x: L + 90, w: 15, label: "Кол-во" },
        { x: L + 105, w: 15, label: "Ед." },
        { x: L + 120, w: 25, label: "Цена" },
        { x: L + 145, w: 35, label: "Сумма" },
      ];
      const tableR = L + 180;
      const rowH = 7;

      doc.setFontSize(9);
      doc.setFont("Roboto", "bold");
      doc.setLineWidth(0.4);
      doc.line(L, y, tableR, y);
      cols.forEach(c => doc.text(c.label, c.x + 2, y + 5));
      doc.line(L, y, L, y + rowH);
      cols.forEach(c => doc.line(c.x + c.w, y, c.x + c.w, y + rowH));
      doc.line(L, y + rowH, tableR, y + rowH);
      y += rowH;

      doc.setFont("Roboto", "normal");
      items.forEach((it, idx) => {
        if (!it.name) return;
        const qty = parseFloat(it.qty) || 0;
        const price = parseFloat(it.price) || 0;
        const sum = qty * price;
        doc.text(String(idx + 1), L + 2, y + 5);
        doc.text(it.name, L + 12, y + 5);
        doc.text(String(qty), L + 92, y + 5);
        doc.text(it.unit, L + 107, y + 5);
        doc.text(fmtNum(price), L + 122, y + 5);
        doc.text(fmtNum(sum), L + 147, y + 5);
        doc.line(L, y + rowH, tableR, y + rowH);
        doc.line(L, y, L, y + rowH);
        cols.forEach(c => doc.line(c.x + c.w, y, c.x + c.w, y + rowH));
        y += rowH;
      });
      y += 5;

      doc.setFont("Roboto", "bold");
      doc.text(`Итого: ${fmtNum(totalAmount)} тенге`, R, y, { align: "right" });
      y += 5;
      doc.text(`В т.ч. НДС 16%: ${fmtNum(nds)} тенге`, R, y, { align: "right" });
      y += 5;
      doc.text(`Всего к оплате: ${fmtNum(totalAmount)} тенге`, R, y, { align: "right" });
      y += 10;
    };

    // Signatures block
    const signatures = () => {
      doc.setFont("Roboto", "bold");
      doc.setFontSize(10);
      doc.text("Исполнитель: ________________", L, y);
      doc.text("Заказчик: ________________", R - 60, y);
      y += 8;
      doc.setFont("Roboto", "normal");
      doc.setFontSize(8);
      doc.text('ТОО "QazJihaz"', L, y);
      doc.text(order.client_name, R - 60, y);
    };

    switch (type) {
      case "act": {
        doc.setFontSize(14);
        doc.setFont("Roboto", "bold");
        doc.text(`Акт выполненных работ ID ${num} от ${today}`, L, y);
        y += 10;
        clientBlock();
        doc.setFont("Roboto", "normal");
        doc.setFontSize(10);
        doc.text(`Тип работ: ${orderTypeLabel[order.order_type] || order.order_type}`, L, y);
        y += 8;
        drawItemsTable();
        doc.setFont("Roboto", "normal");
        doc.setFontSize(9);
        const actNote = "Вышеперечисленные работы выполнены полностью и в срок. Заказчик претензий по объёму, качеству и срокам оказания услуг не имеет.";
        doc.text(doc.splitTextToSize(actNote, R - L), L, y);
        y += 15;
        signatures();
        break;
      }
      case "invoice": {
        doc.setFontSize(14);
        doc.setFont("Roboto", "bold");
        doc.text(`Счёт на оплату ID ${num} от ${today}`, L, y);
        y += 10;
        clientBlock();
        drawItemsTable();
        doc.setFont("Roboto", "normal");
        doc.setFontSize(9);
        doc.text("Оплата данного счёта означает согласие с условиями поставки товара/оказания услуг.", L, y);
        y += 5;
        doc.text("Счёт действителен в течение 5 (пяти) банковских дней.", L, y);
        y += 10;
        doc.setFont("Roboto", "bold");
        doc.text("Руководитель: ________________", L, y);
        doc.text("Бухгалтер: ________________", R - 60, y);
        break;
      }
      case "proxy": {
        doc.setFontSize(14);
        doc.setFont("Roboto", "bold");
        doc.text(`Доверенность ID ${num} от ${today}`, L, y);
        y += 10;
        doc.setFont("Roboto", "normal");
        doc.setFontSize(10);
        const proxyText = `ТОО "QazJihaz", БИН 250640007940, в лице директора, доверяет гражданину(ке) ${proxyPerson || "___________________"}, паспорт/удостоверение ${proxyPassport || "___________________"}, получить от ${order.client_name} следующие товарно-материальные ценности:`;
        doc.text(doc.splitTextToSize(proxyText, R - L), L, y);
        y += 25;
        drawItemsTable();
        doc.setFont("Roboto", "normal");
        doc.setFontSize(9);
        doc.text("Доверенность действительна до «____» _____________ 20___ г.", L, y);
        y += 10;
        doc.setFont("Roboto", "bold");
        doc.text("Руководитель: ________________", L, y);
        y += 6;
        doc.text("Подпись доверенного лица: ________________", L, y);
        break;
      }
      case "factura": {
        doc.setFontSize(14);
        doc.setFont("Roboto", "bold");
        doc.text(`Счёт-фактура ID ${num} от ${today}`, L, y);
        y += 10;
        doc.setFontSize(10);
        doc.text("Поставщик: ТОО \"QazJihaz\", БИН 250640007940", L, y);
        y += 5;
        doc.text(`Покупатель: ${order.client_name}, тел.: ${order.client_phone}`, L, y);
        y += 8;
        drawItemsTable();
        doc.setFont("Roboto", "bold");
        doc.text("Руководитель: ________________", L, y);
        doc.text("Гл. бухгалтер: ________________", R - 60, y);
        break;
      }
      case "waybill": {
        doc.setFontSize(14);
        doc.setFont("Roboto", "bold");
        doc.text(`Накладная ID ${num} от ${today}`, L, y);
        y += 10;
        doc.setFontSize(10);
        doc.text(`Отправитель: ТОО "QazJihaz"`, L, y); y += 5;
        doc.text(`Получатель: ${order.client_name}, тел.: ${order.client_phone}`, L, y); y += 5;
        doc.setFont("Roboto", "normal");
        doc.text(`Основание: Заказ ID ${order.order_number} — ${orderTypeLabel[order.order_type] || order.order_type}`, L, y);
        y += 8;
        drawItemsTable();
        doc.setFont("Roboto", "normal");
        doc.setFontSize(9);
        doc.text("Товар передан в полном объёме. Претензий не имею.", L, y);
        y += 10;
        signatures();
        break;
      }
      case "commercial": {
        doc.setFontSize(14);
        doc.setFont("Roboto", "bold");
        doc.text(`Коммерческое предложение ID ${num} от ${today}`, L, y);
        y += 10;
        clientBlock();
        doc.setFont("Roboto", "normal");
        doc.setFontSize(10);
        if (description) {
          doc.text(doc.splitTextToSize(description, R - L), L, y);
          y += 10;
        }
        drawItemsTable();
        doc.setFont("Roboto", "normal");
        doc.setFontSize(9);
        doc.text("Предложение действительно в течение 30 календарных дней.", L, y);
        y += 5;
        doc.text("Сроки изготовления обсуждаются индивидуально.", L, y);
        y += 10;
        doc.setFont("Roboto", "bold");
        doc.text("С уважением, ТОО \"QazJihaz\"", L, y);
        break;
      }
    }

    // Footer
    doc.setFontSize(7.5);
    doc.setFont("Roboto", "normal");
    doc.text(`Дата создания документа ${new Date().toLocaleDateString("ru-RU")}`, R, 287, { align: "right" });

    const typeLabels: Record<string, string> = {
      act: "Акт", invoice: "Счёт", proxy: "Доверенность",
      factura: "Счёт-фактура", waybill: "Накладная", commercial: "КП",
    };

    doc.save(`${typeLabels[type]}_ID${num}_${order.client_name.replace(/\s+/g, "_")}.pdf`);
    toast.success("PDF скачан!");
  };

  if (!expanded) {
    return (
      <Button
        size="sm"
        variant="outline"
        className="w-full sm:w-auto gap-1.5"
        onClick={() => setExpanded(true)}
      >
        <FileText className="h-3.5 w-3.5" />
        Документы
        <ChevronDown className="h-3 w-3 ml-1" />
      </Button>
    );
  }

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <span className="text-sm font-medium">Документы для заказа ID {order.order_number}</span>
        <Button variant="ghost" size="icon" className="h-6 w-6" onClick={() => { setExpanded(false); setActiveDoc(null); }}>
          <X className="h-3.5 w-3.5" />
        </Button>
      </div>

      {/* Document type list */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
        {DOCUMENT_TYPES.map((dt) => (
          <Button
            key={dt.id}
            size="sm"
            variant={activeDoc === dt.id ? "default" : "outline"}
            className="justify-start text-xs h-8 gap-1.5"
            onClick={() => setActiveDoc(activeDoc === dt.id ? null : dt.id)}
          >
            <span>{dt.icon}</span>
            {dt.label}
          </Button>
        ))}
      </div>

      {/* Active document form */}
      {activeDoc === "blank" && (
        <div className="border rounded-lg p-3 bg-muted/20">
          <OrderBlank order={order} />
        </div>
      )}

      {activeDoc === "materials" && (
        <div className="border rounded-lg p-3 bg-muted/20">
          <MaterialBlank order={order} />
        </div>
      )}

      {activeDoc && activeDoc !== "blank" && activeDoc !== "materials" && (
        <div className="border rounded-lg p-3 bg-muted/20 space-y-3">
          <div className="grid grid-cols-2 gap-2">
            <div className="space-y-1">
              <Label className="text-xs">Номер документа</Label>
              <Input value={docNumber} onChange={(e) => setDocNumber(e.target.value)} className="h-7 text-xs" />
            </div>
            <div className="space-y-1">
              <Label className="text-xs">Дата</Label>
              <Input value={docDate} onChange={(e) => setDocDate(e.target.value)} className="h-7 text-xs" />
            </div>
          </div>

          {activeDoc === "proxy" && (
            <div className="grid grid-cols-2 gap-2">
              <div className="space-y-1">
                <Label className="text-xs">ФИО доверенного лица</Label>
                <Input value={proxyPerson} onChange={(e) => setProxyPerson(e.target.value)} className="h-7 text-xs" placeholder="Иванов Иван Иванович" />
              </div>
              <div className="space-y-1">
                <Label className="text-xs">Удостоверение / паспорт</Label>
                <Input value={proxyPassport} onChange={(e) => setProxyPassport(e.target.value)} className="h-7 text-xs" placeholder="Серия и номер" />
              </div>
            </div>
          )}

          {activeDoc === "commercial" && (
            <div className="space-y-1">
              <Label className="text-xs">Описание предложения</Label>
              <Textarea value={description} onChange={(e) => setDescription(e.target.value)} className="min-h-[60px] text-xs" placeholder="Описание работ, условия..." />
            </div>
          )}

          {/* Items table */}
          <div>
            <Label className="text-xs">Позиции:</Label>
            <div className="space-y-1 mt-1">
              {items.map((it, i) => (
                <div key={i} className="grid gap-1" style={{ gridTemplateColumns: "1fr 50px 50px 70px 24px" }}>
                  <Input value={it.name} onChange={(e) => updateItem(i, "name", e.target.value)} className="h-7 text-xs" placeholder="Наименование" />
                  <Input value={it.qty} onChange={(e) => updateItem(i, "qty", e.target.value)} className="h-7 text-xs" placeholder="Кол" />
                  <Input value={it.unit} onChange={(e) => updateItem(i, "unit", e.target.value)} className="h-7 text-xs" placeholder="Ед" />
                  <Input value={it.price} onChange={(e) => updateItem(i, "price", e.target.value)} className="h-7 text-xs" placeholder="Цена" />
                  <button onClick={() => removeItem(i)} className="text-muted-foreground hover:text-destructive h-7 flex items-center justify-center">
                    <X className="h-3 w-3" />
                  </button>
                </div>
              ))}
            </div>
            <Button size="sm" variant="ghost" className="mt-1 h-6 text-xs" onClick={addItem}>+ Добавить</Button>
            {totalAmount > 0 && (
              <div className="text-xs text-right text-muted-foreground mt-1">
                Итого: {fmtNum(totalAmount)} тг | НДС 16%: {fmtNum(nds)} тг
              </div>
            )}
          </div>

          <Button size="sm" className="w-full" onClick={() => generatePdf(activeDoc)}>
            <Download className="mr-1.5 h-3.5 w-3.5" />
            Скачать PDF
          </Button>
        </div>
      )}
    </div>
  );
});
