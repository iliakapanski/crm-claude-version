import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Users, Edit2, Save, X, MessageCircle } from "lucide-react";
import { toast } from "@/hooks/use-toast";
import type { Tables } from "@/integrations/supabase/types";

type Profile = Tables<"profiles">;

interface ClientWithStats extends Profile {
  orderCount: number;
}

export function ClientsList() {
  const [clients, setClients] = useState<ClientWithStats[]>([]);
  const [loading, setLoading] = useState(true);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editForm, setEditForm] = useState({ full_name: "", phone: "", email: "", company_name: "", position: "" });
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    fetchClients();
  }, []);

  const fetchClients = async () => {
    setLoading(true);
    const { data: profiles } = await supabase
      .from("profiles")
      .select("*")
      .order("created_at", { ascending: false });

    if (!profiles) {
      setLoading(false);
      return;
    }

    const { data: orders } = await supabase
      .from("orders")
      .select("user_id")
      .not("user_id", "is", null);

    const countMap: Record<string, number> = {};
    if (orders) {
      for (const o of orders) {
        if (o.user_id) countMap[o.user_id] = (countMap[o.user_id] || 0) + 1;
      }
    }

    setClients(
      profiles.map((p) => ({ ...p, orderCount: countMap[p.user_id] || 0 }))
    );
    setLoading(false);
  };

  const startEdit = (client: ClientWithStats) => {
    setEditingId(client.id);
    setEditForm({
      full_name: client.full_name || "",
      phone: client.phone || "",
      email: client.email || "",
      company_name: client.company_name || "",
      position: (client as any).position || "",
    });
  };

  const saveEdit = async (clientId: string) => {
    setSaving(true);
    try {
      const { error } = await supabase.from("profiles").update({
        full_name: editForm.full_name || null,
        phone: editForm.phone || null,
        email: editForm.email || null,
        company_name: editForm.company_name || null,
        position: editForm.position || null,
      } as any).eq("id", clientId);
      if (error) throw error;
      toast({ title: "Клиент обновлён" });
      setEditingId(null);
      fetchClients();
    } catch (err: any) {
      toast({ title: "Ошибка", description: err.message, variant: "destructive" });
    } finally {
      setSaving(false);
    }
  };

  const getWhatsAppLink = (phone: string) => {
    const cleaned = phone.replace(/[^0-9]/g, "");
    return `https://wa.me/${cleaned}`;
  };

  if (loading) {
    return <p className="text-muted-foreground text-center py-12">Загрузка...</p>;
  }

  if (clients.length === 0) {
    return <p className="text-muted-foreground text-center py-12">Нет зарегистрированных клиентов</p>;
  }

  return (
    <div>
      <div className="flex items-center gap-2 mb-4 text-sm text-muted-foreground">
        <Users className="h-4 w-4" />
        <span>Всего клиентов: <strong className="text-foreground">{clients.length}</strong></span>
      </div>
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead className="w-[50px]">№</TableHead>
            <TableHead>Дата</TableHead>
            <TableHead>Компания</TableHead>
            <TableHead>Должность</TableHead>
            <TableHead>Имя</TableHead>
            <TableHead>Телефон</TableHead>
            <TableHead>WhatsApp</TableHead>
            <TableHead>Email</TableHead>
            <TableHead>Заказов</TableHead>
            <TableHead className="w-[80px]"></TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {clients.map((client, index) => {
            const isEditing = editingId === client.id;
            return (
              <TableRow key={client.id}>
                <TableCell className="text-xs text-muted-foreground font-mono">{index + 1}</TableCell>
                <TableCell className="text-xs">
                  {new Date(client.created_at).toLocaleDateString("ru-RU")}
                </TableCell>
                <TableCell>
                  {isEditing ? (
                    <Input value={editForm.company_name} onChange={(e) => setEditForm(f => ({ ...f, company_name: e.target.value }))} placeholder="Компания" className="h-8 text-sm" />
                  ) : (
                    client.company_name || <span className="text-muted-foreground">—</span>
                  )}
                </TableCell>
                <TableCell>
                  {isEditing ? (
                    <Input value={editForm.position} onChange={(e) => setEditForm(f => ({ ...f, position: e.target.value }))} placeholder="Должность" className="h-8 text-sm" />
                  ) : (
                    (client as any).position || <span className="text-muted-foreground">—</span>
                  )}
                </TableCell>
                <TableCell className="font-medium">
                  {isEditing ? (
                    <Input value={editForm.full_name} onChange={(e) => setEditForm(f => ({ ...f, full_name: e.target.value }))} placeholder="ФИО" className="h-8 text-sm" />
                  ) : (
                    client.full_name || <span className="text-muted-foreground italic">Не указано</span>
                  )}
                </TableCell>
                <TableCell>
                  {isEditing ? (
                    <Input value={editForm.phone} onChange={(e) => setEditForm(f => ({ ...f, phone: e.target.value }))} placeholder="Телефон" className="h-8 text-sm" />
                  ) : (
                    client.phone || <span className="text-muted-foreground">—</span>
                  )}
                </TableCell>
                <TableCell>
                  {client.phone ? (
                    <a
                      href={getWhatsAppLink(client.phone)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-green-600 hover:text-green-700 text-sm"
                      title="Открыть WhatsApp"
                    >
                      <MessageCircle className="h-4 w-4" />
                      <span className="text-xs">Chat</span>
                    </a>
                  ) : (
                    <span className="text-muted-foreground">—</span>
                  )}
                </TableCell>
                <TableCell>
                  {isEditing ? (
                    <Input value={editForm.email} onChange={(e) => setEditForm(f => ({ ...f, email: e.target.value }))} placeholder="Email" className="h-8 text-sm" />
                  ) : (
                    client.email ? (
                      <a href={`mailto:${client.email}`} className="text-primary hover:underline text-sm">{client.email}</a>
                    ) : <span className="text-muted-foreground">—</span>
                  )}
                </TableCell>
                <TableCell>
                  {client.orderCount > 0 ? (
                    <Badge variant="secondary">{client.orderCount}</Badge>
                  ) : (
                    <span className="text-muted-foreground">0</span>
                  )}
                </TableCell>
                <TableCell>
                  {isEditing ? (
                    <div className="flex gap-1">
                      <Button size="sm" variant="ghost" className="h-7 w-7 p-0" onClick={() => saveEdit(client.id)} disabled={saving}>
                        <Save className="h-3.5 w-3.5" />
                      </Button>
                      <Button size="sm" variant="ghost" className="h-7 w-7 p-0" onClick={() => setEditingId(null)}>
                        <X className="h-3.5 w-3.5" />
                      </Button>
                    </div>
                  ) : (
                    <Button size="sm" variant="ghost" className="h-7 w-7 p-0" onClick={() => startEdit(client)} title="Редактировать">
                      <Edit2 className="h-3.5 w-3.5 text-muted-foreground" />
                    </Button>
                  )}
                </TableCell>
              </TableRow>
            );
          })}
        </TableBody>
      </Table>
    </div>
  );
}
