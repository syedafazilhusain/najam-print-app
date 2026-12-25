import os, re, shutil
from PIL import Image
kind, pkg, ver = os.environ['KIND'], os.environ['PKG'], os.environ['VER']
store = os.environ.get('STORE') == '1'  # the Play Store build
app = 'android/app/'
res = app + 'src/main/res/'

def edit(path, *pairs):
    s = open(path).read()
    for a, b in pairs:
        assert re.search(a, s), (path, a)
        s = re.sub(a, lambda m: b, s, count=1)
    open(path, 'w').write(s)

for name in ('MainActivity', 'OrderWatch', 'OfferJob'):
    src = open(f'tools/android/{name}.java').read().replace('__PKG__', pkg).replace('__VERSION__', ver).replace('__STORE__', 'true' if store else 'false')
    open(app + 'src/main/java/' + pkg.replace('.', '/') + f'/{name}.java', 'w').write(src)
os.makedirs(res + 'raw', exist_ok=True)
shutil.copy('tools/android/order.ogg', res + 'raw/order.ogg')
shutil.copytree('tools/android/pics', res + 'drawable-nodpi', dirs_exist_ok=True)

allow = ['POST_NOTIFICATIONS', 'VIBRATE', 'WAKE_LOCK', 'FOREGROUND_SERVICE', 'FOREGROUND_SERVICE_SPECIAL_USE']
allow += ['RECORD_AUDIO', 'MODIFY_AUDIO_SETTINGS', 'ACCESS_COARSE_LOCATION', 'ACCESS_FINE_LOCATION', 'CAMERA', 'RECEIVE_BOOT_COMPLETED'] if kind == 'customer' else [] if kind == 'admin' else ['USE_BIOMETRIC', 'RECEIVE_BOOT_COMPLETED', 'REQUEST_IGNORE_BATTERY_OPTIMIZATIONS']
if store:
    allow = [p for p in allow if not p.startswith('FOREGROUND')]
extra = ''.join(f'    <uses-permission android:name="android.permission.{p}" />\n' for p in allow)
if kind == 'customer':
    extra += '    <uses-feature android:name="android.hardware.microphone" android:required="false" />\n    <uses-feature android:name="android.hardware.camera" android:required="false" />\n    <uses-feature android:name="android.hardware.camera.autofocus" android:required="false" />\n    <uses-feature android:name="android.hardware.location.gps" android:required="false" />\n'
parts = '''    <service android:name=".OrderWatch" android:exported="false" android:foregroundServiceType="specialUse">
            <property android:name="android.app.PROPERTY_SPECIAL_USE_FGS_SUBTYPE" android:value="Tells the shop about new print orders, and a customer when an open order is ready" />
        </service>
        <receiver android:name=".OrderWatch$Decide" android:exported="false" />
        <service android:name=".OfferJob" android:permission="android.permission.BIND_JOB_SERVICE" android:exported="true" />
'''
if store:
    parts = '    ' + parts[parts.index('<service android:name=".OfferJob"'):]
if kind == 'counter':
    parts += '''        <receiver android:name=".OrderWatch$Boot" android:exported="true">
            <intent-filter>
                <action android:name="android.intent.action.BOOT_COMPLETED" />
                <action android:name="android.intent.action.MY_PACKAGE_REPLACED" />
            </intent-filter>
        </receiver>
'''

edit(app + 'build.gradle', (r'versionCode \d+', f'versionCode {ver}'), (r'versionName "[^"]*"', f'versionName "{ver}.0"'),
     (r'    buildTypes \{\n        release \{\n            minifyEnabled true',
      '    signingConfigs {\n        shop {\n            storeFile file(System.getenv("KEYSTORE"))\n            storePassword System.getenv("KEYSTORE_PASS")\n            keyAlias "najam"\n            keyPassword System.getenv("KEYSTORE_PASS")\n        }\n    }\n'
      '    buildTypes {\n        release {\n            signingConfig signingConfigs.shop\n            minifyEnabled false'))
edit(app + 'src/main/AndroidManifest.xml', (r'android:allowBackup="true"', 'android:allowBackup="false"'),
     (r'</application>', parts + '    </application>'), (r'</manifest>', extra + '</manifest>'))

