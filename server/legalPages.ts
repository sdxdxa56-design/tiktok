export function renderTermsOfServiceHtml(appUrl: string): string {
  return `<!doctype html>
<html lang="ar" dir="rtl">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>شروط الخدمة — تيك فلو (TikFlow Terms of Service)</title>
    <style>
      body { font-family: system-ui, -apple-system, sans-serif; background: #f8fafc; color: #0f172a; line-height: 1.7; margin: 0; padding: 32px 16px; }
      main { max-width: 820px; margin: 0 auto; background: #ffffff; border: 1px solid #e2e8f0; border-radius: 12px; padding: 32px; }
      h1 { font-size: 1.5rem; margin-top: 0; }
      h2 { font-size: 1.1rem; margin-top: 24px; border-top: 1px solid #f1f5f9; padding-top: 16px; }
      .meta { color: #475569; font-size: 0.875rem; margin-bottom: 24px; }
      .en { direction: ltr; text-align: left; color: #334155; background: #f8fafc; padding: 16px; border-radius: 8px; border: 1px solid #e2e8f0; margin-top: 24px; }
      a { color: #fe2c55; text-decoration: none; font-weight: 600; }
    </style>
  </head>
  <body>
    <main>
      <h1>شروط الخدمة الرسمية — تطبيق تيك فلو (TikFlow)</h1>
      <p class="meta">آخر تحديث: 15 ديسمبر 2026 · الموقع الرسمي: <span dir="ltr">${appUrl}</span></p>

      <h2>1. قبول الشروط ونطاق الخدمة</h2>
      <p>باستخدامك لتطبيق تيك فلو (TikFlow)، فإنك توافق على الالتزام بهذه الشروط وبسياسات مطوري تيك توك الرسمية. يوفر التطبيق واجهة إدارة وتحليل لحسابات تيك توك عبر بوابة التفويض الرسمية (TikTok Login Kit) وأدوات تحليل ملفات تصدير البيانات المحلية.</p>

      <h2>2. الربط الرسمي وحساب المستخدم</h2>
      <p>لا يطلب التطبيق كلمة مرور حسابك في تيك توك مطلقاً. يتم تسجيل الدخول حصراً عبر بوابة TikTok OAuth 2.0 الرسمية، ويمكنك فصل الحساب وإلغاء الصلاحية في أي وقت.</p>

      <h2>3. ضوابط الاستخدام والامتثال لتيك توك</h2>
      <p>يلتزم المستخدم بعدم استخدام القوالب أو أدوات المراسلة في إرسال رسائل مزعجة (Spam) أو مخالفة إرشادات مجتمع تيك توك. أي تكامل تلقائي لحسابات الأعمال يخضع لموافقات TikTok Business Messaging API.</p>

      <h2>4. إخلاء المسؤولية والتعديلات</h2>
      <p>تُقدَّم الأداة كما هي دون ضمان استمرارية واجهات الطرف الثالث، ويحتفظ مشغّل التطبيق بحق تحديث هذه الشروط بما يتوافق مع تحديثات منصة تيك توك.</p>

      <div class="en">
        <h2 style="margin-top:0;border:0;padding:0;">Terms of Service (English Summary) — TikFlow</h2>
        <p>By accessing or using TikFlow, you agree to comply with these Terms of Service and the TikTok Developer Terms of Service. TikFlow authenticates users exclusively via official TikTok Login Kit OAuth 2.0 and never collects or stores TikTok account passwords.</p>
        <p>Relationship analytics (following, mutuals, non-followers) are processed locally from user-exported TikTok data archives in the browser. Users are responsible for complying with TikTok Community Guidelines when sending direct messages.</p>
        <p>Users may revoke access and disconnect their TikTok account at any time from the dashboard or TikTok account security settings.</p>
      </div>

      <p style="margin-top:24px;"><a href="/">العودة إلى تطبيق تيك فلو</a> · <a href="/privacy">سياسة الخصوصية</a></p>
    </main>
  </body>
</html>`;
}

