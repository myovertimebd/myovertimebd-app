# My Overtime BD — Rules Book (`RULES.md`)

1. **Approval Gate:** বড় পরিবর্তন, ডিপ্লয় বা ডেটা ডিলিটের আগে ব্যবহারকারীর অনুমোদন নিতে হবে।
2. **100% Login-Free; রেকর্ড শুধু ডিভাইসে (২ জানুয়ারি ২০২৭-এ মালিকের সিদ্ধান্তে হালনাগাদ):** কোনো লগইন, অ্যাকাউন্ট বা Supabase থাকবে না। ব্যবহারকারীর নাম, বেতন, OT, এন্ট্রি ও PIN শুধু নিজের ডিভাইসেই থাকবে (`localStorage` + `navigator.storage.persist()` + JSON Backup/Restore + PNG Save to Gallery) — এগুলো কখনো কোনো সার্ভারে যাবে না। অ্যাপ শুধু `admin.myovertimebd.com/api/public/*`-এর সাথে কথা বলতে পারবে, এবং কেবল এই তিন কাজে: (ক) নতুন ভার্সন আছে কি না দেখা, (খ) মালিকের প্রকাশিত in-app নোটিশ আনা, (গ) দিনে সর্বোচ্চ একবার বেনামি check-in — যাতে থাকে শুধু একটি এলোমেলো install নম্বর, channel ও app version (`app/lib/remote.mjs`-এর `buildPingBody()`; এই তালিকায় নতুন কিছু যোগ করতে মালিকের আলাদা অনুমোদন লাগবে)। ব্যবহারকারী Settings থেকে check-in বন্ধ করতে পারবেন। সার্ভার না পেলে অ্যাপ আগের মতোই পুরোপুরি কাজ করবে।
3. **Single Source of Truth:** বেতন, ওভারটাইম, সরকারি ছুটি ও বাংলা তারিখের সব হিসাব শুধু `app/lib/pay.mjs` এবং `app/lib/salary-calculator.mjs` থেকে আসবে।
4. **Effective-Month Versioning:** কোনো মাসের বেতন বদলালে আগের বা ভবিষ্যতের অন্য মাসের রেকর্ড মুছে ফেলা যাবে না (`withNewSalary()` invariant)।
5. **Offline Privacy:** QR কোড, চার্ট ও ব্যাকআপ ১০০% অফলাইনে কাজ করবে; কোনো তৃতীয় পক্ষের ট্র্যাকিং/analytics SDK থাকবে না (নিজস্ব বেনামি check-in: নিয়ম ২ দেখুন)।
6. **Honest Verification:** প্রতি আপডেটে `npm test`, `npm run lint`, `npm run build` ও `npm audit`-এর আসল ফলাফল জানাতে হবে।
