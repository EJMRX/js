
!function () {
    "use strict"; // تفعيل الوضع الصارم

    // دالة تسجيل الأخطاء في Console
    function e(e) {
        try {
            // إذا لم يكن Console موجوداً، أوقف الدالة
            if ("undefined" == typeof console) return;

            // إذا كانت console.error موجودة استخدمها
            // وإلا استخدم console.log
            "error" in console ? console.error(e) : console.log(e);

        } catch (e) {
            // تجاهل الأخطاء التي تحدث أثناء تسجيل الأخطاء
        }
    }

    // دالة معالجة الرابط وإرجاع قيمة href
    function t(e) {

        // إنشاء عنصر a مؤقت داخل العنصر d
        // واستبدال علامات الاقتباس المزدوجة بترميز HTML
        return d.innerHTML = '<a href="' + e.replace(/"/g, "&quot;") + '"></a>',

        // قراءة خاصية href من الرابط المنشأ
        // وإرجاع نص فارغ إذا لم توجد قيمة
        d.childNodes[0].getAttribute("href") || "";
    }

    // دالة استخراج رقم HEX من النص
    function r(e, t) {

        // استخراج حرفين ابتداءً من الموضع المحدد
        var r = e.substr(t, 2);

        // تحويل الرقم من النظام السادس عشر إلى العشري
        return parseInt(r, 16);
    }

    // دالة فك تشفير البريد الإلكتروني
    function n(n, c) {

        // المرور على النص المشفر بمقدار حرفين في كل مرة
        // o: النص الناتج
        // a: مفتاح XOR المستخرج من أول بايت
        // i: موضع قراءة البيانات
        for (
            var o = "",
                a = r(n, c),
                i = c + 2;

            i < n.length;
            i += 2
        ) {

            // استخراج بايت مشفر وتنفيذ XOR باستخدام المفتاح
            var l = r(n, i) ^ a;

            // تحويل الرقم إلى حرف وإضافته للنص الناتج
            o += String.fromCharCode(l);
        }

        try {

            // تحويل النص إلى ترميز UTF-8 مقروء
            o = decodeURIComponent(escape(o));

        } catch (u) {

            // تسجيل خطأ فك الترميز
            e(u);
        }

        // معالجة النص الناتج كرابط وإرجاعه
        return t(o);
    }

    // دالة فك تشفير روابط البريد الإلكتروني
    function c(t) {

        // الحصول على جميع روابط a داخل العنصر المحدد
        for (
            var r = t.querySelectorAll("a"),
                c = 0;

            c < r.length;
            c++
        )

        try {

            // الحصول على الرابط الحالي
            var o = r[c],

                // البحث عن علامة حماية Cloudflare داخل الرابط
                a = o.href.indexOf(l);

            // إذا عثرنا على العلامة:
            // فك تشفير البريد وإضافة mailto:
            a > -1 && (
                o.href = "mailto:" + n(o.href, a + l.length)
            );

        } catch (i) {

            // تسجيل الخطأ
            e(i);
        }
    }

    // دالة فك تشفير النصوص المخفية
    function o(t) {

        // البحث عن جميع العناصر التي تحمل محدد البريد المخفي
        for (
            var r = t.querySelectorAll(u),
                c = 0;

            c < r.length;
            c++
        )

        try {

            // العنصر الحالي
            var o = r[c],

                // العنصر الأب
                a = o.parentNode,

                // استخراج البيانات المشفرة من الخاصية
                i = o.getAttribute(f);

            // إذا كانت البيانات المشفرة موجودة
            if (i) {

                // فك تشفير البيانات
                var l = n(i, 0),

                    // إنشاء عقدة نصية بالبريد الناتج
                    d = document.createTextNode(l);

                // استبدال العنصر المخفي بالنص الحقيقي
                a.replaceChild(d, o);
            }

        } catch (h) {

            // تسجيل الخطأ
            e(h);
        }
    }

    // دالة معالجة عناصر HTML Template
    function a(t) {

        // البحث عن جميع عناصر template
        for (
            var r = t.querySelectorAll("template"),
                n = 0;

            n < r.length;
            n++
        )

        try {

            // معالجة محتوى كل template
            i(r[n].content);

        } catch (c) {

            // تسجيل الخطأ
            e(c);
        }
    }

    // الدالة الرئيسية التي تنفذ جميع عمليات المعالجة
    function i(t) {

        try {

            // معالجة روابط البريد الإلكتروني
            c(t),

            // معالجة النصوص المخفية
            o(t),

            // معالجة محتوى عناصر template
            a(t);

        } catch (r) {

            // تسجيل أي خطأ عام
            e(r);
        }
    }

    // علامة روابط البريد الإلكتروني المحمية من Cloudflare
    var l = "/cdn-cgi/l/email-protection#",

        // محدد CSS لعناصر البريد الإلكتروني المخفي
        u = ".__cf_email__",

        // اسم الخاصية التي تحمل البيانات المشفرة
        f = "data-cfemail",

        // إنشاء عنصر div مؤقت لمعالجة الروابط
        d = document.createElement("div");

    // بدء معالجة المستند بالكامل
    i(document),

    // دالة مجهولة تنفذ مباشرة لحذف عنصر السكربت
    function () {

        // محاولة الحصول على السكربت الحالي
        // وإذا لم يكن متاحاً، استخدم آخر سكربت في الصفحة
        var e = document.currentScript ||
            document.scripts[document.scripts.length - 1];

        // حذف عنصر السكربت من الصفحة
        e.parentNode.removeChild(e);

    }(); // تشغيل دالة الحذف مباشرة

}(); // تشغيل الدالة الرئيسية مباشرة