if kind == 'customer':  # "Najam Print" in the share list of WhatsApp, Gmail and the file manager
    ms = 'application/vnd.openxmlformats-officedocument.'
    types = ''.join(f'                <data android:mimeType="{t}" />\n' for t in ('application/pdf', 'image/*', 'application/msword', 'application/vnd.ms-excel', 'application/vnd.ms-powerpoint',
        ms + 'wordprocessingml.document', ms + 'spreadsheetml.sheet', ms + 'presentationml.presentation'))
    takes = ''.join(f'''
            <intent-filter android:label="@string/app_name">
                <action android:name="android.intent.action.{a}" />
                <category android:name="android.intent.category.DEFAULT" />
{types}            </intent-filter>
''' for a in ('SEND', 'SEND_MULTIPLE'))
    edit(app + 'src/main/AndroidManifest.xml', (r'</activity>', takes + '        </activity>'))
    # "Open with Najam Print" for any PDF on the phone.
    edit(app + 'src/main/AndroidManifest.xml', (r'</activity>', '''
            <intent-filter android:label="@string/app_name">
                <action android:name="android.intent.action.VIEW" />
                <category android:name="android.intent.category.DEFAULT" />
                <category android:name="android.intent.category.BROWSABLE" />
                <data android:scheme="content" android:mimeType="application/pdf" />
            </intent-filter>
        </activity>'''))
    # The scanner opens the phone's own camera. Since Android 11 an app sees the camera app only when it says so here.
    edit(app + 'src/main/AndroidManifest.xml', (r'</manifest>', '''    <queries>
        <intent>
            <action android:name="android.media.action.IMAGE_CAPTURE" />
        </intent>
    </queries>
</manifest>'''))

icon = Image.open(f'public/icons/{kind}-512.png').convert('RGBA')
full = Image.open(f'public/icons/{kind}-full.png').convert('RGBA')
for d, sz in {'mdpi': 48, 'hdpi': 72, 'xhdpi': 96, 'xxhdpi': 144, 'xxxhdpi': 192}.items():
    for n in ('ic_launcher', 'ic_launcher_round'):
        icon.resize((sz, sz), Image.LANCZOS).save(f'{res}mipmap-{d}/{n}.png')
    full.resize((int(sz * 2.25),) * 2, Image.LANCZOS).save(f'{res}mipmap-{d}/ic_launcher_foreground.png')
# one-colour mark: the status bar, and "themed icons" on Android 13+
N = 'M128,126H230.4L304,292.4V218H384V386H281.6L208,219.6V386H128Z'
FOLD = 'M316,126L384,194H316Z'
def vector(size, scale):
    paths = ''.join(f'<path android:pathData="{d}" android:fillColor="#FFFFFFFF" android:strokeColor="#FFFFFFFF" android:strokeWidth="8" android:strokeLineJoin="round"/>' for d in (N, FOLD))
    return (f'<vector xmlns:android="http://schemas.android.com/apk/res/android" android:width="{size}dp" android:height="{size}dp" android:viewportWidth="512" android:viewportHeight="512">'
            f'<group android:pivotX="256" android:pivotY="256" android:scaleX="{scale}" android:scaleY="{scale}">{paths}</group></vector>')
open(res + 'drawable/ic_stat.xml', 'w').write(vector(24, 1.6))
open(res + 'drawable/ic_mono.xml', 'w').write(vector(108, .75))
for n in ('ic_launcher', 'ic_launcher_round'):
    edit(f'{res}mipmap-anydpi-v26/{n}.xml', (r'</adaptive-icon>', '    <monochrome android:drawable="@drawable/ic_mono"/>\n</adaptive-icon>'))
for root, _, files in os.walk(res):
    for f in files:
        if f == 'splash.png':
            w, h = Image.open(os.path.join(root, f)).size
            s = Image.new('RGB', (w, h), (245, 244, 250)); k = icon.resize((min(w, h) // 3,) * 2, Image.LANCZOS)
            s.paste(k, ((w - k.width) // 2, (h - k.height) // 2), k); s.save(os.path.join(root, f))
