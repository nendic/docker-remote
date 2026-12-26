import { errorMessage } from './api'
import { getLocale } from './preferences'
import { t } from './i18n'

const ERROR_MAP: Array<[string, string]> = [
  ['Не удалось прочитать место на диске', 'Could not read disk usage'],
  ['Не удалось прочитать место Docker', 'Could not read Docker disk usage'],
  ['Путь диска содержит недопустимые символы', 'The disk path contains invalid characters'],
  ['Неизвестное действие Compose', 'Unknown Compose action'],
  ['Compose-проект не найден', 'Compose project was not found'],
  ['Не найдены файлы Compose-проекта. Проверьте, что контейнеры проекта ещё существуют.', 'Compose project files were not found. Check that the project containers still exist.'],
  ['Не найдены файлы Compose-проекта', 'Compose project files were not found'],
  ['Не удалось определить каталог Compose-проекта', 'Could not determine the Compose project folder'],
  ['В файле настроек есть сервер без названия', 'The settings file has a server without a name'],
  ['В файле настроек указан некорректный порт SSH', 'The settings file has an invalid SSH port'],
  ['Укажите название сервера', 'Enter the server name'],
  ['Укажите корректный порт SSH', 'Enter a valid SSH port'],
  ['Сервер не найден', 'Server was not found'],
  ['Введите пароль SSH', 'Enter the SSH password'],
  ['Сначала подключитесь к серверу', 'Connect to the server first'],
  ['Не удалось войти по SSH. ', 'Could not sign in over SSH. '],
  ['SSH-вход выполнен, но Docker недоступен. ', 'SSH sign-in succeeded, but Docker is unavailable. '],
  ['Введите команду', 'Enter a command'],
  ['Команда слишком длинная', 'The command is too long'],
  ['Неизвестное действие с контейнером', 'Unknown container action'],
  ['Docker не вернул описание контейнера', 'Docker did not return a container description'],
  ['Не удалось определить каталог конфигурации', 'Could not determine the config folder'],
  ['Файл настроек пуст', 'The settings file is empty'],
  ['Некорректная версия файла настроек', 'Invalid settings file version'],
  ['Не удалось определить каталог для сохранения логов', 'Could not determine the folder for saving logs'],
  ['Превышено время ожидания ответа сервера', 'The server response timed out'],
  ['Не удалось запустить SSH: ', 'Could not start SSH: '],
  ['. Установите клиент OpenSSH.', '. Install the OpenSSH client.'],
  ['Нет stdout у SSH-процесса', 'The SSH process has no stdout'],
  ['Нет stderr у SSH-процесса', 'The SSH process has no stderr'],
  ['SSH отклонил вход. Проверьте ключ, пароль и имя пользователя.', 'SSH rejected the sign-in. Check the key, password, and username.'],
  ['Ключ сервера не совпал с сохранённым. Проверьте known_hosts.', 'The server key does not match the saved one. Check known_hosts.'],
  ['Сервер отказал в SSH-подключении. Проверьте адрес и порт.', 'The server refused the SSH connection. Check the address and port.'],
  ['Не удалось найти сервер по указанному адресу.', 'Could not find a server at the given address.'],
  ['Сервер недоступен по сети.', 'The server is unreachable.'],
  ['На сервере не найден Docker.', 'Docker was not found on the server.'],
  ['Пользователь SSH не имеет доступа к Docker. Добавьте его в группу docker или включите sudo.', 'The SSH user cannot access Docker. Add the user to the docker group or enable sudo.'],
  ['sudo запросил пароль. Разрешите пользователю выполнять docker через sudo без пароля.', 'sudo asked for a password. Allow the user to run docker through sudo without a password.'],
  ['Удалённая команда завершилась с кодом ', 'The remote command finished with code '],
  ['Не удалось определить путь приложения: ', 'Could not determine the application path: '],
  ['Укажите адрес сервера', 'Enter the server address'],
  ['Адрес сервера слишком длинный', 'The server address is too long'],
  ['Адрес сервера содержит недопустимые символы', 'The server address contains invalid characters'],
  ['Укажите имя пользователя', 'Enter the username'],
  ['Имя пользователя содержит недопустимые символы', 'The username contains invalid characters'],
  ['Не указан контейнер', 'No container was specified'],
  ['Некорректный идентификатор контейнера', 'Invalid container identifier'],
  ['Не указан ресурс Docker', 'No Docker resource was specified'],
  ['Имя ресурса слишком длинное', 'The resource name is too long'],
  ['Некорректное имя ресурса Docker', 'Invalid Docker resource name'],
  ['ProxyJump содержит недопустимые символы', 'ProxyJump contains invalid characters'],
  ['ProxyJump должен быть в виде host, user@host или user@host:port', 'ProxyJump must be host, user@host, or user@host:port'],
  ['Не указан путь Compose', 'No Compose path was specified'],
  ['Путь Compose слишком длинный', 'The Compose path is too long'],
  ['Путь Compose содержит недопустимые символы', 'The Compose path contains invalid characters'],
  ['Некорректный путь Compose', 'Invalid Compose path'],
  ['Укажите путь к SSH-ключу', 'Enter the SSH key path'],
  ['Путь к ключу содержит недопустимые символы', 'The key path contains invalid characters'],
  ['Срок сохранения пароля должен быть от 1 до 90 дней', 'The password save period must be from 1 to 90 days'],
  ['Не удалось сохранить пароль', 'Could not save the password'],
  ['Не удалось прочитать сохранённый пароль', 'Could not read the saved password'],
  ['Не удалось подготовить хранилище паролей', 'Could not prepare the password store'],
  ['Не удалось открыть терминал: ', 'Could not open the terminal: '],
  ['Не удалось запустить SSH-терминал: ', 'Could not start the SSH terminal: '],
  ['Не удалось читать терминал: ', 'Could not read the terminal: '],
  ['Не удалось писать в терминал: ', 'Could not write to the terminal: '],
  ['Терминал занят', 'The terminal is busy'],
  ['Не удалось отправить ввод: ', 'Could not send input: '],
  ['Не удалось изменить размер терминала: ', 'Could not resize the terminal: '],
  ['Терминальная сессия не найдена', 'The terminal session was not found'],
  ['Не удалось определить домашний каталог', 'Could not determine the home folder'],
  ['Ошибка ввода-вывода: ', 'I/O error: '],
  ['Ошибка JSON: ', 'JSON error: '],
  ['Откройте приложение Docker Remote, а не вкладку браузера', 'Open the Docker Remote app, not a browser tab'],
]

/**
 * Переводит известное сообщение об ошибке на текущий язык интерфейса.
 */
export function translateError(message: string): string {
  if (getLocale() === 'ru') return message
  let next = message
  for (const [source, target] of ERROR_MAP) {
    if (next.includes(source)) next = next.split(source).join(target)
  }
  return next
}

/**
 * Возвращает текст ошибки для показа пользователю.
 */
export function displayError(error: unknown): string {
  const message = errorMessage(error)
  if (!message) return t('unknownError')
  return translateError(message)
}