export function renderPrivacyPolicyHtml(appUrl: string): string {
  return `<!doctype html>
<html lang="ar" dir="rtl">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>سياسة الخصوصية — تيك فلو (TikFlow Privacy Policy)</title>
    <style>
      body { font-family: system-ui, -apple-system, sans-serif; background: #f8fafc; color: #0f172a; line-height: 1.7; margin: 0; padding: 32px 16px; }
      main { max-width: 820px; margin: 0 auto; background: #ffffff; border: 1px solid #e2e8f0; border-radius: 12px; padding: 32px; }
      h1 { font-size: 1.5rem; margin-top: 0; }
      h2 { font-size: 1.1rem; margin-top: 24px; border-top: 1px solid #f1f5f9; padding-top: 16px; }
      .meta { color: #475569; font-size: 0.875rem; margin-bottom: 24px; }
      .en { direction: ltr; text-align: left; color: #334155; background: #f8fafc; padding: 16px; border-radius: 8px; border: 1px solid #e2e8f0; margin-top: 24px; }
      a { color: #fe2c55; text-decoration: none; font-weight: 600; }
    </style>
  </head>
  <body>
    <main>
      <h1>سياسة الخصوصية الرسمية — تطبيق تيك فلو (TikFlow)</h1>
      <p class="meta">آخر تحديث: 15 ديسمبر 2026 · الموقع الرسمي: <span dir="ltr">${appUrl}</span></p>

      <h2>1. البيانات التي نجمعها من TikTok API</h2>
      <p>عند تسجيل الدخول عبر TikTok Login Kit، يطلب التطبيق فقط الصلاحيات المصرح بها (<code dir="ltr">user.info.basic</code>، <code dir="ltr">user.info.profile</code>، <code dir="ltr">user.info.stats</code>) لعرض اسمك وصورتك الرمزية وإحصائيات حسابك العامة داخل لوحة التحكم.</p>

      <h2>2. معالجة قوائم المتابعة محلياً</h2>
      <p>عند رفع ملف تصدير بياناتك (.zip أو .json) لتحليل من تتابعهم ومن لا يتابعونك، تتم قراءة الملف ومعالجته بالكامل داخل متصفحك (Client-Side) وتُحفظ النتائج في ذاكرة متصفحك المحلية فقط دون رفعها إلى أي خادم خارجي.</p>

      <h2>3. الجلسات وحفظ رموز الوصول</h2>
      <p>تُحفظ رموز الوصول (OAuth Access Tokens) في جلسة خادم مؤقتة مشفرة وملفات ارتباط آمنة (<code dir="ltr">HttpOnly; Secure; SameSite=None</code>) ولا تُشارك أو تُباع لأي جهة خارجية.</p>

      <h2>4. حذف البيانات وإلغاء الربط</h2>
      <p>يمكنك الضغط على «فصل الحساب» في أي وقت لمسح جلسة الخادم فوراً، أو إلغاء وصول التطبيق من إعدادات الأمان في حسابك على تيك توك.</p>

      <div class="en">
        <h2 style="margin-top:0;border:0;padding:0;">Privacy Policy (English Summary) — TikFlow</h2>
        <p>TikFlow respects your privacy. When you sign in using TikTok Login Kit, we only access the authorized profile and statistics fields (<code>user.info.basic</code>, <code>user.info.profile</code>, <code>user.info.stats</code>) to display your account overview.</p>
        <p>Uploaded TikTok data export files (<code>.zip</code> / <code>.json</code>) are parsed strictly locally in your browser and never uploaded to third-party servers. OAuth access tokens remain server-side in short-lived sessions secured with <code>HttpOnly; Secure; SameSite=None</code> cookies.</p>
        <p>We do not sell, rent, or share user data with third parties. You may disconnect and delete your active session at any time via the "Disconnect" button.</p>
      </div>

      <p style="margin-top:24px;"><a href="/">العودة إلى تطبيق تيك فلو</a> · <a href="/terms">شروط الخدمة</a></p>
    </main>
  </body>
</html>`;
}
