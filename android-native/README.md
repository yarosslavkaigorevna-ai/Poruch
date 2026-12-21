# Автоматична збірка Poruch APK (оверлей поверх додатків + активність пристрою)

Вам **не потрібно** встановлювати Android Studio або кодити! Проєкт уже містить готовий хмарний збирач `.github/workflows/build-android-apk.yml`, який автоматично збирає повноцінний Android `.apk` із нативними сервісами.

## Найпростіший спосіб (без компʼютера і коду)

1. **Опублікуйте** застосунок Poruch у AI Studio, щоб сервер став доступним онлайн.
2. Натисніть кнопку **GitHub** у AI Studio і завантажте проєкт у власний репозиторій.
3. Відкрийте свій репозиторій на GitHub → вкладка **Actions** → виберіть **Build Poruch Android APK**.
   (Збірка запускається автоматично або кнопкою **Run workflow**, де можна вказати ваше опубліковане HTTPS-посилання.)
4. Через ~4 хвилини натисніть на завершений запуск і скачайте архів **Poruch-Android-APK** — усередині буде готовий файл `app-debug.apk`.
5. Перекиньте `app-debug.apk` на Android-телефон, встановіть його та у вікні **Завантажити → APK: поверх додатків** увімкніть:
   - **Тваринка поверх інших додатків** (`SYSTEM_ALERT_WINDOW`)
   - **Фонове зчитування активності й сну** (`PACKAGE_USAGE_STATS`)

## Локальна збірка (за бажанням)

Якщо хочете зібрати самостійно через Android Studio:
```bash
npm install
npm run build
npm install --no-save @capacitor/core@^7.0.0 @capacitor/cli@^7.0.0 @capacitor/android@^7.0.0
npx cap add android
node android-native/apply-native.mjs
npx cap sync android
npx cap open android
```
У Android Studio виберіть **Build → Build Bundle(s) / APK(s) → Build APK(s)**.
