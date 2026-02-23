import { useState } from "react";
import { Link } from "react-router-dom";
import { PlusCircle, AlertTriangle, Layers, TreePine, ShoppingBag, UserCircle2, LayoutDashboard, FileText, Download } from "lucide-react";
import { Layout } from "@/components/Layout";
import logoImg from "@/assets/logo-qazjihaz-inverted.png";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/hooks/useAuth";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { PRICE_LIST, CATEGORIES } from "@/lib/priceList";
import { downloadPriceListPdf } from "@/components/admin/ReadOnlyPriceList";

const CATEGORY_COLORS: Record<string, string> = {
  "Распил листами": "bg-[hsl(200,40%,85%)]",
  "Кромление": "bg-[hsl(200,40%,85%)]",
  "Пазы": "bg-[hsl(200,40%,85%)]",
  "Присадка отверстий": "bg-[hsl(200,40%,85%)]",
  "Распил деталями": "bg-[hsl(200,40%,85%)]",
  "Прочие услуги": "bg-[hsl(45,60%,88%)]",
  "Шпонирование": "bg-[hsl(200,40%,85%)]",
  "Фасады": "bg-[hsl(140,30%,85%)]",
  "Фасады — фрезеровка": "bg-[hsl(140,30%,85%)]",
  "Готовые фасады (шпон)": "bg-[hsl(35,50%,88%)]",
  "Готовые фасады (крашеные)": "bg-[hsl(35,50%,88%)]",
  "Готовые фасады (крашеные + фреза)": "bg-[hsl(35,50%,88%)]",
  "Проектирование": "bg-[hsl(200,40%,85%)]",
};

const orderCards = [
  {
    type: "small_order",
    title: "Мелкий заказ",
    subtitle: "Быстрое оформление",
    icon: ShoppingBag,
    color: "hsl(262 60% 55%)",
    bgColor: "hsl(262 60% 55% / 0.06)",
    borderColor: "hsl(0 0% 0% / 0.7)",
    fullWidth: true,
  },
  {
    type: "new_order",
    title: "Новый заказ",
    subtitle: "Корпусная мебель",
    icon: PlusCircle,
    color: "hsl(152 60% 42%)",
    bgColor: "hsl(152 60% 42% / 0.06)",
    borderColor: "hsl(0 0% 0% / 0.7)",
  },
  {
    type: "facades_order",
    title: "Фасады",
    subtitle: "Производство фасадов",
    icon: Layers,
    color: "hsl(220 70% 50%)",
    bgColor: "hsl(220 70% 50% / 0.06)",
    borderColor: "hsl(0 0% 0% / 0.7)",
  },
  {
    type: "veneer_order",
    title: "Шпонирование",
    subtitle: "Шпонирование деталей",
    icon: TreePine,
    color: "hsl(38 92% 45%)",
    bgColor: "hsl(38 92% 45% / 0.06)",
    borderColor: "hsl(0 0% 0% / 0.7)",
  },
  {
    type: "reclamation",
    title: "Рекламация",
    subtitle: "Сообщить о проблеме",
    icon: AlertTriangle,
    color: "hsl(0 72% 51%)",
    bgColor: "hsl(0 72% 51% / 0.06)",
    borderColor: "hsl(0 0% 0% / 0.7)",
  },
];

