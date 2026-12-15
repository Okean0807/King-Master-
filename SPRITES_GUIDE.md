# SPRITES_GUIDE.md — Руководство по подключению PNG-спрайтов (King-Master v0.6.2+)

Движок поддерживает постепенную замену процедурной Canvas2D-графики на собственные PNG-спрайты без 404-ошибок и без остановки рендера: для любого ключа, отсутствующего в `public/sprites/manifest.json`, мгновенно срабатывает процедурный Canvas-fallback.

---

## 1. Структура папки `public/sprites/`

```text
public/
  sprites/
    manifest.json          # Реестр реально добавленных PNG (стартово пуст: "sprites": {})
    tiles/                 # Тайлы местности (meadow, forest, river, road, stone, clay, swamp)
    buildings/             # Постройки Тиров 1–5 по buildingId (langhaus, speicher, pfalz...)
    units/                 # Слои «бумажной куклы» Battle Brothers (body, clothes, armor, helmet, weapon, shield, tool)
    animals/               # Скот из Хлева (cow, ox, sheep, pig, chickens, horse) и собаки (dog_hunting, dog_war)
```

---

## 2. Рекомендуемые размеры PNG (прозрачный фон, 2× под Retina)

- **Тайлы (`tile:*`)**: `64×64 px` (тайл карты равен `32×32` логических px, `64×64` даёт чёткий рендер при зуме `2×`).
- **Постройки (`building:<buildingId>`)**: `64 px` на каждый тайл габарита, горизонтальная ориентация (при повороте в игре `vertical` спрайт вращается автоматически):
  - `1×1` (Частокол `palisade`, Каменная стена `stone_wall`) → `64×64 px`
  - `2×2` (Колодец `well`, Вышка `watchtower`) → `128×128 px`
  - `3×2` (Дровоколка `woodchopper`, Псарня `kennel`) → `192×128 px`
  - `3×3` (Кузница `smithy`, Погреб `cellar_smokehouse`, Бергфрид `bergfried`) → `192×192 px`
  - `4×3` (Амбар `speicher`, Пристань `river_pier`, Монетный двор `mint`) → `256×192 px`
  - `5×3` (Длинный дом `langhaus`, Гильдейский порт `guild_port`) → `320×192 px`
  - `6×5` (Пфальц `pfalz`) → `384×320 px`
- **Слои юнитов (`unit:*`)**: `64×64 px` с прозрачным фоном (выравнивание по центру фигуры, взгляд вправо — при повороте влево спрайт отражается по горизонтали автоматически).
- **Животные (`animal:*`)**: `64×64 px` с прозрачным фоном (взгляд вправо).

---

## 3. Полные категории ключей (`src/data/spritesConfig.ts`)

- **Тайлы**: `tile:meadow`, `tile:forest`, `tile:river`, `tile:road`, `tile:stone`, `tile:clay`, `tile:swamp`
- **Постройки**: `building:<buildingId>` для всех 32 построек Тиров 1–5 (например, `building:langhaus`, `building:speicher`, `building:smithy`, `building:bergfried`, `building:pfalz`, `building:mint`, `building:cathedral`, `building:guild_port`)
- **Юниты (слои)**:
  - Тело: `unit:body:male`, `unit:body:female`
  - Одежда/броня: `unit:clothes:tunic`, `unit:clothes:cloak`, `unit:armor:gambeson`, `unit:armor:chainmail`
  - Шлемы/головные уборы: `unit:helmet:iron`, `unit:helmet:cap`, `unit:helmet:hood`, `unit:helmet:kerchief`, `unit:helmet:fur_cap`
  - Оружие/щит: `unit:weapon:spear`, `unit:weapon:sword`, `unit:weapon:sax`, `unit:weapon:bow`, `unit:shield:round`
  - Инструменты: `unit:tool:stave`, `unit:tool:sickle`, `unit:tool:crook`, `unit:tool:axe`, `unit:tool:spear`, `unit:tool:rod`, `unit:tool:hammer`, `unit:tool:tongs`
- **Животные**: `animal:cow`, `animal:ox`, `animal:sheep`, `animal:pig`, `animal:chickens`, `animal:horse`, `animal:dog_hunting`, `animal:dog_war`

---

## 4. Пример `public/sprites/manifest.json`

Добавляйте в `sprites` **только те файлы, которые реально лежат на диске** — браузер не будет делать лишних запросов:

```json
{
  "version": 1,
  "sprites": {
    "tile:meadow": "tiles/meadow.png",
    "building:langhaus": "buildings/langhaus.png",
    "unit:armor:chainmail": "units/armor_chainmail.png",
    "unit:helmet:iron": "units/helmet_iron.png",
    "animal:cow": "animals/cow.png",
    "animal:dog_war": "animals/dog_war.png"
  }
}
```

После добавления PNG обновите страницу: загрузчик автоматически обновит кеш ландшафта (`terrainBaker`) и отобразит счётчик `PNG загружено: N` в **Настройках** и **DEV-панели**, где можно в любой момент переключить режим `PNG-спрайты / Процедурная`.
