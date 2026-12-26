# Как вносить изменения

1. Создайте ветку от `main`.
2. Внесите изменение и проверьте его командами из [docs/development.md](docs/development.md).
3. Поднимите patch-версию во всех файлах версии.
4. Добавьте запись в [CHANGELOG.md](CHANGELOG.md).
5. Откройте запрос на слияние с кратким описанием причины изменения.

Сообщение коммита пишите в формате Conventional Commits, например `fix: restore compose logs for relative paths`.

Не коммитьте пароли, ключи, `.env`, `hosts.json`, `audit.jsonl`, каталог `~/.config/docker-remote/` и артефакты сборки.

Лендинг проверяйте командой `npm run landing`. Боевые адреса серверов на страницу не выносите.

Репозиторий: [github.com/nendic/docker-remoute](https://github.com/nendic/docker-remoute).
