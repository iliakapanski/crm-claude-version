import { useState, useEffect } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Layout } from "@/components/Layout";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";
import { Plus, Package, Clock, CheckCircle2, Archive, XCircle, User, Phone, Mail, Save } from "lucide-react";
import type { Tables } from "@/integrations/supabase/types";

type Order = Tables<"orders">;

const STATUS_CONFIG: Record<string, { label: string; icon: React.ReactNode; variant: "default" | "secondary" | "destructive" | "outline" }> = {
  received:   { label: "Получено",        icon: <Clock className="h-3.5 w-3.5" />,       variant: "secondary" },
  clarifying: { label: "Уточнение ТЗ",    icon: <Package className="h-3.5 w-3.5" />,     variant: "default" },
  processed:  { label: "Обработан",       icon: <CheckCircle2 className="h-3.5 w-3.5" />,variant: "default" },
  accepted:   { label: "Принято в работу",icon: <CheckCircle2 className="h-3.5 w-3.5" />,variant: "default" },
  archived:   { label: "Архив",           icon: <Archive className="h-3.5 w-3.5" />,     variant: "outline" },
  lost:       { label: "Отменён",         icon: <XCircle className="h-3.5 w-3.5" />,     variant: "destructive" },
  warehouse:  { label: "На складе",       icon: <Package className="h-3.5 w-3.5" />,     variant: "default" },
  delivered:  { label: "Выдано",          icon: <CheckCircle2 className="h-3.5 w-3.5" />,variant: "default" },
};

// Use shared labels from constants
import { ORDER_TYPE_LABELS } from "@/lib/constants";

