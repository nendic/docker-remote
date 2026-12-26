# Сборка и разработка

## Что нужно установить

- Node.js 20 или новее и npm
- Rust stable и Cargo
- системный `ssh`
- для Linux-сборки: WebKitGTK 4.1, GTK 3 и связанные `-dev` пакеты

Если системные `-dev` пакеты ставить нельзя, скрипт скачает их в `~/.local/tauri-sysroot`:

```bash
bash scripts/setup-linux-deps.sh
```

Скрипты `tauri:dev` и `tauri:build` сами подключают этот sysroot.

## Команды

| Команда | Действие |
| --- | --- |
| `npm install` | Ставит зависимости интерфейса |
| `npm run tauri:dev` | Запускает окно разработки на порту 1420 |
| `npm run tauri:build` | Собирает deb-пакет |
| `npm run tauri:build:windows` | Собирает установщик Windows NSIS |
| `npm run clean:cache` | Удаляет кэш Cargo и сохраняет готовые пакеты |
| `npx tsc --noEmit` | Проверяет типы интерфейса |
| `npm test` | Запускает тесты чистых функций интерфейса |
| `npm run landing` | Открывает лендинг на порту 4173 |
| `cargo test --manifest-path src-tauri/Cargo.toml` | Запускает тесты Rust |

Для Linux-команд Cargo используйте окружение sysroot:

```bash
bash scripts/tauri-env.sh cargo test --manifest-path src-tauri/Cargo.toml
```

## Структура репозитория

```text
src/                 интерфейс React
src/components/      экраны и виджеты
src-tauri/src/       команды Tauri, SSH, Docker, секреты
scripts/             окружение сборки
docs/                документация
landing/             продающая страница и SEO-файлы
```

Интерфейс собирается Vite. Окно приложения открывает Tauri 2. Команды Docker выполняются через системный SSH на удалённом сервере.

## Проверка перед публикацией

1. Убедитесь, что в коммит не попали `node_modules`, `dist`, `src-tauri/target` и файлы из `~/.config/docker-remote/`.
2. Выполните `npx tsc --noEmit`.
3. Выполните `npm test` и тесты Rust.
4. Соберите пакет командой `npm run tauri:build`.
5. Отправьте изменения в репозиторий `https://github.com/nendic/docker-remoute`.
6. После push откройте вкладку Actions и скачайте артефакты deb-пакета и установщика Windows из успешного запуска.
7. Чтобы опубликовать пакеты для лендинга, создайте тег `v*` после согласования версии. Workflow релиза приложит `docker-remote-linux-amd64.deb` и `docker-remote-windows-x64.exe`.

Версия приложения задаётся одновременно в `package.json`, `package-lock.json`, `src-tauri/tauri.conf.json`, `src-tauri/Cargo.toml` и `src-tauri/Cargo.lock`.

В репозиторий входят `Cargo.lock` и `package-lock.json`: это приложение, lock-файлы фиксируют сборку.

## Порт разработки

`npm run tauri:dev` занимает `127.0.0.1:1420`. Если порт уже занят, закройте предыдущий процесс разработки.

## Кэш сборки

Каталог `src-tauri/target` нужен только на время компиляции. Скрипты `tauri:dev`, `tauri:build` и `tauri:build:windows` удаляют этот кэш после работы и оставляют готовые deb и NSIS-пакеты. Инкрементальная компиляция отключена, чтобы кэш не разрастался во время разработки.

Если место закончилось во время ручной команды Cargo, выполните:

```bash
npm run clean:cache
```
