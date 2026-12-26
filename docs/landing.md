# Лендинг

Каталог `landing/` содержит продающую страницу Docker Remote на русском и английском. Каталог входит в репозиторий.

## Как открыть локально

```bash
npm run landing
```

Страница будет доступна по адресу `http://127.0.0.1:4173/`. Английская версия открывается по адресу `http://127.0.0.1:4173/en/`.

Лендинг не заменяет окно приложения. `npm run tauri:dev` по-прежнему занимает порт `1420`.

На GitHub исходники открываются из каталога `landing/`. Публичная страница: `https://nendic.github.io/docker-remote/landing/`. Английская версия: `https://nendic.github.io/docker-remote/landing/en/`.

## Что входит в SEO

- отдельные заголовки, описания и canonical для русской и английской страниц
- `hreflang` и языковые версии
- Open Graph и Twitter Card с изображениями `1200×630`
- JSON-LD: организация, сайт, программа и блок вопросов
- `robots.txt`, `sitemap.xml`, `site.webmanifest` и `llms.txt`
- страница конфиденциальности и `404.html` с `noindex`

## Публичный адрес

Сейчас сайт открывается по адресу `https://nendic.github.io/docker-remote/landing/`. Этот адрес указан в:

- `landing/site.json`
- HTML-страницах
- `landing/sitemap.xml`
- `landing/robots.txt`
- `landing/llms.txt`

Ссылки внутри страниц относительные, поэтому лендинг работает и локально, и в подкаталоге GitHub Pages. Корень `https://nendic.github.io/docker-remote/` сейчас отдаёт оболочку приложения, а не лендинг.

На макете окна используются вымышленные имена серверов. Боевые адреса и названия машин на лендинг не выносите.

Блок скачивания определяет Ubuntu/Linux или Windows в браузере и предлагает файл из последнего релиза GitHub. Другую систему можно выбрать кнопками на странице. Постоянные ссылки: `https://github.com/nendic/docker-remote/releases/latest/download/docker-remote-linux-amd64.deb` и `https://github.com/nendic/docker-remote/releases/latest/download/docker-remote-windows-x64.exe`. Пока релиза нет, страница ведёт на `https://github.com/nendic/docker-remote/releases/latest` и не подставляет отсутствующий файл.
