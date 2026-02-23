export interface PriceItem {
  id: string;
  category: string;
  name: string;
  unit: string;
  price: number;
}

export const PRICE_LIST: PriceItem[] = [
  // Распил листами
  { id: "cut_mdf_ldsp_6_16", category: "Распил листами", name: "Распил МДФ/ЛДСП 6–16 мм", unit: "лист", price: 2200 },
  { id: "cut_hdf", category: "Распил листами", name: "Распил ХДФ", unit: "лист", price: 1760 },
  { id: "cut_mdf_ldsp_18_32", category: "Распил листами", name: "Распил МДФ/ЛДСП 18–32 мм", unit: "лист", price: 2900 },

  // Кромление
  { id: "edge_08_19", category: "Кромление", name: "Кромка 0,8–1,1×19 мм с прифуговкой", unit: "м.п.", price: 250 },
  { id: "edge_36_42", category: "Кромление", name: "Кромка 36–42 мм с прифуговкой", unit: "м.п.", price: 440 },
  { id: "edge_curved_16_20", category: "Кромление", name: "Кромление криволинейное ЛДСП 16–20 мм", unit: "м.п.", price: 385 },
  { id: "edge_curved_21_32", category: "Кромление", name: "Кромление криволинейное ЛДСП 21–32 мм", unit: "м.п.", price: 660 },
  { id: "edge_table", category: "Кромление", name: "Кромление столешницы 26–40", unit: "м.п.", price: 1100 },

  // Пазы
  { id: "groove_4", category: "Пазы", name: "Паз/четверть по пласти, ширина 4 мм", unit: "м.п.", price: 150 },
  { id: "groove_5_12", category: "Пазы", name: "Паз/четверть по пласти, ширина 5–12 мм", unit: "м.п.", price: 385 },
  { id: "groove_13_17", category: "Пазы", name: "Паз/четверть по пласти, ширина 13–17 мм", unit: "м.п.", price: 550 },

  // Присадка отверстий
  { id: "hole_3_10", category: "Присадка отверстий", name: "Отверстие Ø 3–10 мм", unit: "шт.", price: 55 },
  { id: "hole_11_25", category: "Присадка отверстий", name: "Отверстие Ø 11–25 мм", unit: "шт.", price: 110 },
  { id: "hole_35", category: "Присадка отверстий", name: "Отверстие Ø 35 мм", unit: "шт.", price: 165 },

  // Распил деталями
  { id: "cut_detail_18", category: "Распил деталями", name: "Рез до 18 мм", unit: "шт.", price: 330 },
  { id: "cut_detail_19_70", category: "Распил деталями", name: "Рез 19–70 мм", unit: "шт.", price: 550 },
  { id: "cut_angle", category: "Распил деталями", name: "Рез угловой / косой", unit: "шт.", price: 550 },

  // Прочие услуги
  { id: "glue", category: "Прочие услуги", name: "Склеивание деталей", unit: "м.кв.", price: 1870 },
  { id: "mill_lsp_8_16", category: "Прочие услуги", name: "Фрезеровка на ЛДСП/МДФ 8–16 мм", unit: "м.п.", price: 1320 },
  { id: "mill_table", category: "Прочие услуги", name: "Фрезеровка радиуса столешницы 26–40 мм", unit: "шт.", price: 2750 },
  { id: "unload", category: "Прочие услуги", name: "Выгрузка материала (за 1 лист)", unit: "шт.", price: 550 },
  { id: "wrap", category: "Прочие услуги", name: "Упаковка в стрейч-плёнку (за 1 лист)", unit: "шт.", price: 1100 },

  // Шпонирование
  { id: "veneer_1side", category: "Шпонирование", name: "Облицовка шпоном с 1 стороны", unit: "м.кв.", price: 3850 },
  { id: "veneer_1side_big", category: "Шпонирование", name: "Облицовка шпоном 2800×2070 с 1 стороны", unit: "лист", price: 17600 },
  { id: "veneer_cut", category: "Шпонирование", name: "Торцовка шпона на станке (за пачку)", unit: "шт.", price: 2200 },

  // Фасады — кромление шпоном
  { id: "facade_edge_straight", category: "Фасады", name: "Кромление шпоном по прямой", unit: "м.п.", price: 275 },
  { id: "facade_edge_curved", category: "Фасады", name: "Кромление шпоном по кривой", unit: "м.п.", price: 550 },
  { id: "facade_press_no_glue", category: "Фасады", name: "Жим в прессе без клея", unit: "шт.", price: 2200 },
  { id: "facade_press_glue", category: "Фасады", name: "Жим в прессе с клеем", unit: "шт.", price: 2750 },
  { id: "facade_shirt_straight", category: "Фасады", name: "Набор рубашки (прямая)", unit: "м.кв.", price: 1760 },

  // Фасады — фрезеровка
  { id: "facade_mill_simple", category: "Фасады — фрезеровка", name: "Фрезеровка простая", unit: "м.кв.", price: 8500 },
  { id: "facade_mill_complex", category: "Фасады — фрезеровка", name: "Фрезеровка сложная", unit: "м.кв.", price: 11000 },

  // Готовые фасады — шпон
  { id: "ready_mdf16_veneer_paper", category: "Готовые фасады (шпон)", name: "МДФ 16 шпон + бумага (Дуб/Ясень)", unit: "м.кв.", price: 45000 },
  { id: "ready_mdf16_lam_veneer", category: "Готовые фасады (шпон)", name: "МДФ 16 лам + шпон", unit: "м.кв.", price: 45500 },
  { id: "ready_mdf16_veneer_veneer", category: "Готовые фасады (шпон)", name: "МДФ 16 шпон + шпон", unit: "м.кв.", price: 77500 },
  { id: "ready_mdf18_veneer_paper", category: "Готовые фасады (шпон)", name: "МДФ 18 шпон + бумага", unit: "м.кв.", price: 46000 },
  { id: "ready_mdf18_lam_veneer", category: "Готовые фасады (шпон)", name: "МДФ 18 лам + шпон", unit: "м.кв.", price: 47500 },
  { id: "ready_mdf18_veneer_veneer", category: "Готовые фасады (шпон)", name: "МДФ 18 шпон + шпон", unit: "м.кв.", price: 78500 },

  // Готовые фасады — крашеные
  { id: "ready_mdf16_paint_1", category: "Готовые фасады (крашеные)", name: "МДФ 16 краска с 1 стороны", unit: "м.кв.", price: 29000 },
  { id: "ready_mdf16_paint_2", category: "Готовые фасады (крашеные)", name: "МДФ 16 краска с 2 сторон", unit: "м.кв.", price: 49500 },
  { id: "ready_mdf16_lam_paint_1", category: "Готовые фасады (крашеные)", name: "МДФ 16 лам краска с 1 стороны", unit: "м.кв.", price: 30500 },
  { id: "ready_mdf16_lam_paint_2", category: "Готовые фасады (крашеные)", name: "МДФ 16 лам краска с 2 сторон", unit: "м.кв.", price: 51000 },
  { id: "ready_mdf18_paint_1", category: "Готовые фасады (крашеные)", name: "МДФ 18 краска с 1 стороны", unit: "м.кв.", price: 30000 },
  { id: "ready_mdf18_paint_2", category: "Готовые фасады (крашеные)", name: "МДФ 18 краска с 2 сторон", unit: "м.кв.", price: 50500 },
  { id: "ready_mdf18_lam_paint_1", category: "Готовые фасады (крашеные)", name: "МДФ 18 лам краска с 1 стороны", unit: "м.кв.", price: 32500 },
  { id: "ready_mdf18_lam_paint_2", category: "Готовые фасады (крашеные)", name: "МДФ 18 лам краска с 2 сторон", unit: "м.кв.", price: 53500 },

  // Готовые фасады — крашеные с фрезеровкой
  { id: "ready_mdf16_lam_p1_simple", category: "Готовые фасады (крашеные + фреза)", name: "МДФ 16 лам краска 1ст. фреза простая", unit: "м.кв.", price: 38000 },
  { id: "ready_mdf16_lam_p2_simple", category: "Готовые фасады (крашеные + фреза)", name: "МДФ 16 лам краска 2ст. фреза простая", unit: "м.кв.", price: 58500 },
  { id: "ready_mdf16_lam_p1_complex", category: "Готовые фасады (крашеные + фреза)", name: "МДФ 16 лам краска 1ст. фреза сложная", unit: "м.кв.", price: 51500 },
  { id: "ready_mdf16_lam_p2_complex", category: "Готовые фасады (крашеные + фреза)", name: "МДФ 16 лам краска 2ст. фреза сложная", unit: "м.кв.", price: 72000 },
  { id: "ready_mdf18_lam_p1_simple", category: "Готовые фасады (крашеные + фреза)", name: "МДФ 18 лам краска 1ст. фреза простая", unit: "м.кв.", price: 40000 },
  { id: "ready_mdf18_lam_p2_simple", category: "Готовые фасады (крашеные + фреза)", name: "МДФ 18 лам краска 2ст. фреза простая", unit: "м.кв.", price: 61000 },
  { id: "ready_mdf18_lam_p1_complex", category: "Готовые фасады (крашеные + фреза)", name: "МДФ 18 лам краска 1ст. фреза сложная", unit: "м.кв.", price: 54000 },
  { id: "ready_mdf18_lam_p2_complex", category: "Готовые фасады (крашеные + фреза)", name: "МДФ 18 лам краска 2ст. фреза сложная", unit: "м.кв.", price: 74500 },
  { id: "ready_mdf22_lam_p1_simple", category: "Готовые фасады (крашеные + фреза)", name: "МДФ 22 лам краска 1ст. фреза простая", unit: "м.кв.", price: 42500 },
  { id: "ready_mdf22_lam_p2_simple", category: "Готовые фасады (крашеные + фреза)", name: "МДФ 22 лам краска 2ст. фреза простая", unit: "м.кв.", price: 63500 },
  { id: "ready_mdf22_lam_p1_complex", category: "Готовые фасады (крашеные + фреза)", name: "МДФ 22 лам краска 1ст. фреза сложная", unit: "м.кв.", price: 56500 },
  { id: "ready_mdf22_lam_p2_complex", category: "Готовые фасады (крашеные + фреза)", name: "МДФ 22 лам краска 2ст. фреза сложная", unit: "м.кв.", price: 77000 },

  // Проектирование
  { id: "design", category: "Проектирование", name: "Проектирование в Базис мебельщик", unit: "лист", price: 8000 },
];

export const CATEGORIES = [...new Set(PRICE_LIST.map((i) => i.category))];

export interface OrderLine {
  itemId: string;
  qty: number;
}
