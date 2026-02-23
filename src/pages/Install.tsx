import { useState, useEffect } from "react";
import { Layout } from "@/components/Layout";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Download, Smartphone, Check, Share, MoreVertical } from "lucide-react";

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

export default function Install() {
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [installed, setInstalled] = useState(false);
  const [isIOS, setIsIOS] = useState(false);
  const [isStandalone, setIsStandalone] = useState(false);

  useEffect(() => {
    const ua = navigator.userAgent;
    setIsIOS(/iPad|iPhone|iPod/.test(ua));
    setIsStandalone(window.matchMedia("(display-mode: standalone)").matches);

    const handler = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
    };
    window.addEventListener("beforeinstallprompt", handler);

    window.addEventListener("appinstalled", () => setInstalled(true));

    return () => window.removeEventListener("beforeinstallprompt", handler);
  }, []);

  const handleInstall = async () => {
    if (!deferredPrompt) return;
    await deferredPrompt.prompt();
    const { outcome } = await deferredPrompt.userChoice;
    if (outcome === "accepted") setInstalled(true);
    setDeferredPrompt(null);
  };

  if (isStandalone) {
    return (
      <Layout>
        <div className="container flex items-center justify-center py-16">
          <Card className="w-full max-w-md text-center">
            <CardHeader>
              <div className="flex justify-center mb-3">
                <div className="h-16 w-16 rounded-2xl bg-primary/10 flex items-center justify-center">
                  <Check className="h-8 w-8 text-primary" />
                </div>
              </div>
              <CardTitle className="text-xl">Приложение установлено!</CardTitle>
              <CardDescription>
                Вы уже используете QazJihaz как приложение
              </CardDescription>
            </CardHeader>
          </Card>
        </div>
      </Layout>
    );
  }

  return (
    <Layout>
      <div className="container flex items-center justify-center py-12 px-4">
        <Card className="w-full max-w-md">
          <CardHeader className="text-center">
            <div className="flex justify-center mb-3">
              <div className="h-20 w-20 rounded-2xl bg-primary/10 flex items-center justify-center">
                <Smartphone className="h-10 w-10 text-primary" />
              </div>
            </div>
            <CardTitle className="text-2xl">Установить QazJihaz</CardTitle>
            <CardDescription className="text-base">
              Добавьте приложение на домашний экран для быстрого доступа
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-6">
            {installed ? (
              <div className="text-center py-4">
                <Check className="h-12 w-12 text-primary mx-auto mb-3" />
                <p className="text-lg font-medium">Приложение установлено!</p>
                <p className="text-sm text-muted-foreground mt-1">
                  Найдите QazJihaz на домашнем экране
                </p>
              </div>
            ) : deferredPrompt ? (
              <Button onClick={handleInstall} size="lg" className="w-full text-base h-12">
                <Download className="mr-2 h-5 w-5" />
                Установить приложение
              </Button>
            ) : isIOS ? (
              <div className="space-y-4">
                <p className="text-sm text-muted-foreground text-center">
                  Для установки на iPhone/iPad:
                </p>
                <div className="space-y-3">
                  <div className="flex items-start gap-3 p-3 rounded-lg bg-muted/50">
                    <div className="h-8 w-8 rounded-full bg-primary/10 flex items-center justify-center shrink-0 mt-0.5">
                      <Share className="h-4 w-4 text-primary" />
                    </div>
                    <div>
                      <p className="text-sm font-medium">1. Нажмите «Поделиться»</p>
                      <p className="text-xs text-muted-foreground">Иконка внизу экрана Safari</p>
                    </div>
                  </div>
                  <div className="flex items-start gap-3 p-3 rounded-lg bg-muted/50">
                    <div className="h-8 w-8 rounded-full bg-primary/10 flex items-center justify-center shrink-0 mt-0.5">
                      <Download className="h-4 w-4 text-primary" />
                    </div>
                    <div>
                      <p className="text-sm font-medium">2. «На экран Домой»</p>
                      <p className="text-xs text-muted-foreground">Прокрутите вниз и нажмите</p>
                    </div>
                  </div>
                  <div className="flex items-start gap-3 p-3 rounded-lg bg-muted/50">
                    <div className="h-8 w-8 rounded-full bg-primary/10 flex items-center justify-center shrink-0 mt-0.5">
                      <Check className="h-4 w-4 text-primary" />
                    </div>
                    <div>
                      <p className="text-sm font-medium">3. Нажмите «Добавить»</p>
                      <p className="text-xs text-muted-foreground">Приложение появится на экране</p>
                    </div>
                  </div>
                </div>
              </div>
            ) : (
              <div className="space-y-4">
                <p className="text-sm text-muted-foreground text-center">
                  Для установки на Android:
                </p>
                <div className="space-y-3">
                  <div className="flex items-start gap-3 p-3 rounded-lg bg-muted/50">
                    <div className="h-8 w-8 rounded-full bg-primary/10 flex items-center justify-center shrink-0 mt-0.5">
                      <MoreVertical className="h-4 w-4 text-primary" />
                    </div>
                    <div>
                      <p className="text-sm font-medium">1. Меню браузера (⋮)</p>
                      <p className="text-xs text-muted-foreground">Три точки в правом верхнем углу</p>
                    </div>
                  </div>
                  <div className="flex items-start gap-3 p-3 rounded-lg bg-muted/50">
                    <div className="h-8 w-8 rounded-full bg-primary/10 flex items-center justify-center shrink-0 mt-0.5">
                      <Download className="h-4 w-4 text-primary" />
                    </div>
                    <div>
                      <p className="text-sm font-medium">2. «Установить приложение»</p>
                      <p className="text-xs text-muted-foreground">Или «Добавить на главный экран»</p>
                    </div>
                  </div>
                </div>
              </div>
            )}

            <div className="border-t pt-4 space-y-2">
              <p className="text-xs font-medium text-center text-muted-foreground">Преимущества приложения:</p>
              <div className="grid grid-cols-2 gap-2">
                {["Быстрый запуск", "Работа офлайн", "Без App Store", "Push-уведомления"].map((f) => (
                  <div key={f} className="flex items-center gap-1.5 text-xs text-muted-foreground">
                    <Check className="h-3 w-3 text-primary shrink-0" />
                    {f}
                  </div>
                ))}
              </div>
            </div>
          </CardContent>
        </Card>
      </div>
    </Layout>
  );
}
