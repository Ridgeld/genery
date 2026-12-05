# Rive-анимации

Сюда кладутся файлы `.riv`, экспортированные из редактора Rive (rive.app).
Компонент `src/components/rive/RiveAnimation.jsx` грузит их по имени:
`<RiveAnimation name="lesson-now" />` → `public/animations/lesson-now.riv`.

Что уже подключено:
- `lesson-now.riv`: фон карточки «Сейчас» на экране расписания (под текстом, растягивается на всю карточку).
- `schedule-empty.riv`: иллюстрация пустого дня на экране расписания (высота 180px).

State machine в файле должна называться `State Machine 1` (так по умолчанию в Rive),
иначе передайте имя через проп `stateMachine`.
Если файла нет, компонент ничего не рисует и экран работает как раньше.
