import { useState, useRef } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Paintbrush, Image, Palette, Upload, Trash2, Check } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import type { BackgroundConfig } from "@/hooks/useBackground";

const PRESET_GRADIENTS = [
  { name: "Битрикс тёмный", value: "linear-gradient(180deg, hsl(230 60% 28%) 0%, hsl(235 55% 22%) 40%, hsl(240 50% 18%) 100%)" },
  { name: "Полночь", value: "linear-gradient(135deg, hsl(220 40% 15%) 0%, hsl(230 50% 10%) 100%)" },
  { name: "Океан", value: "linear-gradient(180deg, hsl(200 60% 30%) 0%, hsl(210 70% 20%) 100%)" },
  { name: "Графит", value: "linear-gradient(180deg, hsl(0 0% 20%) 0%, hsl(0 0% 12%) 100%)" },
  { name: "Аметист", value: "linear-gradient(135deg, hsl(270 40% 30%) 0%, hsl(260 50% 18%) 100%)" },
  { name: "Закат", value: "linear-gradient(135deg, hsl(20 60% 25%) 0%, hsl(340 50% 20%) 100%)" },
  { name: "Изумруд", value: "linear-gradient(180deg, hsl(160 40% 25%) 0%, hsl(170 50% 15%) 100%)" },
  { name: "Светлый серый", value: "linear-gradient(135deg, hsl(214 40% 92%) 0%, hsl(220 30% 88%) 100%)" },
];

const PRESET_COLORS = [
  "#1a1f36", "#0f172a", "#1e293b", "#18181b", "#1c1917",
  "#172554", "#1e1b4b", "#312e81", "#0c4a6e", "#064e3b",
  "#422006", "#450a0a", "#f8fafc", "#e2e8f0", "#cbd5e1",
];

interface Props {
  currentBg: BackgroundConfig;
  onUpdate: (bg: BackgroundConfig) => Promise<void>;
}

export function BackgroundSettings({ currentBg, onUpdate }: Props) {
  const [uploading, setUploading] = useState(false);
  const [customGradient, setCustomGradient] = useState(
    currentBg.type === "gradient" ? currentBg.value : PRESET_GRADIENTS[0].value
  );
  const fileRef = useRef<HTMLInputElement>(null);

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith("image/")) {
      toast.error("Можно загружать только изображения");
      return;
    }

    setUploading(true);
    try {
      const ext = file.name.split(".").pop();
      const path = `bg_${Date.now()}.${ext}`;

      const { error: uploadErr } = await supabase.storage
        .from("site-backgrounds")
        .upload(path, file, { upsert: true });

      if (uploadErr) throw uploadErr;

      const { data: urlData } = supabase.storage
        .from("site-backgrounds")
        .getPublicUrl(path);

      await onUpdate({ type: "image", value: urlData.publicUrl });
      toast.success("Фон обновлён!");
    } catch (err: any) {
      toast.error("Ошибка загрузки: " + err.message);
    } finally {
      setUploading(false);
    }
  };

  const selectGradient = async (value: string) => {
    await onUpdate({ type: "gradient", value });
    toast.success("Фон обновлён!");
  };

  const selectColor = async (color: string) => {
    await onUpdate({ type: "color", value: color });
    toast.success("Фон обновлён!");
  };

  const applyCustomGradient = async () => {
    await onUpdate({ type: "gradient", value: customGradient });
    toast.success("Фон обновлён!");
  };

  const isActive = (type: string, value: string) =>
    currentBg.type === type && currentBg.value === value;

  return (
    <Card className="bg-card/80 backdrop-blur border-white/10">
      <CardHeader className="pb-3">
        <CardTitle className="text-lg flex items-center gap-2">
          <Paintbrush className="h-5 w-5 text-primary" />
          Настройка фона
        </CardTitle>
      </CardHeader>
      <CardContent>
        <Tabs defaultValue="gradients">
          <TabsList className="mb-4">
            <TabsTrigger value="gradients" className="text-xs">
              <Palette className="h-3.5 w-3.5 mr-1" /> Градиенты
            </TabsTrigger>
            <TabsTrigger value="colors" className="text-xs">
              <Paintbrush className="h-3.5 w-3.5 mr-1" /> Цвета
            </TabsTrigger>
            <TabsTrigger value="image" className="text-xs">
              <Image className="h-3.5 w-3.5 mr-1" /> Картинка
            </TabsTrigger>
          </TabsList>

          <TabsContent value="gradients" className="space-y-4">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {PRESET_GRADIENTS.map((g) => (
                <button
                  key={g.name}
                  onClick={() => selectGradient(g.value)}
                  className="relative rounded-lg h-16 border border-white/10 overflow-hidden transition-all hover:scale-105 hover:ring-2 hover:ring-primary"
                  style={{ background: g.value }}
                >
                  {isActive("gradient", g.value) && (
                    <div className="absolute inset-0 flex items-center justify-center bg-black/30">
                      <Check className="h-5 w-5 text-white" />
                    </div>
                  )}
                  <span className="absolute bottom-0.5 left-1 text-[10px] text-white/80 drop-shadow">
                    {g.name}
                  </span>
                </button>
              ))}
            </div>

            <div className="space-y-2">
              <Label className="text-xs text-muted-foreground">Свой CSS-градиент</Label>
              <div className="flex gap-2">
                <Input
                  value={customGradient}
                  onChange={(e) => setCustomGradient(e.target.value)}
                  placeholder="linear-gradient(135deg, #1a1f36 0%, #0f172a 100%)"
                  className="text-xs font-mono bg-background text-foreground placeholder:text-muted-foreground"
                />
                <Button size="sm" onClick={applyCustomGradient}>
                  Применить
                </Button>
              </div>
              <div
                className="h-10 rounded-md border border-white/10"
                style={{ background: customGradient }}
              />
            </div>
          </TabsContent>

          <TabsContent value="colors">
            <div className="grid grid-cols-5 sm:grid-cols-8 gap-2">
              {PRESET_COLORS.map((color) => (
                <button
                  key={color}
                  onClick={() => selectColor(color)}
                  className="relative rounded-lg h-12 border border-white/10 transition-all hover:scale-110 hover:ring-2 hover:ring-primary"
                  style={{ backgroundColor: color }}
                >
                  {isActive("color", color) && (
                    <div className="absolute inset-0 flex items-center justify-center">
                      <Check className="h-4 w-4 text-white drop-shadow" />
                    </div>
                  )}
                </button>
              ))}
            </div>
          </TabsContent>

          <TabsContent value="image" className="space-y-4">
            <input
              ref={fileRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={handleImageUpload}
            />
            <Button
              onClick={() => fileRef.current?.click()}
              disabled={uploading}
              className="w-full"
            >
              <Upload className="h-4 w-4 mr-2" />
              {uploading ? "Загрузка..." : "Загрузить изображение"}
            </Button>

            {currentBg.type === "image" && (
              <div className="relative rounded-lg overflow-hidden border border-white/10">
                <img
                  src={currentBg.value}
                  alt="Current background"
                  className="w-full h-32 object-cover"
                />
                <Button
                  variant="destructive"
                  size="sm"
                  className="absolute top-2 right-2"
                  onClick={() => selectGradient(PRESET_GRADIENTS[0].value)}
                >
                  <Trash2 className="h-3.5 w-3.5 mr-1" /> Убрать
                </Button>
              </div>
            )}

            <p className="text-xs text-muted-foreground">
              Рекомендуется изображение не менее 1920×1080 px. Поддерживаются JPG, PNG, WebP.
            </p>
          </TabsContent>
        </Tabs>
      </CardContent>
    </Card>
  );
}
