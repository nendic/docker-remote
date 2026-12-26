# Docker Remote

Desktop app for Ubuntu and Windows. It manages Docker containers on remote servers over SSH and does not install an agent on the server.

Настольное приложение для Ubuntu и Windows. Управляет Docker-контейнерами на удалённых серверах по SSH.

Репозиторий: [github.com/nendic/docker-remote](https://github.com/nendic/docker-remote)

Текущая версия: **0.1.22**.

## Лендинг

Продающая страница лежит в каталоге [`landing/`](landing/). Есть русская и английская версии, страница конфиденциальности и SEO-файлы.

Локальный просмотр:

```bash
npm run landing
```

Откройте `http://127.0.0.1:4173/`. Английская версия: `http://127.0.0.1:4173/en/`.

Публичная страница: [nendic.github.io/docker-remote/landing](https://nendic.github.io/docker-remote/landing/).

На GitHub можно открыть исходники страницы, например [`landing/index.html`](landing/index.html). Отдельный публичный адрес сайта ещё не публиковался. Лендинг определяет систему посетителя и предлагает пакет из последнего релиза GitHub. Подробности — в [docs/landing.md](docs/landing.md).

## Возможности

- Несколько серверов: SSH-ключ или пароль, группы, ProxyJump, копирование подключения и импорт из `~/.ssh/config`
- Список контейнеров, фильтры, поиск, пауза, healthcheck и массовые действия
- Автообновление каждые 5 секунд, уведомление об остановке контейнера
- Нагрузка CPU, памяти, сети и диска; отдельно видно занятое место на сервере и раскладку Docker по образам, контейнерам, томам и кэшу
- История статистики текущего сеанса, графики за 5 минут, 15 минут и 1 час, раздел «Нагрузка»
- Логи с ANSI-оформлением, поток в реальном времени, поиск и сохранение в файл
- Команды внутри контейнера, терминал контейнера и SSH-терминал сервера
- Образы, тома, сети и Compose
- Сводка по серверам, журнал действий, экспорт и импорт списка серверов без паролей
- Сохранение пароля на выбранный срок и запуск Docker через sudo
- Светлая и тёмная тема, русский и английский язык

Подробности:

- [Как пользоваться](docs/usage.md)
- [Сборка и разработка](docs/development.md)
- [Архитектура](docs/architecture.md)
- [Безопасность](docs/security.md)
- [Лендинг и SEO](docs/landing.md)
- [Как вносить изменения](CONTRIBUTING.md)
- [История изменений](CHANGELOG.md)

## Требования

На компьютере с приложением:

- Ubuntu 24.04 или новее, либо Windows 10/11
- системный клиент OpenSSH (`ssh`)
- для запуска готового deb-пакета: `openssh-client`, `libwebkit2gtk-4.1-0`, `libgtk-3-0`

На удалённом сервере:

- Docker
- SSH-доступ
- пользователь SSH может выполнять `docker` или `sudo docker` без пароля

Добавлять локального пользователя в группу `docker` нужно только если Docker установлен на том же компьютере, где запущено приложение. Для удалённых серверов важны права пользователя SSH на самом сервере.

## Быстрый старт

```bash
git clone https://github.com/nendic/docker-remote.git
cd docker-remote
bash scripts/setup-linux-deps.sh
npm install
npm run tauri:dev
```

Если пакеты разработки WebKitGTK уже установлены в систему:

```bash
npm install
npm run tauri dev
```

Откроется окно Docker Remote. Вкладка браузера `http://localhost:1420` без оболочки Tauri к серверам не подключается.

## Скачать

Лендинг смотрит систему браузера: для Linux предлагает пакет Ubuntu, для Windows — установщик. Другую систему можно выбрать на странице.

После публикации релиза по тегу `v*` файлы доступны по постоянным ссылкам последнего релиза:

- Ubuntu: [docker-remote-linux-amd64.deb](https://github.com/nendic/docker-remote/releases/latest/download/docker-remote-linux-amd64.deb)
- Windows: [docker-remote-windows-x64.exe](https://github.com/nendic/docker-remote/releases/latest/download/docker-remote-windows-x64.exe)

Страница последнего релиза: [github.com/nendic/docker-remote/releases/latest](https://github.com/nendic/docker-remote/releases/latest)

Пока релиза нет, лендинг не выдаёт отсутствующий файл за готовый пакет и ведёт на страницу релизов и на [Actions](https://github.com/nendic/docker-remote/actions).

## Сборка

deb-пакет для Ubuntu:

```bash
npm run tauri:build
```

Пакет появится в `src-tauri/target/release/bundle/deb/`. После сборки кэш Cargo удаляется автоматически, готовый пакет остаётся.

Установщик Windows можно собрать на Ubuntu после подготовки кросс-окружения:

```bash
bash scripts/setup-windows-cross.sh
npm run tauri:build:windows
```

GitHub Actions собирает проект после push в `main`, в pull request и по ручному запуску. Откройте [вкладку Actions](https://github.com/nendic/docker-remote/actions), выберите нужный запуск и скачайте артефакты:

- `docker-remote-linux-deb` — deb-пакет для Ubuntu
- `docker-remote-windows-nsis` — установщик Windows

Артефакты доступны, пока GitHub хранит этот запуск.

Релиз публикуется отдельно: создайте тег вида `v0.1.22` и отправьте его в репозиторий. Workflow релиза соберёт пакеты и приложит к релизу файлы с постоянными именами `docker-remote-linux-amd64.deb` и `docker-remote-windows-x64.exe`. Условия распространения согласуйте до выдачи сборки.

## Как начать работу

1. Нажмите «Добавить» и укажите адрес сервера, пользователя и способ входа.
2. Выберите сервер в списке слева.
3. Откройте контейнер, чтобы посмотреть обзор, логи, графики нагрузки или отправить команду.

Список серверов, журнал и сохранённые пароли хранятся в `~/.config/docker-remote/`. Пароли шифруются и не попадают в экспорт настроек.

## Безопасность

Приложение вызывает системный `ssh` и проверяет идентификаторы контейнеров, образов и томов. Удаление, остановка Compose и опасные команды требуют подтверждения. Подробности — в [docs/security.md](docs/security.md).

## Репозиторий

В git входят исходники, документация, лендинг и lock-файлы. Не входят `node_modules`, `dist`, `src-tauri/target`, секреты и локальные настройки.

Перед коммитом проверьте `git status`: в списке не должно быть паролей, ключей, `.env`, `hosts.json`, `audit.jsonl` и каталога `~/.config/docker-remote/`.

## Лицензия

Проект внутренний. Отдельная открытая лицензия не публиковалась. Перед выкладкой в общий доступ согласуйте условия распространения.
