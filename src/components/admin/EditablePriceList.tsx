import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Plus, Trash2, RotateCcw, Save, Check } from "lucide-react";
import { PRICE_LIST, CATEGORIES, type PriceItem } from "@/lib/priceList";
import { useToast } from "@/hooks/use-toast";

interface EditablePriceListProps {
  prices: PriceItem[];
  onChange: (prices: PriceItem[]) => void;
}

export function EditablePriceList({ prices, onChange }: EditablePriceListProps) {
  const { toast } = useToast();
  const [saved, setSaved] = useState(false);
  const [newRow, setNewRow] = useState<{ category: string; name: string; unit: string; price: string }>({
    category: CATEGORIES[0],
    name: "",
    unit: "шт.",
    price: "",
  });
  const [editingCategory, setEditingCategory] = useState<string>(CATEGORIES[0]);

  const categories = [...new Set(prices.map((p) => p.category))];
  const filtered = prices.filter((p) => p.category === editingCategory);

  const updatePrice = (id: string, price: number) => {
    onChange(prices.map((p) => (p.id === id ? { ...p, price } : p)));
  };

  const updateName = (id: string, name: string) => {
    onChange(prices.map((p) => (p.id === id ? { ...p, name } : p)));
  };

  const updateUnit = (id: string, unit: string) => {
    onChange(prices.map((p) => (p.id === id ? { ...p, unit } : p)));
  };

  const removeItem = (id: string) => {
    onChange(prices.filter((p) => p.id !== id));
  };

  const addItem = () => {
    if (!newRow.name.trim() || !newRow.price) return;
    const id = `custom_${Date.now()}`;
    onChange([
      ...prices,
      {
        id,
        category: newRow.category,
        name: newRow.name.trim(),
        unit: newRow.unit || "шт.",
        price: parseFloat(newRow.price) || 0,
      },
    ]);
    setNewRow({ category: newRow.category, name: "", unit: "шт.", price: "" });
  };

  const resetToDefault = () => {
    onChange([...PRICE_LIST]);
  };

  return (
    <div className="flex flex-col gap-3">
      <div className="flex gap-3 min-h-0">
        {/* Vertical category sidebar */}
        <div className="flex flex-col shrink-0 w-40 border rounded-md overflow-y-auto max-h-[420px]">
          {categories.map((cat) => (
            <button
              key={cat}
              onClick={() => { setEditingCategory(cat); setNewRow((r) => ({ ...r, category: cat })); }}
              className={`text-xs px-3 py-2.5 text-left border-b last:border-b-0 transition-colors leading-snug ${
                editingCategory === cat
                  ? "bg-primary text-primary-foreground font-medium"
                  : "text-muted-foreground hover:bg-muted/40 hover:text-foreground"
              }`}
            >
              {cat}
            </button>
          ))}
        </div>

        {/* Table */}
        <div className="flex-1 border rounded-md overflow-hidden flex flex-col">
          {/* Header */}
          <div
            className="grid bg-muted/50 border-b text-xs font-semibold text-muted-foreground shrink-0"
            style={{ gridTemplateColumns: "1fr 64px 80px 28px" }}
          >
            <div className="px-3 py-2">Наименование услуги</div>
            <div className="px-2 py-2">Ед. изм.</div>
            <div className="px-2 py-2 text-right">Цена, тг</div>
            <div />
          </div>

          {/* Rows */}
          <div className="divide-y overflow-y-auto max-h-72">
            {filtered.length === 0 && (
              <div className="px-3 py-4 text-xs text-muted-foreground">Нет услуг в этой категории</div>
            )}
            {filtered.map((item) => (
              <div
                key={item.id}
                className="grid items-center text-xs hover:bg-muted/20"
                style={{ gridTemplateColumns: "1fr 64px 80px 28px" }}
              >
                <div className="px-2 py-1">
                  <Input
                    value={item.name}
                    onChange={(e) => updateName(item.id, e.target.value)}
                    className="h-6 text-xs px-1"
                  />
                </div>
                <div className="px-1 py-1">
                  <Input
                    value={item.unit}
                    onChange={(e) => updateUnit(item.id, e.target.value)}
                    className="h-6 text-xs px-1 w-full"
                  />
                </div>
                <div className="px-1 py-1">
                  <Input
                    type="number"
                    value={item.price}
                    onChange={(e) => updatePrice(item.id, parseFloat(e.target.value) || 0)}
                    className="h-6 text-xs text-right px-1 w-full"
                  />
                </div>
                <div className="flex justify-center">
                  <button
                    onClick={() => removeItem(item.id)}
                    className="text-muted-foreground hover:text-destructive transition-colors p-1"
                  >
                    <Trash2 className="h-3 w-3" />
                  </button>
                </div>
              </div>
            ))}
          </div>

          {/* Add new row */}
          <div className="border-t p-2 bg-muted/20 shrink-0">
            <p className="text-xs text-muted-foreground font-medium mb-2">+ Добавить в «{editingCategory}»</p>
            <div className="grid gap-1.5" style={{ gridTemplateColumns: "1fr 64px 80px auto" }}>
              <Input
                placeholder="Название услуги"
                value={newRow.name}
                onChange={(e) => setNewRow((r) => ({ ...r, name: e.target.value }))}
                className="h-7 text-xs"
                onKeyDown={(e) => e.key === "Enter" && addItem()}
              />
              <Input
                placeholder="Ед."
                value={newRow.unit}
                onChange={(e) => setNewRow((r) => ({ ...r, unit: e.target.value }))}
                className="h-7 text-xs"
              />
              <Input
                type="number"
                placeholder="Цена"
                value={newRow.price}
                onChange={(e) => setNewRow((r) => ({ ...r, price: e.target.value }))}
                className="h-7 text-xs text-right"
                onKeyDown={(e) => e.key === "Enter" && addItem()}
              />
              <Button size="sm" className="h-7 text-xs px-2" onClick={addItem}>
                <Plus className="h-3.5 w-3.5" />
              </Button>
            </div>
          </div>
        </div>
      </div>

      {/* Save + Reset */}
      <div className="flex justify-between">
        <Button
          size="sm"
          className="h-8 text-xs gap-1.5"
          onClick={() => {
            setSaved(true);
            toast({ title: "Прайс-лист сохранён", description: "Изменения применены к бланку заказа." });
            setTimeout(() => setSaved(false), 2000);
          }}
        >
          {saved ? <Check className="h-3.5 w-3.5" /> : <Save className="h-3.5 w-3.5" />}
          {saved ? "Сохранено!" : "Сохранить изменения"}
        </Button>
        <Button
          variant="ghost"
          size="sm"
          className="h-8 text-xs gap-1 text-muted-foreground hover:text-foreground"
          onClick={resetToDefault}
        >
          <RotateCcw className="h-3 w-3" />
          Сбросить к стандартным ценам
        </Button>
      </div>
    </div>
  );
}
