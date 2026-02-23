// Items where ONLY a file is accepted (comment not sufficient)
// All other items accept either a file OR a comment

export interface ChecklistConfig {
  items: string[];
  fileOnlyIndices: number[]; // indices that require a file (no comment fallback)
}

export const NEW_ORDER_CONFIG: ChecklistConfig = {
  items: [
    "Габарит изделия (или помещения) указан верно",
    "Вид изделия с размерами (точные цифры или со знаком *)",
    "Виды: сверху, с лица, сбоку (или 3D модель)",
    "Вид изделия с фасадами и без фасадов",
    "Направление открывания и тип фурнитуры (Tip-on, ручки, Gola и т.д.)",
    "Межполочное расстояние, высоты ящиков/цоколя учтены",
    "Глубина корпуса, отступы от стен/острова проверены",
    "Задняя стенка: материал, толщина и тип установки (паз/накладная) указаны",
    "Тип наложения фасадов (накладной/вкладной) указан",
    "Отступы от потолка/стен/пола (или пометка 'вплотную')",
    "Вырезы под коммуникации (электрика, сантехника) отмечены",
    "Подсветка: тип профиля, вывод питания, кнопка включения",
    "Техника: модели (встройка/соло) и зазоры учтены",
  ],
  fileOnlyIndices: [0, 2], // габарит и виды — только файл
};

export const FACADES_ORDER_CONFIG: ChecklistConfig = {
  items: [
    "Размеры каждого фасада указаны точно (ширина × высота)",
    "Материал и цвет фасада указан (артикул/наименование)",
    "Тип фасада указан (крашеный, пленочный, шпон, AGT и т.д.)",
    "Направление текстуры/рисунка указано (вертикаль/горизонталь)",
    "Тип кромки указан (без кромки, кромка 0.4, 2мм, радиус и т.д.)",
    "Ручки: тип, размер, расположение или Gola-профиль указан",
    "Тип открывания фасада указан (Tip-on, петли, направляющие)",
    "Фото/референс внешнего вида приложены",
  ],
  fileOnlyIndices: [0, 7], // список размеров и референс — только файл
};

export const VENEER_ORDER_CONFIG: ChecklistConfig = {
  items: [
    "Список деталей с размерами приложен (ширина × высота × толщина)",
    "Порода дерева или вид шпона указан (дуб, орех, ясень и т.д.)",
    "Направление волокна для каждой детали указано",
    "Тип основы указан (МДФ, фанера, щит и т.д.)",
    "Сторона шпонирования указана (одна/две стороны)",
    "Тип финишной обработки указан (масло, лак, без обработки)",
    "Фото/референс желаемого результата приложены",
  ],
  fileOnlyIndices: [0, 6], // список деталей и референс — только файл
};

export const RECLAMATION_CONFIG: ChecklistConfig = {
  items: [
    "Фото дефекта приложено (четкое)",
    "Фото этикетки детали приложено (для распила)",
    "Описание проблемы заполнено подробно",
  ],
  fileOnlyIndices: [0, 1], // оба фото — только файл
};

export const SMALL_ORDER_CONFIG: ChecklistConfig = {
  items: [],
  fileOnlyIndices: [],
};

export type OrderType = "new_order" | "facades_order" | "veneer_order" | "reclamation" | "small_order";

export function getConfigForType(type: OrderType): ChecklistConfig {
  switch (type) {
    case "new_order": return NEW_ORDER_CONFIG;
    case "facades_order": return FACADES_ORDER_CONFIG;
    case "veneer_order": return VENEER_ORDER_CONFIG;
    case "reclamation": return RECLAMATION_CONFIG;
    case "small_order": return SMALL_ORDER_CONFIG;
    default: return NEW_ORDER_CONFIG;
  }
}

// Backwards-compat helpers
export function getChecklistForType(type: OrderType): string[] {
  return getConfigForType(type).items;
}

export function getOrderTypeLabel(type: OrderType): string {
  switch (type) {
    case "new_order": return "Новый заказ";
    case "facades_order": return "Новый заказ Фасадов";
    case "veneer_order": return "Новый заказ Шпонирование";
    case "reclamation": return "Рекламация / Доделка";
    case "small_order": return "Мелкий заказ";
    default: return "Заказ";
  }
}
