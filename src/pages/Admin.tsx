import { useState, useEffect, useRef, useMemo } from "react";
import { useNavigate } from "react-router-dom";
import { Layout } from "@/components/Layout";
import { supabase } from "@/integrations/supabase/client";
import { ManagerBoard } from "@/components/admin/ManagerBoard";
import { ManagerWorkspace } from "@/components/admin/ManagerWorkspace";
import { ConstructorBoard } from "@/components/admin/ConstructorBoard";
import { SupplyBoard } from "@/components/admin/SupplyBoard";
import { ProductionBoard } from "@/components/admin/ProductionBoard";
import { WarehousePanel } from "@/components/admin/WarehousePanel";
import { FinancePanel } from "@/components/admin/FinancePanel";
import { OrderDetailDialog } from "@/components/admin/OrderDetailDialog";
import { WindowsNotification } from "@/components/admin/WindowsNotification";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { playIcqSound } from "@/lib/icqSound";
import { useAuth } from "@/hooks/useAuth";
import type { Tables } from "@/integrations/supabase/types";

type Order = Tables<"orders">;

export default function Admin() {
  const navigate = useNavigate();
  const { user, loading: authLoading, rolesLoading, isStaff, isAdmin, isManager, editableColumns, userRoles } = useAuth();
  const [orders, setOrders] = useState<Order[]>([]);
  const [blankTotals, setBlankTotals] = useState<Record<string, number>>({});
  const [unseenIds, setUnseenIds] = useState<Set<string>>(new Set());
  const [notification, setNotification] = useState<{ id: string; clientName: string; orderType: string; phone: string } | null>(null);
  const [selectedOrder, setSelectedOrder] = useState<Order | null>(null);
  const [orderFiles, setOrderFiles] = useState<Tables<"order_files">[]>([]);
  const [dialogDefaultTab, setDialogDefaultTab] = useState<string>("details");
  const [incomingFileStages, setIncomingFileStages] = useState<Record<string, Set<string>>>({});
  const initialLoadDone = useRef(false);

  // Default tab based on role
  const defaultTab = useMemo(() => {
    if (isAdmin || isManager) return "orders";
    if (userRoles.includes("constructor")) return "constructor";
    if (userRoles.includes("supply")) return "supply";
    if (userRoles.includes("production")) return "production";
    if (userRoles.includes("warehouse")) return "warehouse";
    return "orders";
  }, [isAdmin, isManager, userRoles]);

  // Route guard
  useEffect(() => {
    if (authLoading || rolesLoading) return;
    if (!user) {
      navigate("/login", { replace: true });
    } else if (!isStaff) {
      navigate("/cabinet", { replace: true });
    }
  }, [authLoading, rolesLoading, user, isStaff, navigate]);

  useEffect(() => {
    if (!user || !isStaff) return;
    fetchOrders();
  }, [user, isStaff]);

  useEffect(() => {
    if (!user || !isStaff) return;
    const channel = supabase
      .channel("orders-realtime")
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "orders" },
        (payload) => {
          if (!initialLoadDone.current) return;
          const newOrder = payload.new as Order;
          setOrders((prev) => [newOrder, ...prev]);
          setUnseenIds((prev) => new Set([...prev, newOrder.id]));
          setNotification({
            id: newOrder.id,
            clientName: newOrder.client_name,
            orderType: newOrder.order_type,
            phone: newOrder.client_phone,
          });
          playIcqSound();
        }
      )
      .subscribe();
    return () => { supabase.removeChannel(channel); };
  }, [user, isStaff]);

  const fetchOrders = async () => {
    const { data } = await supabase
      .from("orders")
      .select("*")
      .order("created_at", { ascending: false });
    if (data) {
      setOrders(data);
      initialLoadDone.current = true;
    }
    fetchIncomingFileStages();
    fetchBlankTotals();
  };

  const fetchBlankTotals = async () => {
    const { data } = await supabase.from("order_blanks").select("order_id, total");
    if (data) {
      const map: Record<string, number> = {};
      data.forEach((b) => {
        map[b.order_id] = (map[b.order_id] || 0) + Number(b.total);
      });
      setBlankTotals(map);
    }
  };

  const fetchIncomingFileStages = async () => {
    // Check files with specialist prefixes
    const { data: files } = await supabase
      .from("order_files")
      .select("order_id, file_name");
    // Check comments addressed to specialist stages
    const { data: comments } = await supabase
      .from("order_comments")
      .select("order_id, stage")
      .in("stage", ["constructor", "supply"]);
    
    const map: Record<string, Set<string>> = {};
    if (files) {
      for (const f of files) {
        if (f.file_name.startsWith("constructor_")) {
          if (!map[f.order_id]) map[f.order_id] = new Set();
          map[f.order_id].add("constructor");
        }
        if (f.file_name.startsWith("supply_")) {
          if (!map[f.order_id]) map[f.order_id] = new Set();
          map[f.order_id].add("supply");
        }
      }
    }
    if (comments) {
      for (const c of comments) {
        if (!map[c.order_id]) map[c.order_id] = new Set();
        map[c.order_id].add(c.stage);
      }
    }
    setIncomingFileStages(map);
  };

  const notifyStatusChange = async (orderId: string, eventType: string) => {
    try {
      const { data: sessionData } = await supabase.auth.getSession();
      const token = sessionData?.session?.access_token;
      if (!token) return;
      const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
      const supabaseKey = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;
      await fetch(`${supabaseUrl}/functions/v1/trigger-notify`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "apikey": supabaseKey,
          "Authorization": `Bearer ${token}`,
        },
        body: JSON.stringify({ orderId, eventType }),
      });
    } catch (err) {
      console.error("Failed to send notification:", err);
    }
  };

  const updateStatus = async (orderId: string, newStatus: string) => {
    await supabase.from("orders").update({ status: newStatus }).eq("id", orderId);
    setOrders((prev) => prev.map((o) => (o.id === orderId ? { ...o, status: newStatus } : o)));
  };

  const archiveOrder = async (orderId: string) => {
    if (!confirm("Отправить заказ в архив?")) return;
    await updateStatus(orderId, "archived");
    await notifyStatusChange(orderId, "archived");
  };

  const lostOrder = async (orderId: string) => {
    if (!confirm("Отметить сделку как несостоявшуюся?")) return;
    await updateStatus(orderId, "lost");
  };

  const deleteOrder = async (orderId: string) => {
    if (!confirm("Удалить лид безвозвратно?")) return;
    await supabase.from("order_files").delete().eq("order_id", orderId);
    await supabase.from("order_blanks").delete().eq("order_id", orderId);
    await supabase.from("orders").delete().eq("id", orderId);
    setOrders((prev) => prev.filter((o) => o.id !== orderId));
  };

  const deleteManyOrders = async (orderIds: string[]) => {
    await Promise.all(
      orderIds.map(async (id) => {
        await supabase.from("order_files").delete().eq("order_id", id);
        await supabase.from("order_blanks").delete().eq("order_id", id);
        await supabase.from("orders").delete().eq("id", id);
      })
    );
    setOrders((prev) => prev.filter((o) => !orderIds.includes(o.id)));
  };

  const restoreOrder = async (orderId: string) => {
    await updateStatus(orderId, "received");
  };

  const openOrderDetail = async (order: Order, defaultTab?: string) => {
    // Auto-move "received" orders to "clarifying" when manager opens them
    if (order.status === "received" && (isAdmin || isManager)) {
      await updateStatus(order.id, "clarifying");
      order = { ...order, status: "clarifying" };
    }
    setSelectedOrder(order);
    setDialogDefaultTab(defaultTab || "details");
    setUnseenIds((prev) => {
      const next = new Set(prev);
      next.delete(order.id);
      return next;
    });
    const { data } = await supabase.from("order_files").select("*").eq("order_id", order.id);
    setOrderFiles(data || []);
  };

  if (authLoading || rolesLoading || !isStaff) {
    return (
      <Layout>
        <div className="container py-16 flex items-center justify-center">
          <div className="text-muted-foreground text-sm">Проверка доступа...</div>
        </div>
      </Layout>
    );
  }

  const showOrders = isAdmin || isManager;
  const showConstructor = isAdmin || isManager || userRoles.includes("constructor");
  const showSupply = isAdmin || isManager || userRoles.includes("supply");
  const showProduction = isAdmin || userRoles.includes("constructor") || userRoles.includes("production");
  const showWarehouse = isAdmin || userRoles.includes("warehouse");

  // Read-only flags: manager sees constructor/supply as readonly; constructor sees production as readonly
  const constructorReadOnly = isManager && !isAdmin && !userRoles.includes("constructor");
  const supplyReadOnly = isManager && !isAdmin && !userRoles.includes("supply");
  const productionReadOnly = userRoles.includes("constructor") && !isAdmin && !userRoles.includes("production");

  return (
    <Layout>
      <div className="fixed inset-0 pointer-events-none z-0" />
      <div className="container px-3 sm:px-6 py-4 sm:py-6 relative z-10">
        <div className="flex items-center justify-between mb-4 sm:mb-6">
          <h1 className="text-lg sm:text-2xl font-bold text-foreground">Доска управления</h1>
          <button
            onClick={() => playIcqSound()}
            className="text-xs text-muted-foreground hover:text-foreground transition-colors px-2 sm:px-3 py-1.5 rounded-md border border-border hover:bg-muted flex items-center gap-1"
            title="Тест звука"
          >
            🔔 <span className="hidden sm:inline">Тест звука</span>
          </button>
        </div>

        <Tabs defaultValue={defaultTab} key={defaultTab}>
          <div className="overflow-x-auto -mx-3 px-3 sm:mx-0 sm:px-0 mb-4">
            <TabsList className="inline-flex w-max sm:w-auto sm:flex-wrap h-auto gap-1">
              {showOrders && <TabsTrigger value="orders" className="text-xs sm:text-sm whitespace-nowrap">📋 Доска заказов</TabsTrigger>}
              {showOrders && <TabsTrigger value="manager-workspace" className="text-xs sm:text-sm whitespace-nowrap">📝 Доска менеджера</TabsTrigger>}
              {showConstructor && <TabsTrigger value="constructor" className="text-xs sm:text-sm whitespace-nowrap">📐 Конструкторский отдел</TabsTrigger>}
              {showSupply && <TabsTrigger value="supply" className="text-xs sm:text-sm whitespace-nowrap">📦 Отдел снабжения</TabsTrigger>}
              {showProduction && <TabsTrigger value="production" className="text-xs sm:text-sm whitespace-nowrap">🏭 Доска Производства</TabsTrigger>}
              {showWarehouse && <TabsTrigger value="warehouse" className="text-xs sm:text-sm whitespace-nowrap">📦 Складской учёт</TabsTrigger>}
              {showOrders && <TabsTrigger value="finance" className="text-xs sm:text-sm whitespace-nowrap">💰 Расходы и ДДС</TabsTrigger>}
            </TabsList>
          </div>

          {showOrders && (
            <TabsContent value="orders">
              <ManagerBoard
                orders={orders}
                unseenIds={unseenIds}
                incomingFileStages={incomingFileStages}
                isAdmin={isAdmin}
                blankTotals={blankTotals}
                onStatusChange={updateStatus}
                onOrderClick={openOrderDetail}
                onArchive={archiveOrder}
                onLost={lostOrder}
                onDelete={deleteOrder}
                onDeleteMany={deleteManyOrders}
                onRestore={restoreOrder}
                onRefresh={fetchOrders}
                notifyStatusChange={notifyStatusChange}
              />
            </TabsContent>
          )}

          {showOrders && (
            <TabsContent value="manager-workspace">
              <ManagerWorkspace
                orders={orders}
                blankTotals={blankTotals}
                onStatusChange={async (id, status) => { await updateStatus(id, status); await notifyStatusChange(id, status); }}
                onRefresh={fetchOrders}
              />
            </TabsContent>
          )}

          {showConstructor && (
            <TabsContent value="constructor">
              <ConstructorBoard
                orders={orders}
                incomingFileStages={incomingFileStages}
                onStatusChange={updateStatus}
                onRefresh={fetchOrders}
                readOnly={constructorReadOnly}
              />
            </TabsContent>
          )}

          {showSupply && (
            <TabsContent value="supply">
              <SupplyBoard
                orders={orders}
                incomingFileStages={incomingFileStages}
                onStatusChange={updateStatus}
                onRefresh={fetchOrders}
                readOnly={supplyReadOnly}
              />
            </TabsContent>
          )}

          {showProduction && (
            <TabsContent value="production">
              <ProductionBoard
                orders={orders}
                onStatusChange={updateStatus}
                readOnly={productionReadOnly}
              />
            </TabsContent>
          )}

          {showWarehouse && (
            <TabsContent value="warehouse">
              <WarehousePanel orders={orders} onStatusChange={updateStatus} />
            </TabsContent>
          )}

          {showOrders && (
            <TabsContent value="finance">
              <FinancePanel orders={orders} />
            </TabsContent>
          )}
        </Tabs>
      </div>

      <OrderDetailDialog
        order={selectedOrder}
        files={orderFiles}
        defaultTab={dialogDefaultTab}
        userRoles={userRoles}
        onClose={() => { setSelectedOrder(null); setDialogDefaultTab("details"); }}
        onArchive={archiveOrder}
        onRestore={restoreOrder}
        onStatusChange={updateStatus}
      />

      <WindowsNotification
        notification={notification}
        onClose={() => setNotification(null)}
        onClick={() => {
          if (notification) {
            const order = orders.find((o) => o.id === notification.id);
            if (order) openOrderDetail(order);
          }
        }}
      />
    </Layout>
  );
}
