import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { RotateCcw, Mail } from "lucide-react";
import type { Tables } from "@/integrations/supabase/types";

type Order = Tables<"orders">;

interface ArchivedOrdersListProps {
  orders: Order[];
  onRestore: (orderId: string) => void;
  onOrderClick: (order: Order) => void;
}

export function ArchivedOrdersList({ orders, onRestore, onOrderClick }: ArchivedOrdersListProps) {
  if (orders.length === 0) {
    return <p className="text-muted-foreground text-center py-12">Архив пуст</p>;
  }

  return (
    <div>
      <div className="flex items-center gap-2 mb-4 text-sm text-muted-foreground">
        <Mail className="h-4 w-4" />
        <a href="mailto:info@qaz-jihaz.kz" className="hover:underline">info@qaz-jihaz.kz</a>
      </div>
      <Table>
      <TableHeader>
        <TableRow>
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
            <TableCell className="font-medium">{order.client_name}</TableCell>
            <TableCell>{order.client_phone}</TableCell>
            <TableCell>
              <Badge variant={order.order_type === "reclamation" ? "destructive" : order.order_type === "small_order" ? "secondary" : "default"}>
                {{ new_order: "Заказ", facades_order: "Фасады", veneer_order: "Шпон", reclamation: "Рекл.", small_order: "Мелкий" }[order.order_type] ?? order.order_type}
              </Badge>
            </TableCell>
            <TableCell>{new Date(order.created_at).toLocaleDateString("ru-RU")}</TableCell>
            <TableCell>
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
            </TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
    </div>
  );
}
