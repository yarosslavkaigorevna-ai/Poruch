import fs from 'node:fs';
import path from 'node:path';

const root = process.cwd();
const androidDir = path.join(root, 'android');
const srcNativeDir = path.join(root, 'android-native');

if (!fs.existsSync(androidDir)) {
  console.error('android/ folder not found. Run "npx cap add android" first.');
  process.exit(1);
}

// 1. Copy Kotlin native source files into the app package folder
const pkgDir = path.join(androidDir, 'app', 'src', 'main', 'java', 'app', 'poruch', 'friends');
fs.mkdirSync(pkgDir, { recursive: true });
for (const file of ['PetOverlayService.kt', 'DeviceActivityService.kt', 'PoruchNativePlugin.kt', 'DrawingWidgetProvider.kt']) {
  const from = path.join(srcNativeDir, file);
  const to = path.join(pkgDir, file);
  fs.copyFileSync(from, to);
  console.log(`Copied ${file} -> ${path.relative(root, to)}`);
}

// 1b. Copy monochrome heart notification icon into res/drawable/
const drawableDir = path.join(androidDir, 'app', 'src', 'main', 'res', 'drawable');
fs.mkdirSync(drawableDir, { recursive: true });
const heartSrc = path.join(srcNativeDir, 'res', 'drawable', 'ic_stat_heart.xml');
if (fs.existsSync(heartSrc)) {
  const heartDst = path.join(drawableDir, 'ic_stat_heart.xml');
  fs.copyFileSync(heartSrc, heartDst);
  console.log(`Copied ic_stat_heart.xml -> ${path.relative(root, heartDst)}`);
}

// 1c. Copy drawing home-screen widget layout and provider XML
const layoutDir = path.join(androidDir, 'app', 'src', 'main', 'res', 'layout');
const xmlDir = path.join(androidDir, 'app', 'src', 'main', 'res', 'xml');
fs.mkdirSync(layoutDir, { recursive: true });
fs.mkdirSync(xmlDir, { recursive: true });
const wLayoutSrc = path.join(srcNativeDir, 'res', 'layout', 'widget_drawing.xml');
if (fs.existsSync(wLayoutSrc)) {
  fs.copyFileSync(wLayoutSrc, path.join(layoutDir, 'widget_drawing.xml'));
  console.log('Copied widget_drawing.xml -> res/layout/');
}
const wInfoSrc = path.join(srcNativeDir, 'res', 'xml', 'drawing_widget_info.xml');
if (fs.existsSync(wInfoSrc)) {
  fs.copyFileSync(wInfoSrc, path.join(xmlDir, 'drawing_widget_info.xml'));
  console.log('Copied drawing_widget_info.xml -> res/xml/');
}

// 2. Patch MainActivity.java (or .kt) to register PoruchNativePlugin
const mainJava = path.join(pkgDir, 'MainActivity.java');
const mainKt = path.join(pkgDir, 'MainActivity.kt');
if (fs.existsSync(mainJava)) {
  let java = fs.readFileSync(mainJava, 'utf-8');
  if (!java.includes('PoruchNativePlugin')) {
    if (!java.includes('import android.os.Bundle;')) {
      java = java.replace(/(package\s+[\w.]+;\s*)/, '$1\nimport android.os.Bundle;\n');
    }
    if (java.includes('onCreate(')) {
      java = java.replace(
        /super\.onCreate\(savedInstanceState\);/,
        'registerPlugin(PoruchNativePlugin.class);\n        super.onCreate(savedInstanceState);'
      );
    } else {
      java = java.replace(
        /public class MainActivity extends BridgeActivity\s*\{\s*\}/,
        `public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle savedInstanceState) {
        registerPlugin(PoruchNativePlugin.class);
        super.onCreate(savedInstanceState);
    }
}`
      );
    }
    fs.writeFileSync(mainJava, java, 'utf-8');
    console.log('Patched MainActivity.java to register PoruchNativePlugin');
  }
} else if (fs.existsSync(mainKt)) {
  let kt = fs.readFileSync(mainKt, 'utf-8');
  if (!kt.includes('PoruchNativePlugin')) {
    if (!kt.includes('import android.os.Bundle')) {
      kt = kt.replace(/(package\s+[\w.]+\s*)/, '$1\nimport android.os.Bundle\n');
    }
    if (kt.includes('onCreate(')) {
      kt = kt.replace(
        /super\.onCreate\(savedInstanceState\)/,
        'registerPlugin(PoruchNativePlugin::class.java)\n        super.onCreate(savedInstanceState)'
      );
    } else {
      kt = kt.replace(
        /class MainActivity\s*:\s*BridgeActivity\(\)/,
        `class MainActivity : BridgeActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        registerPlugin(PoruchNativePlugin::class.java)
        super.onCreate(savedInstanceState)
    }
}`
      );
    }
    fs.writeFileSync(mainKt, kt, 'utf-8');
    console.log('Patched MainActivity.kt to register PoruchNativePlugin');
  }
}

// 3. Patch AndroidManifest.xml with overlay, usage stats, and foreground service declarations
const manifestPath = path.join(androidDir, 'app', 'src', 'main', 'AndroidManifest.xml');
let manifest = fs.readFileSync(manifestPath, 'utf-8');

