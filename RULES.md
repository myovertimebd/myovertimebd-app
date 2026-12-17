# My Overtime BD — Rules Book (`RULES.md`)

1. **Approval Gate:** বড় পরিবর্তন, ডিপ্লয় বা ডেটা ডিলিটের আগে ব্যবহারকারীর অনুমোদন নিতে হবে।
2. **100% Login-Free & Server-Free:** কোনো লগইন, অ্যাকাউন্ট, Supabase, Admin Panel বা ব্যাকএন্ড API সার্ভার থাকবে না। সব ডেটা ব্যবহারকারীর নিজস্ব ডিভাইসেই (`localStorage` + `navigator.storage.persist()` + JSON Backup/Restore + PNG Save to Gallery) সংরক্ষিত থাকবে।
3. **Single Source of Truth:** বেতন, ওভারটাইম, সরকারি ছুটি ও বাংলা তারিখের সব হিসাব শুধু `app/lib/pay.mjs` এবং `app/lib/salary-calculator.mjs` থেকে আসবে।
4. **Effective-Month Versioning:** কোনো মাসের বেতন বদলালে আগের বা ভবিষ্যতের অন্য মাসের রেকর্ড মুছে ফেলা যাবে না (`withNewSalary()` invariant)।
5. **Offline Privacy:** QR কোড, চার্ট ও ব্যাকআপ ১০০% অফলাইনে কাজ করবে; কোনো ট্র্যাকিং API থাকবে না।
6. **Honest Verification:** প্রতি আপডেটে `npm test`, `npm run lint`, `npm run build` ও `npm audit`-এর আসল ফলাফল জানাতে হবে।
