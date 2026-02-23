import { useState, useEffect } from "react";
import { useNavigate, Link } from "react-router-dom";
import { Layout } from "@/components/Layout";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { useToast } from "@/hooks/use-toast";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { UserCircle2, LogIn } from "lucide-react";

export default function ClientLogin() {
  const navigate = useNavigate();
  const { toast } = useToast();
  const { user, loading: authLoading } = useAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [loading, setLoading] = useState(false);
  const [mode, setMode] = useState<"login" | "register">("login");

  // Redirect if already logged in
  useEffect(() => {
    if (!authLoading && user) {
      navigate("/cabinet");
    }
  }, [user, authLoading, navigate]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);

    if (mode === "register") {
      const { data, error } = await supabase.auth.signUp({
        email,
        password,
      });

      if (error) {
        const description = error.message.includes("already registered")
          ? "Email уже зарегистрирован. Попробуйте войти."
          : "Ошибка при регистрации. Проверьте данные.";
        toast({ title: "Ошибка", description, variant: "destructive" });
      } else if (data.user) {
        // Save name and phone to profile
        if (name.trim() || phone.trim()) {
          await supabase
            .from("profiles")
            .upsert({ user_id: data.user.id, full_name: name.trim() || null, phone: phone.trim() || null });
        }
        toast({ title: "Добро пожаловать!", description: "Аккаунт создан" });
        navigate("/cabinet");
      }
    } else {
      const { error } = await supabase.auth.signInWithPassword({ email, password });
      if (error) {
        toast({ title: "Ошибка", description: "Неверный email или пароль", variant: "destructive" });
      }
      // On success: useEffect with useAuth will redirect to /cabinet automatically
      setLoading(false);
    }
  };

  return (
    <Layout>
      <div className="container flex items-center justify-center py-16">
        <Card className="w-full max-w-md">
          <CardHeader className="text-center">
            <div className="flex justify-center mb-2">
              <UserCircle2 className="h-10 w-10 text-primary" />
            </div>
            <CardTitle className="text-2xl">
              {mode === "login" ? "Личный кабинет" : "Регистрация"}
            </CardTitle>
            <CardDescription>
              {mode === "login"
                ? "Войдите чтобы отслеживать свои заказы"
                : "Создайте аккаунт — больше не нужно вводить данные каждый раз"}
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSubmit} className="space-y-4">
              {mode === "register" && (
                <>
                  <div className="space-y-2">
                    <Label htmlFor="name">Ваше имя</Label>
                    <Input
                      id="name"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="Иван Иванов"
                      maxLength={100}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="phone">Телефон</Label>
                    <Input
                      id="phone"
                      type="tel"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      placeholder="+7 (999) 123-45-67"
                      maxLength={30}
                    />
                  </div>
                </>
              )}
              <div className="space-y-2">
                <Label htmlFor="email">Email</Label>
                <Input
                  id="email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                  maxLength={255}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="password">Пароль</Label>
                <Input
                  id="password"
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                  minLength={6}
                />
              </div>
              <Button type="submit" className="w-full" disabled={loading}>
                <LogIn className="mr-2 h-4 w-4" />
                {loading
                  ? (mode === "login" ? "Вход..." : "Регистрация...")
                  : (mode === "login" ? "Войти" : "Зарегистрироваться")}
              </Button>
            </form>

            <div className="mt-4 text-center text-sm text-muted-foreground">
              {mode === "login" ? "Ещё нет аккаунта?" : "Уже есть аккаунт?"}{" "}
              <button
                type="button"
                onClick={() => setMode(mode === "login" ? "register" : "login")}
                className="text-primary underline hover:no-underline"
              >
                {mode === "login" ? "Зарегистрироваться" : "Войти"}
              </button>
            </div>

            <div className="mt-6 pt-4 border-t text-center text-xs text-muted-foreground">
              Вы менеджер?{" "}
              <Link to="/login" className="text-primary underline hover:no-underline">
                Войти в панель управления
              </Link>
            </div>
          </CardContent>
        </Card>
      </div>
    </Layout>
  );
}
