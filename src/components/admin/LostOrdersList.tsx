import { useState } from "react";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import { RotateCcw, Trash2 } from "lucide-react";
import type { Tables } from "@/integrations/supabase/types";

type Order = Tables<"orders">;

interface LostOrdersListProps {
  orders: Order[];
  onRestore: (orderId: string) => void;
  onDelete: (orderId: string) => void;
  onDeleteMany: (orderIds: string[]) => void;
  onOrderClick: (order: Order) => void;
}

export function LostOrdersList({ orders, onRestore, onDelete, onDeleteMany, onOrderClick }: LostOrdersListProps) {
  const [selected, setSelected] = useState<Set<string>>(new Set());

  if (orders.length === 0) {
    return <p className="text-muted-foreground text-center py-12">Нет несостоявшихся сделок</p>;
  }

  const allSelected = orders.length > 0 && selected.size === orders.length;

  const toggleAll = () => {
    if (allSelected) {
      setSelected(new Set());
    } else {
      setSelected(new Set(orders.map((o) => o.id)));
    }
  };

  const toggleOne = (id: string) => {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  return (
    <div>
      {selected.size > 0 && (
        <div className="flex items-center gap-2 mb-3">
          <span className="text-sm text-muted-foreground">Выбрано: {selected.size}</span>
          <Button
            variant="destructive"
            size="sm"
            onClick={() => {
              if (confirm(`Удалить ${selected.size} лид(ов) безвозвратно?`)) {
                onDeleteMany(Array.from(selected));
                setSelected(new Set());
              }
            }}
          >
            <Trash2 className="mr-1 h-3 w-3" />
            Удалить выбранные
          </Button>
        </div>
      )}
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead className="w-[40px]">
              <Checkbox checked={allSelected} onCheckedChange={toggleAll} />
            </TableHead>
            <TableHead>Клиент</TableHead>
            <TableHead>Телефон</TableHead>
            <TableHead>Тип</TableHead>
            <TableHead>Дата создания</TableHead>
            <TableHead className="w-[100px]">Действие</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {orders.map((order) => (
            <TableRow
              key={order.id}
              className="cursor-pointer"
              onClick={() => onOrderClick(order)}
            >
              <TableCell onClick={(e) => e.stopPropagation()}>
                <Checkbox
                  checked={selected.has(order.id)}
                  onCheckedChange={() => toggleOne(order.id)}
                />
              </TableCell>
              <TableCell className="font-medium">{order.client_name}</TableCell>
              <TableCell>{order.client_phone}</TableCell>
              <TableCell>
                <Badge variant={order.order_type === "reclamation" ? "destructive" : order.order_type === "small_order" ? "secondary" : "default"}>
                  {{ new_order: "Заказ", facades_order: "Фасады", veneer_order: "Шпон", reclamation: "Рекл.", small_order: "Мелкий" }[order.order_type] ?? order.order_type}
                </Badge>
              </TableCell>
              <TableCell>{new Date(order.created_at).toLocaleDateString("ru-RU")}</TableCell>
              <TableCell>
                <div className="flex gap-1">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={(e) => {
                      e.stopPropagation();
                      onRestore(order.id);
                    }}
                  >
                    <RotateCcw className="mr-1 h-3 w-3" />
                    Вернуть
                  </Button>
                  <Button
                    variant="destructive"
                    size="sm"
                    onClick={(e) => {
                      e.stopPropagation();
                      onDelete(order.id);
                    }}
                  >
                    <Trash2 className="mr-1 h-3 w-3" />
                    Удалить
                  </Button>
                </div>
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}
