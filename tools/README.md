# tools/

Утилиты для пересборки игровых данных (`public/gamedata/*.json`) из локальной установки Fallout Shelter. Для запуска и сборки приложения они не нужны.

## Состав

- `AssetRipper_win_x64.zip` - [AssetRipper](https://github.com/AssetRipper/AssetRipper) для извлечения ресурсов игры. Распакуйте в `tools/AssetRipper/`.
- `build-gamedata/` - Node-скрипты сборки JSON.
- `extract/` - Python-скрипт для извлечения enum'ов из DLL.
- `refresh-gamedata.mjs` - полная цепочка обновления.
- `verify-gamedata.mjs` - проверка готовых данных.
- `fixtures/vault1-ids.json` - эталонные id для проверки.
- `AssetRipper/` и `export/` (локально) - распакованная утилита и экспорт игры, в git не попадают.

## Обновление данных

1. Распакуйте `AssetRipper_win_x64.zip` в `tools/AssetRipper/`.
2. Создайте окружение Python: `cd tools/extract && python -m venv .venv && .venv/Scripts/pip install -r requirements.txt`.
3. Запустите из корня проекта `pnpm gamedata:refresh` (путь к игре можно задать через `FSSE_GAME_DIR`).

Для Season Pass используется эталонный `spd.dat` из корня проекта, если он есть; иначе остаётся закоммиченный `season-pass.json`.

Отдельные шаги запускаются командами `pnpm gamedata:build` и `pnpm gamedata:verify`. Флаги `--help` и `--skip-*` описаны в `tools/refresh-gamedata.mjs`.

Атласы сохраняются в WebP; для конвертации используется Pillow из `requirements.txt`.

После генерации проверьте форматирование изменённых файлов через `pnpm format`.
