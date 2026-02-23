import { useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { Layout } from "@/components/Layout";
import { BackgroundSettings } from "@/components/admin/BackgroundSettings";
import { useAuth } from "@/hooks/useAuth";
import { useBackground } from "@/hooks/useBackground";

// Must be rendered as a child of <Layout> so BackgroundContext is available
function SettingsContent() {
  const navigate = useNavigate();
  const { user, loading: authLoading, rolesLoading, isAdmin } = useAuth();
  const { bg, updateBackground } = useBackground();

  useEffect(() => {
    if (authLoading || rolesLoading) return;
    if (!user || !isAdmin) {
      navigate("/admin", { replace: true });
    }
  }, [authLoading, rolesLoading, user, isAdmin, navigate]);

  if (authLoading || rolesLoading) {
    return (
      <div className="container py-16 flex items-center justify-center">
        <div className="text-muted-foreground text-sm">Проверка доступа...</div>
      </div>
    );
  }

  if (!isAdmin) return null;

  return (
    <div className="container py-6 max-w-2xl">
      <h1 className="text-2xl font-bold mb-6 text-foreground">Настройки</h1>
      <BackgroundSettings currentBg={bg} onUpdate={updateBackground} />
    </div>
  );
}

export default function Settings() {
  return (
    <Layout>
      <SettingsContent />
    </Layout>
  );
}


