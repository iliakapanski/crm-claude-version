// Shared constants used across admin components

export const ORDER_TYPE_LABELS: Record<string, string> = {
  new_order: "Новый заказ",
  facades_order: "Фасады",
  veneer_order: "Шпонирование",
  reclamation: "Рекламация",
  small_order: "Мелкий заказ",
};

export const STATUS_LABELS: Record<string, string> = {
  received: "Получено",
  clarifying: "Менеджер",
  processed: "Обработан",
  constructor: "Конструктор",
  supply: "Снабжение",
  production: "Производство",
  warehouse: "Склад",
  delivered: "Выдано",
  issued: "Выдано",
  archived: "Архив",
  lost: "Потеряно",
};

/** Filter client files (exclude prefixed specialist files) */
export function getClientFiles(files: { file_name: string }[]) {
  return files.filter(
    (f) =>
      !f.file_name.startsWith("constructor_") &&
      !f.file_name.startsWith("supply_") &&
      !f.file_name.startsWith("production_")
  );
}
