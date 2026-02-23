import { Header } from "@/components/Header";
import { useAuth } from "@/hooks/useAuth";
import { useInactivityTimeout } from "@/hooks/useInactivityTimeout";
import { useBackgroundProvider, BackgroundContext } from "@/hooks/useBackground";

export function Layout({ children }: { children: React.ReactNode }) {
  const { user } = useAuth();
  useInactivityTimeout(!!user);
  const bgCtx = useBackgroundProvider(); // single instance

  return (
    <BackgroundContext.Provider value={bgCtx}>
      <div className="min-h-screen flex flex-col">
        <Header />
        <main className="flex-1">{children}</main>
      </div>
    </BackgroundContext.Provider>
  );
}


