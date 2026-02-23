/**
 * Database Abstraction Layer — единый интерфейс доступа к данным.
 *
 * Сейчас: проксирует вызовы к Supabase Cloud.
 * При миграции в контур РК: заменить реализацию на прямой PostgreSQL
 * или Supabase Self-Hosted — без изменений в компонентах.
 *
 * Все компоненты должны импортировать функции из этого модуля,
 * а не напрямую из supabase client (кроме Auth — он остаётся в Supabase).
 */

import { supabase } from "@/integrations/supabase/client";
import type { Tables, TablesInsert, TablesUpdate } from "@/integrations/supabase/types";

// ─── Orders ──────────────────────────────────────────────────────────

export async function getOrders() {
  return supabase
    .from("orders")
    .select("*")
    .order("created_at", { ascending: false });
}

export async function getOrdersByUser(userId: string) {
  return supabase
    .from("orders")
    .select("*")
    .eq("user_id", userId)
    .order("created_at", { ascending: false });
}

export async function updateOrder(orderId: string, fields: TablesUpdate<"orders">) {
  return supabase
    .from("orders")
    .update(fields)
    .eq("id", orderId);
}

export async function insertOrder(order: TablesInsert<"orders">) {
  return supabase
    .from("orders")
    .insert(order)
    .select("id")
    .single();
}

export async function deleteOrder(orderId: string) {
  // Cascade: files → blanks → order
  await supabase.from("order_files").delete().eq("order_id", orderId);
  await supabase.from("order_blanks").delete().eq("order_id", orderId);
  return supabase.from("orders").delete().eq("id", orderId);
}

export async function deleteManyOrders(orderIds: string[]) {
  return Promise.all(orderIds.map((id) => deleteOrder(id)));
}

// ─── Order Files ─────────────────────────────────────────────────────

export async function getOrderFiles(orderId: string) {
  return supabase
    .from("order_files")
    .select("*")
    .eq("order_id", orderId);
}

export async function getAllOrderFiles() {
  return supabase.from("order_files").select("order_id, file_name");
}

export async function insertOrderFile(file: TablesInsert<"order_files">) {
  return supabase.from("order_files").insert(file);
}

export async function deleteOrderFile(fileId: string) {
  return supabase.from("order_files").delete().eq("id", fileId);
}

// ─── Order Blanks ────────────────────────────────────────────────────

export async function getOrderBlanks(orderId: string) {
  return supabase
    .from("order_blanks")
    .select("*")
    .eq("order_id", orderId)
    .order("blank_number", { ascending: true });
}

export async function getAllBlankTotals() {
  return supabase.from("order_blanks").select("order_id, total");
}

export async function insertOrderBlank(blank: TablesInsert<"order_blanks">) {
  return supabase.from("order_blanks").insert(blank);
}

export async function updateOrderBlank(blankId: string, fields: TablesUpdate<"order_blanks">) {
  return supabase.from("order_blanks").update(fields).eq("id", blankId);
}

export async function deleteOrderBlank(blankId: string) {
  return supabase.from("order_blanks").delete().eq("id", blankId);
}

// ─── Order Comments ──────────────────────────────────────────────────

export async function getOrderComments(orderId: string) {
  return supabase
    .from("order_comments")
    .select("*")
    .eq("order_id", orderId)
    .order("created_at", { ascending: true });
}

export async function getCommentsByStages(stages: string[]) {
  return supabase
    .from("order_comments")
    .select("order_id, stage")
    .in("stage", stages);
}

export async function insertComment(comment: TablesInsert<"order_comments">) {
  return supabase.from("order_comments").insert(comment);
}

// ─── Profiles ────────────────────────────────────────────────────────

export async function getProfile(userId: string) {
  return supabase
    .from("profiles")
    .select("full_name, phone")
    .eq("user_id", userId)
    .maybeSingle();
}

export async function upsertProfile(profile: TablesInsert<"profiles">) {
  return supabase
    .from("profiles")
    .upsert(profile, { onConflict: "user_id" });
}

// ─── Suppliers ───────────────────────────────────────────────────────

export async function getSuppliers() {
  return supabase
    .from("suppliers")
    .select("*")
    .order("name", { ascending: true });
}

export async function insertSupplier(supplier: TablesInsert<"suppliers">) {
  return supabase.from("suppliers").insert(supplier).select().single();
}

export async function updateSupplier(id: string, fields: TablesUpdate<"suppliers">) {
  return supabase.from("suppliers").update(fields).eq("id", id);
}

// ─── Supply Materials ────────────────────────────────────────────────

export async function getSupplyMaterials(orderId: string) {
  return supabase
    .from("supply_materials")
    .select("*")
    .eq("order_id", orderId);
}

// ─── Warehouse ───────────────────────────────────────────────────────

export async function getWarehouseItems() {
  return supabase
    .from("warehouse_items")
    .select("*")
    .order("name", { ascending: true });
}

export async function insertWarehouseItem(item: TablesInsert<"warehouse_items">) {
  return supabase.from("warehouse_items").insert(item).select().single();
}

export async function updateWarehouseItem(id: string, fields: TablesUpdate<"warehouse_items">) {
  return supabase.from("warehouse_items").update(fields).eq("id", id);
}

// ─── Site Settings ───────────────────────────────────────────────────

export async function getSetting(key: string) {
  return supabase
    .from("site_settings")
    .select("value")
    .eq("key", key)
    .single();
}

export async function updateSetting(key: string, value: unknown) {
  return supabase
    .from("site_settings")
    .update({ value: value as any, updated_at: new Date().toISOString() })
    .eq("key", key);
}

// ─── User Roles ──────────────────────────────────────────────────────

export async function getUserRoles(userId: string) {
  return supabase
    .from("user_roles")
    .select("role")
    .eq("user_id", userId);
}

// ─── Storage (файлы заказов) ─────────────────────────────────────────

export async function uploadFile(bucket: string, path: string, file: File | Blob) {
  return supabase.storage.from(bucket).upload(path, file);
}

export async function getSignedUrl(bucket: string, path: string, expiresIn = 3600) {
  return supabase.storage.from(bucket).createSignedUrl(path, expiresIn);
}

export async function deleteStorageFile(bucket: string, paths: string[]) {
  return supabase.storage.from(bucket).remove(paths);
}

// ─── RPC ─────────────────────────────────────────────────────────────

export async function linkOrdersByEmail(userId: string, email: string) {
  return supabase.rpc("link_orders_by_email", {
    _user_id: userId,
    _email: email,
  });
}

// ─── Realtime ────────────────────────────────────────────────────────

export function subscribeToOrders(onInsert: (order: Tables<"orders">) => void) {
  return supabase
    .channel("orders-realtime")
    .on(
      "postgres_changes",
      { event: "INSERT", schema: "public", table: "orders" },
      (payload) => onInsert(payload.new as Tables<"orders">)
    )
    .subscribe();
}

export function unsubscribe(channel: ReturnType<typeof supabase.channel>) {
  return supabase.removeChannel(channel);
}
