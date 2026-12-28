# Сборка TLDW 0.1.0

Команды рассчитаны на Linux x64 с Node.js 24+, npm, unzip, zip, NSIS 3.11 и GNU tar. Выполняйте их из корня репозитория. npm устанавливает утилиты упаковщика отдельно от монорепозитория pnpm.

```bash
npm ci --prefix desktop-build --ignore-scripts
desktop-build/node_modules/.bin/pnpm --filter cs2-demo-viewer... install --frozen-lockfile --ignore-scripts
(
  cd apps/app
  node scripts/sync-zstd-wasm.mjs
  node_modules/.bin/vue-tsc --noEmit
  node_modules/.bin/vite build --outDir ../../desktop/www --emptyOutDir
)
```

Скачайте [официальные архивы Electron 45.8.2](https://github.com/electron/electron/releases/tag/v45.8.2) для win32-x64 и linux-x64 в соседнюю папку. Контрольные суммы для этой версии указаны ниже.

```bash
echo '995589212d0daceb6e37e828dcc565765c343aba9bf2b7acbc4f912c8b1be3b3  ../electron-v45.8.2-win32-x64.zip' | sha256sum -c -
echo 'fac4e412c83c71d4fe78c098aba46486db84e76e7511bce28dfe914ee2c737a3  ../electron-v45.8.2-linux-x64.zip' | sha256sum -c -
unzip ../electron-v45.8.2-win32-x64.zip -d ../win-base
unzip ../electron-v45.8.2-linux-x64.zip -d ../linux-base
node desktop-build/package.mjs ../win-base
makensis desktop-build/setup.nsi
mkdir -p ../portable
cp -r desktop-build/win-x64 ../portable/TLDW
(cd ../portable && zip -r TLDW-0.1.0-Windows-x64.zip TLDW)
bash desktop-build/linux.sh ../linux-base ../release
```

Упаковщик Windows создаёт общий файл app.asar, который затем использует Linux-сборка. Повторную сборку выполняйте с чистыми каталогами вывода. Установщик появится в desktop-build, портативная Windows-сборка в ../portable и Linux-сборка в ../release.