if (!manifest.includes('xmlns:tools=')) {
  manifest = manifest.replace(
    '<manifest xmlns:android="http://schemas.android.com/apk/res/android"',
    '<manifest xmlns:android="http://schemas.android.com/apk/res/android"\n    xmlns:tools="http://schemas.android.com/tools"'
  );
}

const permissionsBlock = `
    <uses-permission android:name="android.permission.ACCESS_NETWORK_STATE" />
    <uses-permission android:name="android.permission.SYSTEM_ALERT_WINDOW" />
    <uses-permission android:name="android.permission.PACKAGE_USAGE_STATS" tools:ignore="ProtectedPermissions" />
    <uses-permission android:name="android.permission.FOREGROUND_SERVICE" />
    <uses-permission android:name="android.permission.FOREGROUND_SERVICE_SPECIAL_USE" />
    <uses-permission android:name="android.permission.POST_NOTIFICATIONS" />
    <uses-permission android:name="android.permission.WAKE_LOCK" />
    <uses-permission android:name="android.permission.RECEIVE_BOOT_COMPLETED" />
    <uses-permission android:name="android.permission.REQUEST_IGNORE_BATTERY_OPTIMIZATIONS" />
`;

if (!manifest.includes('SYSTEM_ALERT_WINDOW')) {
  manifest = manifest.replace('</manifest>', `${permissionsBlock}\n</manifest>`);
}

const servicesBlock = `
        <service
            android:name=".PetOverlayService"
            android:enabled="true"
            android:exported="false"
            android:foregroundServiceType="specialUse">
            <property
                android:name="android.app.PROPERTY_SPECIAL_USE_FGS_SUBTYPE"
                android:value="Floating companion pet overlay drawn over other apps on user request." />
        </service>

        <service
            android:name=".DeviceActivityService"
            android:enabled="true"
            android:exported="false"
            android:foregroundServiceType="specialUse">
            <property
                android:name="android.app.PROPERTY_SPECIAL_USE_FGS_SUBTYPE"
                android:value="Continuous foreground device activity and sleep detection requested by the user." />
        </service>
        <receiver
            android:name=".DrawingWidgetProvider"
            android:exported="true"
            android:label="Poruch · Малюнок">
            <intent-filter>
                <action android:name="android.appwidget.action.APPWIDGET_UPDATE" />
            </intent-filter>
            <meta-data
                android:name="android.appwidget.provider"
                android:resource="@xml/drawing_widget_info" />
        </receiver>
`;

if (!manifest.includes('PetOverlayService')) {
  manifest = manifest.replace('</application>', `${servicesBlock}\n    </application>`);
} else if (!manifest.includes('DrawingWidgetProvider')) {
  const widgetReceiver = `
        <receiver
            android:name=".DrawingWidgetProvider"
            android:exported="true"
            android:label="Poruch · Малюнок">
            <intent-filter>
                <action android:name="android.appwidget.action.APPWIDGET_UPDATE" />
            </intent-filter>
            <meta-data
                android:name="android.appwidget.provider"
                android:resource="@xml/drawing_widget_info" />
        </receiver>
`;
  manifest = manifest.replace('</application>', `${widgetReceiver}\n    </application>`);
}

fs.writeFileSync(manifestPath, manifest, 'utf-8');
console.log('Patched AndroidManifest.xml with overlay & UsageStats permissions/services');

// 4. Enable Kotlin Gradle plugin in root android/build.gradle
const rootGradlePath = path.join(androidDir, 'build.gradle');
if (fs.existsSync(rootGradlePath)) {
  let rootGradle = fs.readFileSync(rootGradlePath, 'utf-8');
  if (!rootGradle.includes('kotlin-gradle-plugin')) {
    rootGradle = rootGradle.replace(
      /(dependencies\s*\{)/,
      `$1\n        classpath "org.jetbrains.kotlin:kotlin-gradle-plugin:2.0.21"`
    );
    fs.writeFileSync(rootGradlePath, rootGradle, 'utf-8');
    console.log('Added kotlin-gradle-plugin to android/build.gradle');
  }
}

// 5. Enable kotlin-android plugin & stdlib in android/app/build.gradle
const appGradlePath = path.join(androidDir, 'app', 'build.gradle');
if (fs.existsSync(appGradlePath)) {
  let appGradle = fs.readFileSync(appGradlePath, 'utf-8');
  if (!appGradle.includes('org.jetbrains.kotlin.android') && !appGradle.includes('kotlin-android')) {
    appGradle = appGradle.replace(
      /(apply plugin:\s*['"]com\.android\.application['"])/,
      `$1\napply plugin: 'org.jetbrains.kotlin.android'`
    );
  }
  if (!appGradle.includes('kotlinOptions')) {
    appGradle = appGradle.replace(
      /(android\s*\{)/,
      `$1\n    kotlinOptions {\n        jvmTarget = '21'\n    }`
    );
  }
  if (!appGradle.includes('kotlin-stdlib')) {
    appGradle = appGradle.replace(
      /(dependencies\s*\{)/,
      `$1\n    implementation "org.jetbrains.kotlin:kotlin-stdlib:2.0.21"`
    );
  }
  fs.writeFileSync(appGradlePath, appGradle, 'utf-8');
  console.log('Enabled Kotlin in android/app/build.gradle');
}

console.log('Native Android overlay & device-activity patch applied successfully.');
