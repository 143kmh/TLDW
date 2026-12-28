#!/usr/bin/env bash
set -euo pipefail
src=$(realpath "$1")
dest=$(realpath -m "$2")
build=$(dirname "$(realpath "$0")")
test "$(cat "$src/version")" = 45.8.2
mkdir -p "$dest/TLDW/resources"
for f in "$src"/*; do
  case "$(basename "$f")" in
    electron) cp "$f" "$dest/TLDW/TLDW";;
    resources) ;;
    *) cp -a "$f" "$dest/TLDW/";;
  esac
done
cp "$build/win-x64/resources/app.asar" "$dest/TLDW/resources/"
cp "$build/NOTICE.txt" "$dest/TLDW/"
cp "$build/../desktop/icon.png" "$dest/TLDW/"
cat > "$dest/TLDW/README-RU.txt" <<'TXT'
TLDW 0.2.0  /  teamo loh demo viewer
Linux x86_64

Распакуйте архив целиком и запустите файл TLDW из полученной папки.
В терминале из этой папки можно выполнить ./TLDW
Для запуска нужен графический сеанс и системные библиотеки Chromium.
Перетащите файл .dem, .gz, .bz2, .zst, .zip или .cs2dv в окно.
Пробел управляет паузой, клавиша F11 переключает полноэкранный режим.
Библиотека и настройки хранятся в профиле TLDW в каталоге конфигурации
пользователя, обычно ~/.config/TLDW. До удаления профиля экспортируйте
нужные записи из библиотеки. Собственные файлы открываются без интернета.
Раздел «Турниры» зависит от доступности replays.cs2d.app.
В плеере выберите GIF, задайте начало и конец фрагмента и создайте GIF.
Для переговоров выберите + MP3. Совпадение по голосам возможно только
при наличии общей речи. Проверьте привязку и при необходимости совместите
нужное место звука с выбранным кадром. Обрезка действует внутри TLDW.
Запись хранится локально и не включается в .cs2dv.

Пункт «Обновления» проверяет GitHub при запуске не чаще раза в сутки.
Проверку можно отключить. Загрузка новой версии запускается вручную.

TXT
tar -czf "$dest/TLDW-0.2.0-Linux-x64.tar.gz" --owner=0 --group=0 -C "$dest" TLDW
