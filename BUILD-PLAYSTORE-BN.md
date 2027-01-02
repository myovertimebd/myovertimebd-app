# My Overtime BD (v3.6.3 Play Store Ready) — VS Code থেকে Android APK / Play Store (.aab) বিল্ড গাইড

এই প্রজেক্টে **Next.js Static Export (`out/`) + Capacitor Android (`android/`, API 36 / AGP 8.9.1 / Gradle 8.11.1)** সম্পূর্ণ সেটআপ করা আছে।
অ্যাপটি **১০০% অফলাইন**, `android:allowBackup="false"`, কোনো লগইন/সার্ভার/Supabase নেই, ফন্ট ও Remix Icon লোকালেই বান্ডেল করা।
`QuickOtWidget.java ↔ MainActivity.java` ব্রিজ, Android 15/16 Edge-to-Edge safe-area প্যাডিং, ইন-অ্যাপ পে-স্লিপ প্রিভিউ মোডাল, এবং Privacy-safe PIN রিসেট সম্পূর্ণ যুক্ত।

## ১) প্রয়োজনীয় টুল (আপনার কম্পিউটারে)
- **VS Code**
- **Node.js 20+**
- **Android Studio** (Meerkat বা নতুন — JDK 21, AGP 8.9.1+, এবং **Android SDK 36** সহ)
- Google Play Console অ্যাকাউন্ট (ওয়ান-টাইম `$25`)

## ২) VS Code টার্মিনালে বিল্ড ও সিঙ্ক
```bash
cd myovertimebd
npm install
npm test
npm run lint
npm run build         # out/ ফোল্ডারে ১০০% স্ট্যাটিক বিল্ড তৈরি হবে
npx cap sync android  # out/ ফাইলগুলো android/ প্রজেক্টে কপি হবে
npx cap open android  # Android Studio ওপেন হবে
```

*(প্রথমবার `android/` ফোল্ডার না থাকলে আগে `npx cap add android` রান করুন।)*

## ৩) `.apk` (ওয়েবসাইটে ডাইরেক্ট ডাউনলোড) এবং `.aab` (Google Play Store) তৈরি
Android Studio ওপেন হলে:
1. **Debug / Test APK:** `Build → Build Bundle(s) / APK(s) → Build APK(s)`
2. **Signed Release `.aab` (Play Store-এর জন্য বাধ্যতামূলক):**
   - `Build → Generate Signed Bundle / APK...`
   - **Android App Bundle** সিলেক্ট করুন → **Create new...** দিয়ে একটি Keystore (`.jks`) ফাইল বানান *(পাসওয়ার্ড ও `.jks` ফাইল নিরাপদ জায়গায় ব্যাকআপ রাখুন — হারালে অ্যাপ আপডেট করা যাবে না!)*।
   - Build Variant: **release** → `app-release.aab` তৈরি হবে।
3. **Direct Signed `.apk` (`myovertimebd.com`-এর জন্য):** একই Keystore দিয়ে **APK → release** বিল্ড করে `myovertimebd-website/downloads/myovertimebd.apk`-এ আপলোড করুন।

## ৪) Google Play Store চেকলিস্ট
- **App ID:** `com.myovertimebd.app` · **Version:** `versionCode 2` / `versionName "3.6.3"` · **Target SDK:** `API 36` (Android 16)
- **Icon (512×512):** `public/icon-512.png`
- **Feature Graphic (1024×500):** `myovertimebd-website/assets/playstore-feature-1024x500.png`
- **Privacy Policy URL:** `https://myovertimebd.com/privacy-policy.html` *(বাধ্যতামূলক!)*
- **Data Safety Form:**
  - *Does your app collect or share any user data?* → **No** *(সব ডেটা শুধু ইউজারের ফোনে `localStorage`-এ থাকে; শুধু ঐচ্ছিক নামাজের সময় API থেকে পড়া হয়)*।
- **App Access:** কোনো লগইন নেই (All functionality available without credentials)।
- **Government Apps Declaration:** **No** *(Non-Government Disclaimer অ্যাপে ও ওয়েবসাইটে দেওয়া আছে)*।
- **Ads / Content Rating:** No Ads · Everyone।
- **নতুন পার্সোনাল Play Console নিয়ম:** প্রোডাকশনে প্রকাশের আগে **১২ জন টেস্টারকে ১৪ দিন** Closed Testing-এ রাখতে হবে।

## ৫) Android Studio ছাড়াই GitHub Actions দিয়ে `.apk` / `.aab` বিল্ড (সবচেয়ে সহজ)
এই প্রজেক্টে `.github/workflows/build-android.yml` প্রস্তুত আছে:
1. GitHub-এ একটি Private বা Public Repository তৈরি করে `myovertimebd/` ফোল্ডারের সব ফাইল পুশ করুন।
2. GitHub Repo → **Actions** → **Build Android APK & AAB** → **Run workflow** চাপুন।
3. প্রায় ৩–৪ মিনিটের মধ্যে নিচে **Artifacts → `MyOvertimeBD-debug-apk`** থেকে সরাসরি `.apk` ডাউনলোড করে ফোনে ইনস্টল করুন!
   - *(Play Store-এর জন্য Signed `.aab` চাইলে GitHub Repo → Settings → Secrets and variables → Actions-এ `ANDROID_KEYSTORE_BASE64`, `KEYSTORE_PASSWORD`, `KEY_ALIAS`, এবং `KEY_PASSWORD` যোগ করে `build_aab` চেকবক্স চালু করে রান করুন।)*

## ৬) `myovertimebd.com` `.well-known/assetlinks.json`
Play Store থেকে **App Integrity → App signing key certificate (SHA-256 fingerprint)** কপি করে `myovertimebd-website/.well-known/assetlinks.json`-এ বসান।
