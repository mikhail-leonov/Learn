/* js/lng/ru.js - Russian language pack (Русский). Registers itself with the i18n engine. */
(function (FT) {
  "use strict";
  FT.I18n.register("ru", {
    name: "Russian",
    nativeName: "Русский",
    dir: "ltr",
    strings: {
      "app.title": "Тренажёр",
      "app.tagline": "Тренировка знаний, которые стоит сохранить.",
      "loader.prompt": "Загрузить JSON",
      "loader.hint": "Перетащите JSON-файл сюда или нажмите для выбора - список вопросов, у каждого ответы с пометкой proper 0 или 1",
      "loader.error": "Не удалось прочитать файл - это корректный JSON?",
      "loader.empty": "В этом файле нет пригодных вопросов (нужны вопрос, ответы и хотя бы один правильный).",
      "empty.title": "Вопросы ещё не загружены.",
      "empty.hint": "Загрузите JSON-файл: список вопросов, у каждого 6 ответов с пометкой proper 0 или 1.",
      "ready.count": "Готово вопросов: {n}.",
      "action.start": "Начать",
      "action.next": "Дальше",
      "action.finish": "Завершить",
      "action.restart": "Ещё раз",
      "action.quit": "Выйти",
      "action.clear": "Очистить всё",
      "quiz.position": "{n} / {total}",
      "quiz.score": "Правильных: {ok}",
      "result.title": "Сессия завершена",
      "result.detail": "{ok} правильных из {total}",
      "result.missed": "Вопросы с ошибками",
      "result.yours": "Ваш ответ",
      "result.proper": "Правильно",
      "result.perfect": "Идеальный результат - все ответы правильные.",
      "footer.note": "Создано на основе FT."
    }
  });
})(window.FT);