export default function Index() {
  const { user, isManager, isAdmin } = useAuth();
  const isStaff = isManager || isAdmin;
  const [showPrice, setShowPrice] = useState(false);

  return (
    <Layout>
      <div className="min-h-[calc(100vh-3.5rem)] flex flex-col">
        <div className="container flex-1 py-12 md:py-20">
          {/* Hero */}
          <div className="mx-auto max-w-2xl text-center mb-12">
            <Link to="/about" className="inline-block mb-6">
              <img src={logoImg} alt="QazJihaz логотип"
                className="h-16 sm:h-20 w-auto mx-auto hover:opacity-90 transition-opacity"
                style={{ mixBlendMode: "multiply" }} />
            </Link>

            <h1 className="text-2xl sm:text-3xl font-bold text-foreground mb-3">
              Контрактное производство<br />корпусной мебели
            </h1>

            <p className="text-muted-foreground text-sm sm:text-base max-w-lg mx-auto leading-relaxed mb-6">
              Оформите заказ на просчет проекта, производство фасадов,
              шпонирование деталей или подайте рекламацию
            </p>

            {!user && (
              <Button asChild variant="outline" size="sm" className="text-xs">
                <Link to="/client-login">
                  <UserCircle2 className="mr-1.5 h-4 w-4" />
                  Войти в личный кабинет
                </Link>
              </Button>
            )}
            {user && !isStaff && (
              <Button asChild size="sm" className="text-xs">
                <Link to="/cabinet">
                  <LayoutDashboard className="mr-1.5 h-4 w-4" />
                  Мои заказы
                </Link>
              </Button>
            )}
          </div>

          {/* Order cards */}
          <div className="grid gap-3 grid-cols-2 max-w-2xl mx-auto">
            {orderCards.map((card) => {
              const Icon = card.icon;
              return (
                <Link
                  key={card.type}
                  to={`/order?type=${card.type}`}
                  className={`group relative flex flex-col items-center justify-center gap-2.5 p-6 sm:p-8 text-center rounded-xl border bg-card shadow-card card-hover outline-none focus:outline-none ${card.fullWidth ? 'col-span-2' : ''}`}
                  style={{
                    borderColor: card.borderColor,
                    background: card.bgColor,
                  }}
                >
                  <Icon
                    className="h-8 w-8 sm:h-9 sm:w-9 transition-transform duration-200 group-hover:scale-110"
                    style={{ color: card.color }}
                    strokeWidth={1.5}
                  />
                  <div>
                    <h2 className="text-sm sm:text-base font-semibold mb-0.5" style={{ color: card.color }}>
                      {card.title}
                    </h2>
                    <p className="text-xs text-muted-foreground">{card.subtitle}</p>
                  </div>
                </Link>
              );
            })}
          </div>

          {/* Price list button */}
          <div className="max-w-2xl mx-auto mt-6 text-center">
            <Button
              variant="outline"
              size="lg"
              className="w-full border-[1.5px] border-[hsl(0_0%_0%/0.7)] text-foreground font-semibold"
              onClick={() => setShowPrice(true)}
            >
              <FileText className="mr-2 h-5 w-5" />
              Прайс-лист услуг
            </Button>
          </div>
        </div>

        {/* Price list dialog */}
        <Dialog open={showPrice} onOpenChange={setShowPrice}>
          <DialogContent className="max-w-3xl max-h-[85vh] overflow-hidden flex flex-col p-0">
            <DialogHeader className="px-6 pt-5 pb-3 flex flex-row items-center justify-between">
              <DialogTitle className="text-xl">Прайс-лист услуг QazJihaz</DialogTitle>
              <Button variant="outline" size="sm" className="h-8 text-xs gap-1.5" onClick={() => downloadPriceListPdf()}>
                <Download className="h-3.5 w-3.5" /> Скачать PDF
              </Button>
            </DialogHeader>
            <div className="overflow-y-auto flex-1">
              {/* Table header */}
              <div
                className="grid bg-muted/50 border-y text-[11px] font-bold text-foreground sticky top-0 z-10"
                style={{ gridTemplateColumns: "1fr 70px 90px" }}
              >
                <div className="px-4 py-2">Наименование услуги</div>
                <div className="px-2 py-2 text-center">Ед. изм.</div>
                <div className="px-4 py-2 text-right">Цена, тг</div>
              </div>
              {CATEGORIES.map((cat) => (
                <div key={cat}>
                  <div className={`px-4 py-2 text-[12px] font-bold text-foreground border-b ${CATEGORY_COLORS[cat] || "bg-muted/30"}`}>
                    {cat}
                  </div>
                  {PRICE_LIST.filter((i) => i.category === cat).map((item, idx) => (
                    <div
                      key={item.id}
                      className={`grid items-center text-[12px] border-b ${idx % 2 === 0 ? "bg-background" : "bg-muted/15"}`}
                      style={{ gridTemplateColumns: "1fr 70px 90px" }}
                    >
                      <div className="px-4 py-1.5">{item.name}</div>
                      <div className="px-2 py-1.5 text-center text-muted-foreground">{item.unit}</div>
                      <div className="px-4 py-1.5 text-right font-mono font-medium">{item.price.toLocaleString("ru-RU")}</div>
                    </div>
                  ))}
                </div>
              ))}
            </div>
          </DialogContent>
        </Dialog>

        {/* Footer */}
        <div className="py-6 text-center">
          <a href="https://furniture-brief-app.lovable.app" target="_blank" rel="noopener noreferrer"
            className="text-xs font-bold text-muted-foreground hover:text-foreground transition-colors">
            QazJihaz © 2026
          </a>
        </div>
      </div>
    </Layout>
  );
}
