
(function () {
    'use strict'; // تفعيل الوضع الصارم في JavaScript

    var region; // منطقة HTML التي ستحتوي على الإشعار
    var timer; // معرف المؤقت المسؤول عن إغلاق الإشعار
    var duration = 6500; // مدة عرض الإشعار: 6500 ميلي ثانية = 6.5 ثوانٍ

    // إنشاء دالة عامة يمكن استدعاؤها من أي مكان في الصفحة
    window.DropShowToast = function (message, type) {

        // إذا لم توجد رسالة، أوقف تنفيذ الدالة
        if (!message) return;

        // تحديد الرمز الخاص بكل نوع من أنواع الإشعارات
        var icons = {
            success: '✓', // نجاح
            error: '!',    // خطأ
            warning: '!',  // تحذير
            info: 'i'      // معلومات
        };

        // إذا كان النوع غير موجود، استخدم success كنوع افتراضي
        if (!Object.prototype.hasOwnProperty.call(icons, type)) type = 'success';

        // إذا لم تكن منطقة الإشعارات قد أُنشئت بعد
        if (!region) {

            // إنشاء عنصر div جديد
            region = document.createElement('div');

            // إضافة CSS Class إلى منطقة الإشعارات
            region.className = 'drop-toast-region';

            // تعريف العنصر كمنطقة حالة لقارئات الشاشة
            region.setAttribute('role', 'status');

            // قراءة محتوى الإشعار كوحدة واحدة
            region.setAttribute('aria-atomic', 'true');

            // إضافة منطقة الإشعارات إلى جسم الصفحة
            document.body.appendChild(region);
        }

        // إلغاء المؤقت السابق إن وجد
        clearTimeout(timer);

        // إنشاء عنصر div يمثل الإشعار
        var toast = document.createElement('div');

        // إضافة الفئات الخاصة بتنسيق الإشعار ونوعه
        toast.className = 'drop-card drop-toast drop-toast--' + type;

        // تحديد مدة الإشعار داخل متغير CSS
        toast.style.setProperty('--drop-toast-duration', duration + 'ms');

        // إنشاء عنصر الأيقونة
        var mark = document.createElement('span');

        // تحديد CSS Class للأيقونة
        mark.className = 'drop-toast-mark';

        // إخفاء الأيقونة عن قارئات الشاشة
        mark.setAttribute('aria-hidden', 'true');

        // وضع الرمز المناسب حسب نوع الإشعار
        mark.textContent = icons[type];

        // إنشاء عنصر نص الرسالة
        var text = document.createElement('span');

        // وضع الرسالة كنص عادي دون تفسير HTML
        text.textContent = message;

        // إنشاء زر الإغلاق
        var close = document.createElement('button');

        // تحديد نوع الزر حتى لا يرسل نموذجاً
        close.type = 'button';

        // إضافة CSS Class لزر الإغلاق
        close.className = 'drop-toast-close';

        // تحديد اسم الزر لقارئات الشاشة مع دعم الترجمة
        close.setAttribute(
            'aria-label',
            typeof window.dl === 'function'
                ? window.dl('common.close', 'Close')
                : 'Close'
        );

        // وضع علامة الإغلاق داخل الزر
        close.textContent = '×';

        // إنشاء عنصر شريط التقدم
        var progress = document.createElement('span');

        // إضافة CSS Class لشريط التقدم
        progress.className = 'drop-toast-progress';

        // إخفاء شريط التقدم عن قارئات الشاشة
        progress.setAttribute('aria-hidden', 'true');

        // تعريف دالة إغلاق الإشعار
        function dismiss() {

            // التأكد من أن الإشعار لا يزال داخل منطقة الإشعارات
            if (toast.parentNode !== region) return;

            // إلغاء المؤقت الحالي
            clearTimeout(timer);

            // إزالة الإشعار من الصفحة
            toast.remove();
        }

        // عند الضغط على زر الإغلاق، نفذ دالة dismiss
        close.addEventListener('click', dismiss);

        // تجميع الأيقونة والنص والزر وشريط التقدم داخل الإشعار
        toast.append(mark, text, close, progress);

        // حذف الإشعار القديم وإضافة الإشعار الجديد
        region.replaceChildren(toast);

        // إغلاق الإشعار تلقائياً بعد انتهاء المدة المحددة
        timer = setTimeout(dismiss, duration);

    }; // نهاية الدالة DropShowToast

})(); // نهاية وتشغيل الدالة الرئيسية
