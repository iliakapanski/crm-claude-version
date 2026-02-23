import { Link } from "react-router-dom";
import { LogIn, LogOut, UserCircle2, LayoutDashboard, Settings } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/hooks/useAuth";

export function Header() {
  const { user, isManager, isAdmin, isStaff, userRoles, signOut } = useAuth();

  const getRoleLabel = () => {
    const labels: Record<string, string> = {
      admin: "Админ",
      manager: "Менеджер",
      constructor: "Конструктор",
      supply: "Снабжение",
      production: "Производство",
      warehouse: "Склад",
    };
    if (userRoles.length > 0) {
      return userRoles.map((r) => labels[r] || r).join(", ");
    }
    return "Клиент";
  };

  return (
    <header className="border-b border-white/10 bg-white/5 backdrop-blur-md sticky top-0 z-50">
      <div className="container px-3 sm:px-6 flex h-12 sm:h-14 items-center justify-between">
        <Link to="/" className="flex items-center gap-2 group">
          <span className="text-base sm:text-lg font-bold tracking-tight text-foreground">
            QazJihaz
          </span>
        </Link>

        <div className="flex items-center gap-1.5 sm:gap-2">
          {user ? (
            <>
              <span className="text-[10px] sm:text-xs text-muted-foreground hidden md:flex items-center gap-1.5">
                <span className="max-w-[120px] lg:max-w-none truncate">{user.email}</span>
                <span className="text-primary font-medium">· {getRoleLabel()}</span>
              </span>
              <span className="text-[10px] text-primary font-medium flex md:hidden items-center">
                {getRoleLabel()}
              </span>
              {isStaff ? (
                <>
                  <Button variant="default" size="sm" asChild className="text-xs h-7 sm:h-8 px-2 sm:px-3">
                    <Link to="/admin">
                      <LayoutDashboard className="h-3.5 w-3.5 sm:mr-1.5" />
                      <span className="hidden sm:inline">Воронка</span>
                    </Link>
                  </Button>
                  {isAdmin && (
                    <Button variant="ghost" size="sm" asChild className="text-muted-foreground hover:text-foreground h-7 sm:h-8 w-7 sm:w-8 p-0">
                      <Link to="/settings" title="Настройки">
                        <Settings className="h-4 w-4" />
                      </Link>
                    </Button>
                  )}
                </>
              ) : (
                <Button variant="default" size="sm" asChild className="text-xs h-7 sm:h-8 px-2 sm:px-3">
                  <Link to="/cabinet">
                    <UserCircle2 className="h-3.5 w-3.5 sm:mr-1.5" />
                    <span className="hidden sm:inline">Мои заказы</span>
                  </Link>
                </Button>
              )}
              <Button variant="ghost" size="sm" onClick={signOut}
                className="text-muted-foreground hover:text-destructive text-xs h-7 sm:h-8 w-7 sm:w-auto p-0 sm:px-2">
                <LogOut className="h-3.5 w-3.5" />
                <span className="hidden sm:inline ml-1">Выйти</span>
              </Button>
            </>
          ) : (
            <div className="flex items-center gap-1.5 sm:gap-2">
              <Button variant="default" size="sm" asChild className="text-xs h-7 sm:h-8">
                <Link to="/client-login">
                  <UserCircle2 className="mr-1 h-3.5 w-3.5" />
                  Войти
                </Link>
              </Button>
              <Button variant="ghost" size="sm" asChild
                className="hidden sm:flex text-xs text-muted-foreground h-8">
                <Link to="/login">Для сотрудников</Link>
              </Button>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