export default function Cabinet() {
  const { user, loading } = useAuth();
  const navigate = useNavigate();
  const { toast } = useToast();

  const [orders, setOrders] = useState<Order[]>([]);
  const [ordersLoading, setOrdersLoading] = useState(true);
  const [profile, setProfile] = useState<{ full_name: string; phone: string }>({ full_name: "", phone: "" });
  const [savingProfile, setSavingProfile] = useState(false);

  useEffect(() => {
    if (!loading && !user) {
      navigate("/client-login");
    }
  }, [user, loading, navigate]);

  useEffect(() => {
    if (user) {
      // Link any anonymous orders submitted with user's email
      if (user.email) {
        supabase.rpc("link_orders_by_email", {
          _user_id: user.id,
          _email: user.email,
        }).then(({ data, error }) => {
          if (!error && data && data > 0) {
            fetchOrders();
          }
        });
      }
      fetchOrders();
      fetchProfile();
    }
  }, [user]);

  const fetchOrders = async () => {
    if (!user) return;
    const { data } = await supabase
      .from("orders")
      .select("*")
      .eq("user_id", user.id)
      .order("created_at", { ascending: false });
    setOrders(data || []);
    setOrdersLoading(false);
  };

  const fetchProfile = async () => {
    if (!user) return;
    const { data } = await supabase
      .from("profiles")
      .select("full_name, phone")
      .eq("user_id", user.id)
      .maybeSingle();
    if (data) {
      setProfile({ full_name: data.full_name || "", phone: data.phone || "" });
    }
  };

  const saveProfile = async () => {
    if (!user) return;
    setSavingProfile(true);
    const { error } = await supabase
      .from("profiles")
      .upsert(
        { user_id: user.id, full_name: profile.full_name || null, phone: profile.phone || null },
        { onConflict: "user_id" }
      );
    if (error) {
      toast({ title: "Ошибка", description: "Не удалось сохранить профиль", variant: "destructive" });
    } else {
      toast({ title: "Сохранено", description: "Данные профиля обновлены" });
    }
    setSavingProfile(false);
  };

  if (loading) return (
    <Layout>
      <div className="container max-w-3xl py-16 flex items-center justify-center">
        <div className="text-muted-foreground text-sm">Загрузка...</div>
      </div>
    </Layout>
  );

  if (!user) return null;

  const activeOrders = orders.filter((o) => o.status !== "archived" && o.status !== "lost");
  const pastOrders = orders.filter((o) => o.status === "archived" || o.status === "lost");

  return (
    <Layout>
      <div className="container max-w-3xl px-3 sm:px-6 py-6 sm:py-8 space-y-6 sm:space-y-8">
        <div className="flex items-center justify-between">
          <h1 className="text-xl sm:text-2xl font-bold">Личный кабинет</h1>
          <Button asChild>
            <Link to="/">
              <Plus className="mr-2 h-4 w-4" />
              Новый заказ
            </Link>
          </Button>
        </div>

        {/* Profile section */}
        <Card>
          <CardHeader>
            <CardTitle className="text-base flex items-center gap-2">
              <User className="h-4 w-4" />
              Мои данные
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex items-center gap-2 text-sm text-muted-foreground">
              <Mail className="h-4 w-4" />
              {user.email}
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="full_name">
                  <User className="inline h-3.5 w-3.5 mr-1" />
                  Имя
                </Label>
                <Input
                  id="full_name"
                  value={profile.full_name}
                  onChange={(e) => setProfile((p) => ({ ...p, full_name: e.target.value }))}
                  placeholder="Иван Иванов"
                  maxLength={100}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="phone">
                  <Phone className="inline h-3.5 w-3.5 mr-1" />
                  Телефон
                </Label>
                <Input
                  id="phone"
                  type="tel"
                  value={profile.phone}
                  onChange={(e) => setProfile((p) => ({ ...p, phone: e.target.value }))}
                  placeholder="+7 (999) 123-45-67"
                  maxLength={30}
                />
              </div>
            </div>
            <Button size="sm" onClick={saveProfile} disabled={savingProfile} variant="outline">
              <Save className="mr-2 h-3.5 w-3.5" />
              {savingProfile ? "Сохранение..." : "Сохранить данные"}
            </Button>
            <p className="text-xs text-muted-foreground">
              Эти данные будут автоматически подставляться в форму заказа
            </p>
          </CardContent>
        </Card>

        {/* Active orders */}
        <div>
          <h2 className="text-lg font-semibold mb-3 flex items-center gap-2">
            <Package className="h-5 w-5" />
            Активные заказы
            {activeOrders.length > 0 && (
              <Badge variant="secondary">{activeOrders.length}</Badge>
            )}
          </h2>
          {ordersLoading ? (
            <div className="text-sm text-muted-foreground">Загрузка...</div>
          ) : activeOrders.length === 0 ? (
            <Card>
              <CardContent className="py-10 text-center text-muted-foreground text-sm">
                <Package className="h-8 w-8 mx-auto mb-2 opacity-40" />
                У вас пока нет активных заказов.{" "}
                <Link to="/" className="text-primary underline">
                  Оформить заказ
                </Link>
              </CardContent>
            </Card>
          ) : (
            <div className="space-y-3">
              {activeOrders.map((order) => (
                <OrderCard key={order.id} order={order} />
              ))}
            </div>
          )}
        </div>

        {/* Past orders */}
        {pastOrders.length > 0 && (
          <div>
            <Separator className="mb-6" />
            <h2 className="text-lg font-semibold mb-3 text-muted-foreground flex items-center gap-2">
              <Archive className="h-5 w-5" />
              История заказов
            </h2>
            <div className="space-y-3">
              {pastOrders.map((order) => (
                <OrderCard key={order.id} order={order} dimmed />
              ))}
            </div>
          </div>
        )}
      </div>
    </Layout>
  );
}

function OrderCard({ order, dimmed }: { order: Order; dimmed?: boolean }) {
  const status = STATUS_CONFIG[order.status] ?? { label: order.status, icon: null, variant: "outline" as const };
  const typeLabel = ORDER_TYPE_LABELS[order.order_type] ?? order.order_type;

  return (
    <Card className={dimmed ? "opacity-60" : ""}>
      <CardContent className="p-4">
        <div className="flex items-start justify-between gap-2 flex-wrap">
          <div className="space-y-1">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="font-medium text-sm">{typeLabel}</span>
              <Badge variant="outline" className="text-xs">{typeLabel}</Badge>
            </div>
            {order.description && (
              <p className="text-xs text-muted-foreground line-clamp-2 max-w-md">
                {order.description}
              </p>
            )}
            <p className="text-xs text-muted-foreground">
              {new Date(order.created_at).toLocaleString("ru-RU", {
                day: "2-digit", month: "long", year: "numeric", hour: "2-digit", minute: "2-digit"
              })}
            </p>
          </div>
          <Badge variant={status.variant} className="flex items-center gap-1 shrink-0">
            {status.icon}
            {status.label}
          </Badge>
        </div>
      </CardContent>
    </Card>
  );
}
