import { useState, useEffect, useRef } from "react";
import { supabase } from "@/integrations/supabase/client";
import type { User, Session } from "@supabase/supabase-js";

export type StaffRole = "admin" | "manager" | "constructor" | "supply" | "production" | "warehouse";

// Which kanban columns each role can edit (move orders in/out)
export const ROLE_COLUMN_MAP: Record<StaffRole, string[]> = {
  admin: ["received", "clarifying", "constructor", "supply", "production", "warehouse", "issued"],
  manager: ["received", "clarifying"],
  constructor: ["constructor"],
  supply: ["supply"],
  production: ["production"],
  warehouse: ["warehouse", "issued"],
};

export function useAuth() {
  const [user, setUser] = useState<User | null>(null);
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(true);
  const [rolesLoading, setRolesLoading] = useState(true);
  const [userRoles, setUserRoles] = useState<StaffRole[]>([]);
  const lastRoleCheckId = useRef<string | null>(null);

  const isAdmin = userRoles.includes("admin");
  const isManager = userRoles.includes("manager");
  const isStaff = userRoles.length > 0;

  // Columns this user can edit
  const editableColumns = userRoles.flatMap((r) => ROLE_COLUMN_MAP[r]);

  const checkRoles = async (userId: string, retry = true) => {
    lastRoleCheckId.current = userId;
    setRolesLoading(true);
    try {
      const { data, error } = await supabase
        .from("user_roles")
        .select("role")
        .eq("user_id", userId);

      if (error) {
        // If JWT expired, try refreshing session once
        if (retry && error.message?.includes("JWT")) {
          const { data: refreshData } = await supabase.auth.refreshSession();
          if (refreshData?.session) {
            lastRoleCheckId.current = null; // allow re-check
            return checkRoles(userId, false);
          }
        }
        throw error;
      }

      const roles = (data || []).map((r) => r.role as StaffRole);
      setUserRoles(roles);
    } catch {
      setUserRoles([]);
      lastRoleCheckId.current = null; // allow retry on next attempt
    } finally {
      setRolesLoading(false);
    }
  };

  useEffect(() => {
    const { data: { subscription } } = supabase.auth.onAuthStateChange(
      (_event, session) => {
        setSession(session);
        setUser(session?.user ?? null);
        if (session?.user) {
          checkRoles(session.user.id);
        } else {
          lastRoleCheckId.current = null;
          setUserRoles([]);
          setRolesLoading(false);
        }
      }
    );

    supabase.auth.getSession().then(({ data: { session } }) => {
      setSession(session);
      setUser(session?.user ?? null);
      if (session?.user) {
        checkRoles(session.user.id);
      } else {
        setRolesLoading(false);
      }
      setLoading(false);
    });

    return () => subscription.unsubscribe();
  }, []);

  const signOut = async () => {
    lastRoleCheckId.current = null;
    await supabase.auth.signOut();
  };

  return { user, session, loading, rolesLoading, isManager, isAdmin, isStaff, userRoles, editableColumns, signOut };
}
