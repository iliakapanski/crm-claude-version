import { useEffect, useState, useContext, createContext } from "react";
import { supabase } from "@/integrations/supabase/client";

export type BackgroundConfig = {
  type: "gradient" | "color" | "image";
  value: string;
};

const DEFAULT_BG: BackgroundConfig = {
  type: "color",
  value: "hsl(220 20% 96%)",
};

export type BackgroundContextType = {
  bg: BackgroundConfig;
  updateBackground: (config: BackgroundConfig) => Promise<void>;
  refetch: () => Promise<void>;
};

export const BackgroundContext = createContext<BackgroundContextType | null>(null);

function sanitizeUrl(url: string): string {
  // Only allow http(s) and data URIs; strip anything suspicious
  if (/^(https?:\/\/|data:image\/)/.test(url)) {
    return url.replace(/['"()\\]/g, "");
  }
  return "";
}

function applyBackground(config: BackgroundConfig) {
  const body = document.body;
  if (config.type === "image") {
    const safeUrl = sanitizeUrl(config.value);
    if (safeUrl) {
      body.style.background = `url('${safeUrl}') center/cover no-repeat fixed`;
    }
  } else {
    body.style.background = config.value;
    body.style.backgroundAttachment = "fixed";
  }
}

// Used only inside Layout to create the single provider instance
export function useBackgroundProvider(): BackgroundContextType {
  const [bg, setBg] = useState<BackgroundConfig>(DEFAULT_BG);

  useEffect(() => {
    fetchBackground();
  }, []);

  useEffect(() => {
    applyBackground(bg);
  }, [bg]);

  const fetchBackground = async () => {
    const { data } = await supabase
      .from("site_settings")
      .select("value")
      .eq("key", "background")
      .single();
    if (data?.value) {
      setBg(data.value as unknown as BackgroundConfig);
    }
  };

  const updateBackground = async (config: BackgroundConfig) => {
    setBg(config);
    await supabase
      .from("site_settings")
      .update({ value: config as any, updated_at: new Date().toISOString() })
      .eq("key", "background");
  };

  return { bg, updateBackground, refetch: fetchBackground };
}

// Hook for consumers — falls back to standalone if used outside Layout (e.g. during SSR edge cases)
export function useBackground(): BackgroundContextType {
  const ctx = useContext(BackgroundContext);
  if (ctx) return ctx;

  // Fallback: standalone instance (no-op update so app doesn't crash)
  return {
    bg: DEFAULT_BG,
    updateBackground: async () => {},
    refetch: async () => {},
  };
}

