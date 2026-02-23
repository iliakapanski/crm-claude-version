import { useState, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { Plus, Search, Phone, Mail, MapPin, User, ChevronRight } from "lucide-react";
import { toast } from "@/hooks/use-toast";
import { SupplierCard } from "./SupplierCard";

interface Supplier {
  id: string; name: string; contact_person: string | null; phone: string | null;
  email: string | null; address: string | null; category: string | null; notes: string | null; created_at: string;
}

const CATEGORIES = [
  { value: "general", label: "Общий" }, { value: "wood", label: "Дерево / ДСП" },
  { value: "metal", label: "Металл" }, { value: "fabric", label: "Ткань / Обивка" },
  { value: "hardware", label: "Фурнитура" }, { value: "glass", label: "Стекло / Зеркала" },
  { value: "paint", label: "ЛКМ / Покрытия" }, { value: "other", label: "Другое" },
];

export function SupplierDirectory() {
  const [suppliers, setSuppliers] = useState<Supplier[]>([]);
  const [search, setSearch] = useState("");
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState({ name: "", contact_person: "", phone: "", email: "", address: "", category: "general", notes: "" });
  const [selectedId, setSelectedId] = useState<string | null>(null);

  useEffect(() => { fetchSuppliers(); }, []);

  const fetchSuppliers = async () => {
    const { data } = await supabase.from("suppliers").select("*").order("name");
    setSuppliers((data as Supplier[]) || []);
  };

  const addSupplier = async () => {
    if (!form.name.trim()) return;
    const { error } = await supabase.from("suppliers").insert({
      name: form.name.trim(), contact_person: form.contact_person.trim() || null,
      phone: form.phone.trim() || null, email: form.email.trim() || null,
      address: form.address.trim() || null, category: form.category, notes: form.notes.trim() || null,
    });
    if (error) { toast({ title: "Ошибка", variant: "destructive" }); return; }
    toast({ title: "Поставщик добавлен" });
    setForm({ name: "", contact_person: "", phone: "", email: "", address: "", category: "general", notes: "" });
    setShowForm(false);
    fetchSuppliers();
  };

  const filtered = suppliers.filter(s => {
    if (!search.trim()) return true;
    const q = search.toLowerCase();
    return s.name.toLowerCase().includes(q) || (s.contact_person?.toLowerCase().includes(q) ?? false);
  });

  const catLabel = (cat: string | null) => CATEGORIES.find(c => c.value === cat)?.label || cat || "Общий";

  // Show supplier card view
  if (selectedId) {
    return (
      <SupplierCard
        supplierId={selectedId}
        onBack={() => { setSelectedId(null); fetchSuppliers(); }}
        onDeleted={fetchSuppliers}
      />
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-2">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input value={search} onChange={e => setSearch(e.target.value)} placeholder="Поиск поставщиков..." className="pl-9" />
        </div>
        <Button onClick={() => setShowForm(!showForm)} size="sm">
          <Plus className="mr-1.5 h-3.5 w-3.5" /> Добавить
        </Button>
      </div>

      {showForm && (
        <Card className="border-primary/30">
          <CardContent className="pt-4 space-y-3">
            <div className="grid grid-cols-2 gap-3">
              <Input value={form.name} onChange={e => setForm(p => ({ ...p, name: e.target.value }))} placeholder="Название компании *" />
              <Input value={form.contact_person} onChange={e => setForm(p => ({ ...p, contact_person: e.target.value }))} placeholder="Контактное лицо" />
              <Input value={form.phone} onChange={e => setForm(p => ({ ...p, phone: e.target.value }))} placeholder="Телефон" />
              <Input value={form.email} onChange={e => setForm(p => ({ ...p, email: e.target.value }))} placeholder="Email" />
              <Input value={form.address} onChange={e => setForm(p => ({ ...p, address: e.target.value }))} placeholder="Адрес" />
              <select value={form.category} onChange={e => setForm(p => ({ ...p, category: e.target.value }))}
                className="h-10 rounded-md border border-input bg-background px-3 text-sm">
                {CATEGORIES.map(c => <option key={c.value} value={c.value}>{c.label}</option>)}
              </select>
            </div>
            <div className="flex gap-2">
              <Button size="sm" onClick={addSupplier} disabled={!form.name.trim()}>
                <Plus className="mr-1.5 h-3.5 w-3.5" /> Добавить
              </Button>
              <Button size="sm" variant="ghost" onClick={() => setShowForm(false)}>Отмена</Button>
            </div>
          </CardContent>
        </Card>
      )}

      {filtered.length === 0 ? (
        <div className="text-center py-8 text-muted-foreground text-sm">
          {search ? "Ничего не найдено" : "Нет поставщиков. Добавьте первого!"}
        </div>
      ) : (
        <div className="grid gap-3 md:grid-cols-2">
          {filtered.map(s => (
            <Card key={s.id} className="hover:shadow-md transition-shadow cursor-pointer group" onClick={() => setSelectedId(s.id)}>
              <CardContent className="pt-4 pb-3 space-y-2">
                <div className="flex items-start justify-between">
                  <div>
                    <h4 className="font-semibold text-sm">{s.name}</h4>
                    <Badge variant="secondary" className="text-[10px] mt-1">{catLabel(s.category)}</Badge>
                  </div>
                  <ChevronRight className="h-4 w-4 text-muted-foreground group-hover:text-foreground transition-colors mt-1" />
                </div>
                <div className="space-y-1 text-xs text-muted-foreground">
                  {s.contact_person && <div className="flex items-center gap-1.5"><User className="h-3 w-3" /> {s.contact_person}</div>}
                  {s.phone && <div className="flex items-center gap-1.5"><Phone className="h-3 w-3" /> {s.phone}</div>}
                  {s.email && <div className="flex items-center gap-1.5"><Mail className="h-3 w-3" /> {s.email}</div>}
                  {s.address && <div className="flex items-center gap-1.5"><MapPin className="h-3 w-3" /> {s.address}</div>}
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
