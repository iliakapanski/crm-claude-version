const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
const supabaseKey = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;

const headers = {
  "Content-Type": "application/json",
  "apikey": supabaseKey,
  "Authorization": `Bearer ${supabaseKey}`,
};

export async function supabaseFetch<T = unknown>(
  table: string,
  options?: {
    method?: string;
    body?: unknown;
    query?: string;
    prefer?: string;
  }
): Promise<{ data: T | null; error: string | null }> {
  const method = options?.method || "GET";
  const queryStr = options?.query || "";
  const url = `${supabaseUrl}/rest/v1/${table}${queryStr ? `?${queryStr}` : ""}`;

  try {
    const reqHeaders: Record<string, string> = { ...headers };
    if (options?.prefer) {
      reqHeaders["Prefer"] = options.prefer;
    }

    const response = await fetch(url, {
      method,
      headers: reqHeaders,
      body: options?.body ? JSON.stringify(options.body) : undefined,
    });

    if (!response.ok) {
      const errorText = await response.text();
      console.error(`Supabase API error [${method} ${table}]:`, response.status, errorText);
      return { data: null, error: errorText };
    }

    if (response.status === 204 || (method === "POST" && !options?.prefer?.includes("return=representation"))) {
      return { data: null, error: null };
    }

    const data = await response.json();
    return { data, error: null };
  } catch (err: any) {
    console.error(`Supabase fetch error [${method} ${table}]:`, err);
    return { data: null, error: err.message };
  }
}
