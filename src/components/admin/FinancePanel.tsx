import { useState, useEffect, useMemo } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Search, RefreshCw, TrendingUp, FileText, DollarSign, Calendar } from "lucide-react";
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, PieChart, Pie, Cell, Legend } from "recharts";
import type { Tables } from "@/integrations/supabase/types";
import { ORDER_TYPE_LABELS } from "@/lib/constants";

type OrderBlank = Tables<"order_blanks">;
type Order = Tables<"orders">;

interface FinancePanelProps {
  orders: Order[];
}

const COLORS = [
  "hsl(var(--primary))",
  "hsl(var(--chart-2, 160 60% 45%))",
  "hsl(var(--chart-3, 30 80% 55%))",
  "hsl(var(--chart-4, 280 65% 60%))",
  "hsl(var(--chart-5, 340 75% 55%))",
];

export function FinancePanel({ orders }: FinancePanelProps) {
  const [blanks, setBlanks] = useState<OrderBlank[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");

  const fetchBlanks = async () => {
    setLoading(true);
    const { data } = await supabase
      .from("order_blanks")
      .select("*")
      .order("created_at", { ascending: false });
    setBlanks(data || []);
    setLoading(false);
  };

  useEffect(() => {
    fetchBlanks();
  }, []);

  const ordersMap = useMemo(() => {
    const m = new Map<string, Order>();
    orders.forEach((o) => m.set(o.id, o));
    return m;
  }, [orders]);

  const filtered = useMemo(() => {
    const q = search.toLowerCase().trim();
    return blanks.filter((b) => {
      const order = ordersMap.get(b.order_id);
      const matchesSearch =
        !q ||
        (order?.client_name || "").toLowerCase().includes(q) ||
        (b.order_title || "").toLowerCase().includes(q) ||
        (b.manager || "").toLowerCase().includes(q) ||
        String(b.blank_number).includes(q);

      const createdDate = new Date(b.created_at);
      const matchesFrom = !dateFrom || createdDate >= new Date(dateFrom);
      const matchesTo = !dateTo || createdDate <= new Date(dateTo + "T23:59:59");

      return matchesSearch && matchesFrom && matchesTo;
    });
  }, [blanks, search, dateFrom, dateTo, ordersMap]);

  // Summary stats
  const totalRevenue = filtered.reduce((s, b) => s + Number(b.total), 0);
  const totalNds = filtered.reduce((s, b) => s + Number(b.nds), 0);
  const avgCheck = filtered.length > 0 ? totalRevenue / filtered.length : 0;

  // Monthly chart data
  const monthlyData = useMemo(() => {
    const map = new Map<string, number>();
    filtered.forEach((b) => {
      const d = new Date(b.created_at);
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
      map.set(key, (map.get(key) || 0) + Number(b.total));
    });
    return Array.from(map.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([month, total]) => ({
        month: new Date(month + "-01").toLocaleDateString("ru-RU", { month: "short", year: "2-digit" }),
        total,
      }));
  }, [filtered]);

  // By order type
  const byType = useMemo(() => {
    const map = new Map<string, number>();
    filtered.forEach((b) => {
      const order = ordersMap.get(b.order_id);
      const type = order?.order_type || "unknown";
      map.set(type, (map.get(type) || 0) + Number(b.total));
    });
    return Array.from(map.entries()).map(([type, value]) => ({
      name: ORDER_TYPE_LABELS[type] || type,
      value,
    }));
  }, [filtered, ordersMap]);

  // By manager
  const byManager = useMemo(() => {
    const map = new Map<string, { count: number; total: number }>();
    filtered.forEach((b) => {
      const mgr = b.manager || "Не указан";
      const prev = map.get(mgr) || { count: 0, total: 0 };
      map.set(mgr, { count: prev.count + 1, total: prev.total + Number(b.total) });
    });
    return Array.from(map.entries())
      .map(([name, data]) => ({ name, ...data }))
      .sort((a, b) => b.total - a.total);
  }, [filtered]);

  const fmt = (n: number) => n.toLocaleString("ru-RU", { maximumFractionDigits: 0 });

  return (
    <div className="space-y-4">
      {/* Filters */}
      <div className="flex flex-wrap items-center gap-2">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Поиск по клиенту, менеджеру, номеру..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-9 h-9"
          />
        </div>
        <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
          <Calendar className="h-3.5 w-3.5" />
          <Input type="date" value={dateFrom} onChange={(e) => setDateFrom(e.target.value)} className="h-9 w-36 text-xs" />
          <span>—</span>
          <Input type="date" value={dateTo} onChange={(e) => setDateTo(e.target.value)} className="h-9 w-36 text-xs" />
        </div>
        <Button variant="outline" size="sm" onClick={fetchBlanks} className="h-9 gap-1.5">
          <RefreshCw className="h-3.5 w-3.5" />
          Обновить
        </Button>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        <Card>
          <CardHeader className="pb-2 pt-4 px-4">
            <CardTitle className="text-xs font-medium text-muted-foreground flex items-center gap-1.5">
              <DollarSign className="h-3.5 w-3.5" /> Общая сумма
            </CardTitle>
          </CardHeader>
          <CardContent className="px-4 pb-4">
            <div className="text-2xl font-bold">{fmt(totalRevenue)} ₸</div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2 pt-4 px-4">
            <CardTitle className="text-xs font-medium text-muted-foreground flex items-center gap-1.5">
              <TrendingUp className="h-3.5 w-3.5" /> НДС (16%)
            </CardTitle>
          </CardHeader>
          <CardContent className="px-4 pb-4">
            <div className="text-2xl font-bold">{fmt(totalNds)} ₸</div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2 pt-4 px-4">
            <CardTitle className="text-xs font-medium text-muted-foreground flex items-center gap-1.5">
              <FileText className="h-3.5 w-3.5" /> Кол-во бланков
            </CardTitle>
          </CardHeader>
          <CardContent className="px-4 pb-4">
            <div className="text-2xl font-bold">{filtered.length}</div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2 pt-4 px-4">
            <CardTitle className="text-xs font-medium text-muted-foreground flex items-center gap-1.5">
              <DollarSign className="h-3.5 w-3.5" /> Средний чек
            </CardTitle>
          </CardHeader>
          <CardContent className="px-4 pb-4">
            <div className="text-2xl font-bold">{fmt(avgCheck)} ₸</div>
          </CardContent>
        </Card>
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Monthly revenue */}
        <Card>
          <CardHeader className="pb-2 pt-4 px-4">
            <CardTitle className="text-sm">Выручка по месяцам</CardTitle>
          </CardHeader>
          <CardContent className="px-2 pb-4">
            {monthlyData.length > 0 ? (
              <ResponsiveContainer width="100%" height={220}>
                <BarChart data={monthlyData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                  <XAxis dataKey="month" tick={{ fontSize: 11 }} />
                  <YAxis tick={{ fontSize: 11 }} tickFormatter={(v) => `${(v / 1000).toFixed(0)}к`} />
                  <Tooltip formatter={(v: number) => [`${fmt(v)} ₸`, "Сумма"]} />
                  <Bar dataKey="total" fill="hsl(var(--primary))" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <div className="h-[220px] flex items-center justify-center text-sm text-muted-foreground">Нет данных</div>
            )}
          </CardContent>
        </Card>

        {/* By order type */}
        <Card>
          <CardHeader className="pb-2 pt-4 px-4">
            <CardTitle className="text-sm">Распределение по типу заказа</CardTitle>
          </CardHeader>
          <CardContent className="px-2 pb-4">
            {byType.length > 0 ? (
              <ResponsiveContainer width="100%" height={220}>
                <PieChart>
                  <Pie data={byType} cx="50%" cy="50%" outerRadius={80} dataKey="value" label={({ name, percent }) => `${name} ${(percent * 100).toFixed(0)}%`}>
                    {byType.map((_, i) => (
                      <Cell key={i} fill={COLORS[i % COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip formatter={(v: number) => [`${fmt(v)} ₸`, "Сумма"]} />
                </PieChart>
              </ResponsiveContainer>
            ) : (
              <div className="h-[220px] flex items-center justify-center text-sm text-muted-foreground">Нет данных</div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Manager stats */}
      {byManager.length > 0 && (
        <Card>
          <CardHeader className="pb-2 pt-4 px-4">
            <CardTitle className="text-sm">По менеджерам</CardTitle>
          </CardHeader>
          <CardContent className="px-4 pb-4">
            <div className="flex flex-wrap gap-2">
              {byManager.map((m) => (
                <Badge key={m.name} variant="secondary" className="text-xs py-1 px-2.5">
                  {m.name}: {m.count} бл. — {fmt(m.total)} ₸
                </Badge>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Detail table */}
      <Card>
        <CardHeader className="pb-2 pt-4 px-4">
          <CardTitle className="text-sm">Детализация бланков заказов</CardTitle>
        </CardHeader>
        <CardContent className="px-0 pb-2">
          {loading ? (
            <div className="py-8 text-center text-sm text-muted-foreground">Загрузка...</div>
          ) : filtered.length === 0 ? (
            <div className="py-8 text-center text-sm text-muted-foreground">Нет бланков заказов</div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="w-[80px]">ID</TableHead>
                  <TableHead>Клиент</TableHead>
                  <TableHead>Заказ</TableHead>
                  <TableHead>Менеджер</TableHead>
                  <TableHead>Тип</TableHead>
                  <TableHead className="text-right">Сумма</TableHead>
                  <TableHead className="text-right">НДС</TableHead>
                  <TableHead>Дата</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filtered.map((b) => {
                  const order = ordersMap.get(b.order_id);
                  return (
                    <TableRow key={b.id}>
                      <TableCell className="font-mono text-xs">{b.blank_number}</TableCell>
                      <TableCell className="text-xs">{order?.client_name || "—"}</TableCell>
                      <TableCell className="text-xs">{b.order_title || "—"}</TableCell>
                      <TableCell className="text-xs">{b.manager || "—"}</TableCell>
                      <TableCell className="text-xs">
                        <Badge variant="outline" className="text-[10px]">
                          {ORDER_TYPE_LABELS[order?.order_type || ""] || order?.order_type || "—"}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-right font-medium text-xs tabular-nums">{fmt(Number(b.total))} ₸</TableCell>
                      <TableCell className="text-right text-xs tabular-nums text-muted-foreground">{fmt(Number(b.nds))} ₸</TableCell>
                      <TableCell className="text-xs text-muted-foreground">
                        {new Date(b.created_at).toLocaleDateString("ru-RU")}
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
