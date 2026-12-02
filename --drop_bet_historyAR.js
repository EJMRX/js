
/**
 * Shared bet-history loader for Drop freebitco games.
 * نظام مشترك لتحميل سجل الرهانات لألعاب Drop وFreeBitco.
 *
 * 15-day window:
 * نافذة السجل تمتد لمدة 15 يوماً حسب وصف المطور.
 *
 * server pages:
 * البيانات يتم تحميلها على صفحات من السيرفر (Pagination).
 *
 * FreeBitco-style:
 * طريقة العرض تشبه FreeBitco.
 *
 * DATE: DD/MM/YYYY groups:
 * تجميع الرهانات حسب التاريخ، مثال 02/12/2026.
 *
 * expand BB/BA/BAB/BAA strip:
 * إمكانية توسيع الرهان لإظهار أربعة أرصدة:
 * BB  = Balance Before
 * BA  = Balance After
 * BAB = Bonus Balance Before
 * BAA = Bonus Balance After
 *
 * Usage:
 * طريقة الاستخدام:
 *
 * var h = DropBetHistory.create({
 *     game: 'Mines',       // اسم اللعبة.
 *     perPage: 10,         // عدد السجلات في الصفحة.
 *     filter: fn           // دالة اختيار السجلات.
 * });
 *
 * h.load();                // تحميل السجلات.
 * h.prepend(row);          // إضافة رهان جديد في بداية القائمة.
 *
 * DropBetHistory.appendGroupedRows(
 *     $rows,                // عنصر jQuery الذي سيحتوي السجلات.
 *     pageRows,             // بيانات الصفحة الحالية.
 *     {
 *         headHtml: '...',  // HTML الخاص برأس الجدول.
 *         renderRow: fn     // دالة إنشاء HTML لكل رهان.
 *     }
 * );
 */

(function (window, $) {

    // تشغيل Strict Mode:
    // يجعل JavaScript أكثر صرامة في التعامل مع الأخطاء.
    // مثلاً يمنع إنشاء متغيرات عامة دون تعريفها.
    'use strict';


    // ==================================================
    // 1. دالة CSRF Payload
    // ==================================================

    function csrfPayload(base) {

        // البحث داخل Cookies عن قيمة csrf_cookie_name.
        // Regular Expression يبحث عن اسم Cookie ثم يقرأ قيمته.
        var csrf = (
            document.cookie.match(
                /(?:^|;\s*)csrf_cookie_name=([a-zA-Z0-9]+)/
            ) || []
        )[1]

        // إذا لم نجد الرمز في Cookie،
        // نحاول استخدام المتغير العام CSRF_HASH.
        || (typeof CSRF_HASH !== 'undefined' ? CSRF_HASH : '');

        // نسخ البيانات الأصلية التي سنرسلها إلى السيرفر.
        var payload = base;

        // التحقق من وجود اسم CSRF_NAME
        // والتأكد من أن قيمة CSRF Token ليست فارغة.
        if (typeof CSRF_NAME !== 'undefined' && csrf) {

            // إضافة CSRF Token إلى البيانات.
            // encodeURIComponent يحول الرموز الخاصة إلى صيغة آمنة للنقل.
            payload += '&' + CSRF_NAME + '=' + encodeURIComponent(csrf);
        }

        // إرجاع البيانات بعد إضافة CSRF Token.
        return payload;
    }
    // ==================================================
    // 2. دالة pad2
    // ==================================================

    function pad2(n) {

        // تحويل القيمة إلى عدد صحيح.
        // إذا كانت القيمة غير صالحة نستخدم 0.
        n = parseInt(n, 10) || 0;

        // إذا كان الرقم أصغر من 10 نضيف صفراً قبله.
        // مثال: 5 تصبح 05.
        return (n < 10 ? '0' : '') + n;
    }


    // ==================================================
    // 3. دالة escapeHtml
    // ==================================================

    function escapeHtml(value) {

        // إنشاء عنصر DIV مؤقت بواسطة jQuery.
        return $('<div>')

            // إدخال القيمة كنص وليس كـ HTML.
            // إذا كانت القيمة null أو undefined نستخدم نصاً فارغاً.
            .text(value == null ? '' : String(value))

            // استخراج HTML بعد تحويل الرموز الخاصة.
            // مثال: < تصبح &lt;
            // الهدف تقليل خطر XSS عند عرض النصوص.
            .html();
    }


    // ==================================================
    // 4. الحصول على تاريخ اليوم بصيغة YYYY-MM-DD
    // ==================================================

    function todayKey() {

        // الحصول على التاريخ والوقت الحاليين من المتصفح.
        var d = new Date();

        // إرجاع التاريخ بصيغة:
        // السنة-الشهر-اليوم.
        // مثال: 2026-12-02.
        return d.getFullYear() + '-' +
            pad2(d.getMonth() + 1) + '-' +
            pad2(d.getDate());
    }


    // ==================================================
    // 5. الحصول على تاريخ اليوم بصيغة DD/MM/YYYY
    // ==================================================

    function todayLabel() {

        // الحصول على التاريخ الحالي.
        var d = new Date();

        // إرجاع التاريخ بصيغة اليوم/الشهر/السنة.
        // مثال: 02/12/2026.
        return pad2(d.getDate()) + '/' +
            pad2(d.getMonth() + 1) + '/' +
            d.getFullYear();
    }


    // ==================================================
    // 6. تحويل التاريخ من YYYY-MM-DD إلى DD/MM/YYYY
    // ==================================================

    /** Y-m-d → DD/MM/YYYY */
    function labelFromKey(key) {

        // تحويل القيمة إلى نص.
        // إذا لم توجد قيمة نستخدم نصاً فارغاً.
        key = String(key || '');

        // البحث عن تاريخ مطابق للصيغة:
        // أربعة أرقام للسنة، ثم رقمين للشهر، ثم رقمين لليوم.
        var m = key.match(/^(\d{4})-(\d{2})-(\d{2})$/);

        // إذا وجدنا تاريخاً مطابقاً.
        if (m) {

            // m[1] = السنة.
            // m[2] = الشهر.
            // m[3] = اليوم.
            //
            // نعيد ترتيبها إلى يوم/شهر/سنة.
            return m[3] + '/' + m[2] + '/' + m[1];
        }

        // إذا لم يكن التاريخ مطابقاً للصيغة،
        // نعيد القيمة الأصلية، أو تاريخ اليوم إذا كانت فارغة.
        return key || todayLabel();
    }


    // ==================================================
    // 7. استخراج مفتاح التاريخ من بيانات الرهان
    // ==================================================

    function rowDateKey(row) {

        // إذا لم يتم تمرير كائن صالح نستخدم كائناً فارغاً.
        row = row || {};

        // إذا كانت البيانات تحتوي date_key،
        // نستخدمه مباشرة.
        if (row.date_key) {
            return String(row.date_key);
        }

        // تحويل date_ts إلى عدد صحيح.
        // يفترض أن تكون القيمة Unix Timestamp بالثواني.
        var ts = parseInt(row.date_ts, 10);

        // إذا كانت قيمة Timestamp أكبر من صفر.
        if (ts > 0) {

            // تحويل Unix Timestamp إلى تاريخ JavaScript.
            // الضرب في 1000 لأن JavaScript يستعمل المللي ثانية.
            var d = new Date(ts * 1000);

            // التأكد من أن التاريخ صالح.
            if (!isNaN(d.getTime())) {

                // إرجاع التاريخ بصيغة YYYY-MM-DD.
                return d.getFullYear() + '-' +
                    pad2(d.getMonth() + 1) + '-' +
                    pad2(d.getDate());
            }
        }

        // محاولة قراءة التاريخ من الحقل date.
        var raw = row.date != null ? String(row.date) : '';

        // إذا بدأ النص بسنة-شهر-يوم،
        // نأخذ أول عشرة أحرف فقط.
        if (/^\d{4}-\d{2}-\d{2}/.test(raw)) {
            return raw.slice(0, 10);
        }

        // إذا لم نجد تاريخاً صالحاً،
        // نستخدم تاريخ اليوم.
        return todayKey();
    }


    // ==================================================
    // 8. استخراج تسمية التاريخ من بيانات الرهان
    // ==================================================

    function rowDateLabel(row) {

        // التأكد من وجود كائن.
        row = row || {};

        // إذا كان date_label موجوداً نستخدمه.
        if (row.date_label) {
            return String(row.date_label);
        }

        // وإلا نحصل على مفتاح التاريخ ونحوله إلى DD/MM/YYYY.
        return labelFromKey(rowDateKey(row));
    }


    // ==================================================
    // 9. استخراج وقت الرهان
    // ==================================================

    function rowTimeDisplay(row) {

        // التأكد من وجود كائن بيانات.
        row = row || {};

        // إذا كان حقل time موجوداً نستخدمه مباشرة.
        if (row.time) {
            return String(row.time);
        }

        // محاولة قراءة الحقل date كنص.
        var raw = row.date != null ? String(row.date) : '';

        // إذا كان النص يحتوي على وقت بصيغة HH:MM:SS.
        if (/^\d{2}:\d{2}:\d{2}$/.test(raw)) {

            // نعيد الوقت كما هو.
            return raw;
        }

        // محاولة الحصول على الوقت من Unix Timestamp.
        var ts = parseInt(row.date_ts, 10);

        // التأكد من أن Timestamp صالح.
        if (ts > 0) {

            // تحويل Timestamp إلى تاريخ JavaScript.
            var d = new Date(ts * 1000);

            // التأكد من صلاحية التاريخ.
            if (!isNaN(d.getTime())) {

                // إرجاع الساعة والدقيقة والثانية.
                // مثال: 14:35:09.
                return pad2(d.getHours()) + ':' +
                    pad2(d.getMinutes()) + ':' +
                    pad2(d.getSeconds());
            }
        }

        // إذا لم نجد وقتاً صالحاً نعيد النص الأصلي.
        return raw;
    }

    // ==================================================
    // 10. إنشاء نظام Bet History
    // ==================================================

    function create(opts) {

        // إذا لم يتم إرسال إعدادات، نستخدم كائناً فارغاً.
        opts = opts || {};

        // إنشاء State: الذاكرة التي تحتفظ بحالة سجل الرهانات.
        var state = {

            // مصفوفة تحتوي على جميع الرهانات المحملة.
            betHistory: [],

            // رقم صفحة العرض الحالية داخل المتصفح.
            historyPage: 0,

            // رقم الصفحة التي سنطلبها من السيرفر.
            serverPage: 1,

            // هل توجد صفحات إضافية في السيرفر؟
            hasMore: false,

            // هل توجد عملية تحميل جارية حالياً؟
            loading: false,

            // عدد الرهانات في كل صفحة.
            // إذا لم يحدد المستخدم العدد نستخدم 10.
            perPage: opts.perPage || 10,

            // اسم اللعبة، مثل Mines.
            game: opts.game || '',

            // دالة تصفية السجلات.
            // لا نقبل إلا Function.
            filter: typeof opts.filter === 'function'
                ? opts.filter
                : null,

            // دالة يتم تنفيذها بعد تحديث العرض.
            onRender: typeof opts.onRender === 'function'
                ? opts.onRender
                : null
        };


        // ==================================================
        // 11. تصفية الرهانات
        // ==================================================

        function filteredRows() {

            // إذا لم توجد دالة تصفية،
            // نعيد نسخة من جميع السجلات.
            if (!state.filter) {
                return state.betHistory.slice();
            }

            // إنشاء مصفوفة جديدة للنتائج التي اجتازت الفلتر.
            var out = [];

            // المرور على جميع الرهانات.
            for (var i = 0; i < state.betHistory.length; i++) {

                // تمرير الرهان إلى دالة التصفية.
                // إذا أعادت true نضيف الرهان إلى النتائج.
                if (state.filter(state.betHistory[i])) {
                    out.push(state.betHistory[i]);
                }
            }

            // إرجاع السجلات بعد التصفية.
            return out;
        }


        // ==================================================
        // 12. تحديث واجهة المستخدم
        // ==================================================

        function render() {

            // التأكد من وجود دالة onRender.
            if (state.onRender) {

                // تمرير السجلات المصفاة والحالة الحالية
                // إلى دالة العرض الخارجية.
                state.onRender(filteredRows(), state);
            }
        }


        // ==================================================
        // 13. تحميل سجل الرهانات من السيرفر
        // ==================================================

        function load(options) {

            // إذا لم يتم إرسال خيارات نستخدم كائناً فارغاً.
            options = options || {};

            // تحديد رقم الصفحة المطلوب.
            // إذا لم يتم تحديده نستخدم الصفحة الأولى.
            var page = options.page || 1;

            // تحديد هل نضيف النتائج الجديدة
            // إلى النتائج القديمة أم نستبدلها.
            var append = !!options.append;

            // إذا كانت هناك عملية تحميل جارية،
            // نوقف الطلب الجديد لمنع تداخل الطلبات.
            if (state.loading) {
                return;
            }

            // تسجيل أن عملية التحميل بدأت.
            state.loading = true;

            // إنشاء البيانات التي سترسل إلى السيرفر.
            var payload = 'data=my_bet_data&page=' +
                encodeURIComponent(page);

            // إذا كان اسم اللعبة موجوداً نضيفه إلى الطلب.
            if (state.game) {

                // ترميز اسم اللعبة قبل إرساله.
                payload += '&game=' +
                    encodeURIComponent(state.game);
            }

            // تنفيذ طلب AJAX باستخدام jQuery.
            $.ajax({

                // عنوان ملف PHP الذي يستقبل الطلب.
                // BASE_URL إذا كان معرفاً، وإلا نستخدم /.
                url: (typeof BASE_URL !== 'undefined'
                    ? BASE_URL
                    : '/') + 'load.php',

                // نوع الطلب HTTP هو POST.
                type: 'POST',

                // إرسال البيانات بعد إضافة CSRF Token.
                data: csrfPayload(payload),

                // ==========================================
                // عند نجاح الاتصال بالسيرفر
                // ==========================================

                success: function (out) {

                    // متغير لتخزين استجابة السيرفر.
                    var obj;

                    // محاولة تحويل الاستجابة النصية إلى JSON.
                    try {
                        obj = JSON.parse(out);
                    }

                    // إذا فشل تحويل JSON نضع null.
                    catch (e) {
                        obj = null;
                    }

                    // انتهت عملية التحميل.
                    state.loading = false;

                    // التحقق من نجاح الاستجابة:
                    // ret == 1 يعني نجاحاً حسب هذا الكود.
                    // my_bet_data يجب أن يكون موجوداً.
                    if (obj && obj.ret == 1 && obj.my_bet_data) {

                        // استخراج قائمة الرهانات من JSON.
                        var rows = obj.my_bet_data;

                        // التأكد أن البيانات عبارة عن Array.
                        // إذا لم تكن مصفوفة نستخدم مصفوفة فارغة.
                        if (!Array.isArray(rows)) {
                            rows = [];
                        }

                        // إذا كان append = true،
                        // نضيف النتائج الجديدة إلى نهاية القائمة.
                        if (append) {

                            // concat ينشئ مصفوفة جديدة
                            // تحتوي البيانات القديمة والجديدة.
                            state.betHistory =
                                state.betHistory.concat(rows);

                        } else {

                            // إذا لم يكن append،
                            // نستبدل البيانات القديمة بالكامل.
                            state.betHistory = rows;

                            // إعادة مؤشر صفحة العرض إلى البداية.
                            state.historyPage = 0;
                        }

                        // حفظ رقم الصفحة الذي أعاده السيرفر.
                        // إذا كانت القيمة غير صالحة نستخدم page.
                        state.serverPage =
                            parseInt(obj.page, 10) || page;

                        // هل السيرفر يقول إن هناك صفحات أخرى؟
                        // تحويل القيمة إلى Boolean.
                        state.hasMore = !!obj.has_more;

                        // إذا أضفنا صفحة جديدة،
                        // نزيد مؤشر صفحات العرض الداخلية.
                        if (append) {
                            state.historyPage++;
                        }
                    }

                    // تحديث الواجهة بعد معالجة الاستجابة.
                    render();
                },


                // ==========================================
                // عند فشل الاتصال بالسيرفر
                // ==========================================

                error: function () {

                    // إلغاء حالة التحميل.
                    state.loading = false;

                    // تحديث العرض حتى لا تبقى الواجهة
                    // في حالة تحميل مستمرة.
                    render();
                }
            });
        }


        // ==================================================
        // 14. التحقق من إمكانية عرض زر Older
        // ==================================================

        function canShowOlder(rows) {

            // إذا لم يتم تمرير قائمة سجلات،
            // نستخدم السجلات المصفاة.
            rows = rows || filteredRows();

            // حساب هل توجد سجلات أخرى في الذاكرة
            // لم يتم عرضها بعد.
            if ((state.historyPage + 1) * state.perPage < rows.length) {

                // توجد سجلات إضافية محملة مسبقاً.
                return true;
            }

            // إذا لم توجد سجلات إضافية محلية،
            // نتحقق هل السيرفر يملك صفحات أخرى.
            return !!state.hasMore;
        }


        // ==================================================
        // 15. الانتقال إلى الرهانات الأحدث
        // ==================================================

        function goNewer() {

            // إذا كان مؤشر الصفحة أكبر من صفر،
            // فهذا يعني أننا لسنا في أول صفحة عرض.
            if (state.historyPage > 0) {

                // تقليل رقم الصفحة للعودة إلى الأحدث.
                state.historyPage--;

                // تحديث العرض.
                render();
            }
        }


        // ==================================================
        // 16. الانتقال إلى الرهانات الأقدم
        // ==================================================

        function goOlder() {

            // الحصول على قائمة الرهانات بعد التصفية.
            var rows = filteredRows();

            // التحقق هل توجد بيانات قديمة محملة مسبقاً.
            if ((state.historyPage + 1) * state.perPage < rows.length) {

                // الانتقال إلى صفحة العرض التالية.
                state.historyPage++;

                // تحديث الواجهة.
                render();

                // لا حاجة إلى طلب بيانات جديدة من السيرفر.
                return;
            }

            // إذا لم توجد بيانات محلية إضافية،
            // ولكن السيرفر لديه صفحات أخرى،
            // ولم تكن هناك عملية تحميل جارية:
            if (state.hasMore && !state.loading) {

                // طلب الصفحة التالية من السيرفر.
                // append = true يعني إضافة البيانات الجديدة
                // إلى القائمة الحالية دون حذف القديمة.
                load({
                    page: state.serverPage + 1,
                    append: true
                });
            }
        }


        // ==================================================
        // 17. إضافة رهان جديد إلى بداية القائمة
        // ==================================================

        function prepend(row) {

            // إذا لم يتم تمرير رهان صالح نوقف العملية.
            if (!row) {
                return;
            }

            // إذا لم يكن للرهان مفتاح تاريخ،
            // نضع تاريخ اليوم.
            if (!row.date_key) {
                row.date_key = todayKey();
            }

            // إذا لم تكن تسمية التاريخ موجودة،
            // نضيف تاريخ اليوم بصيغة DD/MM/YYYY.
            if (!row.date_label) {
                row.date_label = todayLabel();
            }

            // إذا لم يكن الوقت موجوداً،
            // وكان الحقل date يحتوي وقتاً بصيغة HH:MM:SS،
            // نستخدمه كوقت للرهان.
            if (!row.time && row.date &&
                /^\d{2}:\d{2}:\d{2}$/.test(String(row.date))) {

                // نسخ الوقت إلى حقل time.
                row.time = String(row.date);
            }

            // إذا لم يكن Unix Timestamp موجوداً،
            // ننشئ Timestamp الحالي بالثواني.
            if (!row.date_ts) {
                row.date_ts = Math.floor(Date.now() / 1000);
            }

            // unshift تضيف العنصر في بداية المصفوفة.
            // أي أن الرهان الجديد يظهر قبل الرهانات القديمة.
            state.betHistory.unshift(row);

            // إذا كنا في أول صفحة عرض،
            // نحدث الواجهة مباشرة.
            if (state.historyPage === 0) {
                render();
            }
        }

// ==================================================
// 18. إرجاع واجهة التحكم في Bet History
// ==================================================

return {

    // إتاحة الوصول إلى الحالة الداخلية للنظام.
    // يمكن قراءة betHistory وloading وserverPage وغيرها.
    state: state,

    // إتاحة دالة تصفية الرهانات.
    filteredRows: filteredRows,

    // إتاحة دالة تحميل الرهانات.
    load: load,

    // إتاحة دالة تحديث واجهة المستخدم.
    render: render,

    // إتاحة الانتقال إلى الرهانات الأحدث.
    goNewer: goNewer,

    // إتاحة الانتقال إلى الرهانات الأقدم.
    goOlder: goOlder,

    // إتاحة التحقق من وجود سجلات أقدم.
    canShowOlder: canShowOlder,

    // إتاحة إضافة رهان جديد إلى بداية القائمة.
    prepend: prepend,

    // تغيير دالة عرض البيانات.
    // fn هي الدالة الجديدة التي ستُنفذ عند render().
    setRender: function (fn) {

        // تخزين دالة العرض الجديدة داخل State.
        state.onRender = fn;
    }
};

// نهاية الدالة create().
}


// ==================================================
// 19. إنشاء زر توسيع تفاصيل الرهان
// ==================================================

/**
 * Expand icon cell (not verify).
 * إنشاء خلية تحتوي على زر توسيع التفاصيل.
 */

function expandToggleHtml() {

    // إنشاء عنصر SPAN يمثل خلية التوسيع.
    return '<span class="bh_cell bh_expand_cell">' +

        // إنشاء رابط قابل للنقر.
        // javascript:void(0) يمنع الانتقال إلى صفحة أخرى.
        // bh-expand هو CSS class يستخدمه JavaScript لاحقاً.
        // aria-expanded="false" يعني أن التفاصيل مغلقة.
        '<a href="javascript:void(0);" class="bh-expand" ' +

        // النص الذي يظهر عند تمرير الماوس فوق الزر.
        'title="Show balance before / after" ' +

        // حالة التوسيع الأولية.
        'aria-expanded="false">' +

        // أيقونة Font Awesome على شكل أسهم.
        '<i class="fa fa-arrows-alt" aria-hidden="true"></i>' +

        // إغلاق الرابط.
        '</a>' +

        // إغلاق خلية التوسيع.
        '</span>';
}


// ==================================================
// 20. إنشاء خلية رصيد
// ==================================================

function balCell(label, title, value) {

    // إنشاء DIV يمثل خلية رصيد واحدة.
    return '<div class="bh-bal-cell">' +

        // عرض اختصار الرصيد مثل BB أو BA.
        // escapeHtml يمنع تفسير القيمة كـ HTML.
        '<span class="bh-balance-label">' +
        escapeHtml(label) +
        '</span>' +

        // إنشاء رابط صغير لعرض المعلومة التوضيحية.
        '<a href="javascript:void(0);" class="bh-tip" ' +

        // tabindex=0 يسمح بالوصول إلى العنصر عبر لوحة المفاتيح.
        'tabindex="0" ' +

        // aria-label يصف العنصر لقارئات الشاشة.
        'aria-label="' + escapeHtml(title) + '">' +

        // أيقونة المعلومات.
        '<i class="fa fa-info-circle" aria-hidden="true"></i>' +

        // النص التوضيحي الذي يظهر عند الضغط على الأيقونة.
        '<span class="bh-tip-bubble">' +
        escapeHtml(title) +
        '</span>' +

        // إغلاق رابط المعلومة.
        '</a>' +

        // عرض قيمة الرصيد.
        // يتم تحويل القيمة إلى نص آمن عبر escapeHtml.
        '<span class="bh-bal-value">' +
        escapeHtml(value) +
        '</span>' +

        // إغلاق خلية الرصيد.
        '</div>';
}


// ==================================================
// 21. إنشاء تفاصيل الأرصدة الأربعة
// ==================================================

/**
 * Detail row: FreeBitco-style BB / BA / BAB / BAA.
 * إنشاء أربعة أقسام متساوية للأرصدة.
 */

function expandDetailHtml(row) {

    // إذا لم يتم تمرير بيانات نستخدم كائناً فارغاً.
    row = row || {};

    // قراءة رصيد الحساب قبل الرهان.
    // إذا لم توجد القيمة نعرض شرطة طويلة.
    var before = row.balance_before_display
        ? String(row.balance_before_display)
        : '—';

    // قراءة رصيد الحساب بعد الرهان.
    // إذا لم توجد القيمة نعرض شرطة طويلة.
    var after = row.balance_after_display
        ? String(row.balance_after_display)
        : '—';

    // قراءة رصيد المكافأة قبل الرهان.
    // إذا لم توجد القيمة نعرض صفراً بثماني خانات عشرية.
    var bab = row.bonus_balance_before_display
        ? String(row.bonus_balance_before_display)
        : '0.00000000';

    // قراءة رصيد المكافأة بعد الرهان.
    // إذا لم توجد القيمة نعرض صفراً بثماني خانات عشرية.
    var baa = row.bonus_balance_after_display
        ? String(row.bonus_balance_after_display)
        : '0.00000000';

    // إنشاء DIV يحتوي على تفاصيل الأرصدة.
    // aria-hidden=true تعني أن التفاصيل مخفية مبدئياً.
    return '<div class="bh-balance-detail" aria-hidden="true">' +

        // BB: Balance Before.
        // رصيد الحساب قبل تنفيذ الرهان.
        balCell(
            'BB',
            'Account Balance Before Bet',
            before
        ) +

        // BA: Balance After.
        // رصيد الحساب بعد تنفيذ الرهان.
        balCell(
            'BA',
            'Account Balance After Bet',
            after
        ) +

        // BAB: Bonus Account Balance Before Bet.
        // رصيد المكافأة قبل تنفيذ الرهان.
        balCell(
            'BAB',
            'Bonus Account Balance Before Bet',
            bab
        ) +

        // BAA: Bonus Account Balance After Bet.
        // رصيد المكافأة بعد تنفيذ الرهان.
        balCell(
            'BAA',
            'Bonus Account Balance After Bet',
            baa
        ) +

        // إغلاق حاوية تفاصيل الأرصدة.
        '</div>';
}


// ==================================================
// 22. دمج صف الرهان مع تفاصيل الأرصدة
// ==================================================

/**
 * Wrap main row HTML + detail into one entry.
 * دمج الصف الرئيسي وتفاصيله داخل حاوية واحدة.
 */

function wrapEntryHtml(rowHtml, row) {

    // إنشاء حاوية رئيسية لكل رهان.
    return '<div class="bh-entry">' +

        // إضافة HTML الخاص بالرهان الأساسي.
        rowHtml +

        // إضافة تفاصيل الأرصدة الأربعة.
        expandDetailHtml(row) +

        // إغلاق الحاوية.
        '</div>';
}

// ==================================================
// 23. إضافة الرهانات مع تجميعها حسب التاريخ
// ==================================================

/**
 * Append page rows with DATE separators.
 * إضافة الرهانات مع فواصل تاريخ مثل:
 * DATE: 02/12/2026
 *
 * opts:
 * headHtml: HTML الخاص برأس الجدول.
 * renderRow: دالة تحول بيانات الرهان إلى HTML.
 */

function appendGroupedRows($rows, pageRows, opts) {

    // إذا لم توجد إعدادات نستخدم كائناً فارغاً.
    opts = opts || {};

    // الحصول على HTML الخاص برأس الجدول.
    // إذا لم يوجد نستخدم نصاً فارغاً.
    var headHtml = opts.headHtml || '';

    // التحقق من أن renderRow عبارة عن Function.
    // إذا لم تكن كذلك نستخدم null.
    var renderRow = typeof opts.renderRow === 'function'
        ? opts.renderRow
        : null;

    // التأكد من وجود عنصر jQuery.
    // والتأكد من وجود عناصر بداخله.
    // والتأكد من وجود دالة إنشاء الصفوف.
    if (!$rows || !$rows.length || !renderRow) {

        // إذا لم تتحقق الشروط نوقف العملية.
        return;
    }

    // إذا لم توجد بيانات للصفحة نستخدم مصفوفة فارغة.
    pageRows = pageRows || [];

    // متغير لحفظ تاريخ آخر مجموعة تم عرضها.
    // null تعني أنه لم يتم عرض أي تاريخ بعد.
    var lastKey = null;

    // المرور على جميع الرهانات في الصفحة.
    for (var i = 0; i < pageRows.length; i++) {

        // استخراج بيانات الرهان الحالي.
        var r = pageRows[i];

        // استخراج مفتاح التاريخ.
        // مثال: 2026-12-02.
        var key = rowDateKey(r);

        // إذا كان التاريخ مختلفاً عن تاريخ المجموعة السابقة.
        if (key !== lastKey) {

            // إضافة عنوان التاريخ إلى الصفحة.
            // مثال: DATE: 02/12/2026.
            $rows.append(
                '<div class="drop-bh-date">DATE: ' +
                escapeHtml(rowDateLabel(r)) +
                '</div>'
            );

            // إذا كان headHtml غير فارغ،
            // نضيف رأس الجدول أسفل التاريخ.
            if (headHtml) {
                $rows.append(headHtml);
            }

            // تحديث آخر تاريخ تمت معالجته.
            lastKey = key;
        }

        // إنشاء HTML للرهان الحالي.
        // ثم دمج الصف الرئيسي مع تفاصيل الأرصدة.
        // ثم إضافته إلى عنصر العرض.
        $rows.append(
            wrapEntryHtml(renderRow(r), r)
        );
    }
}


// ==================================================
// 24. حساب عدد الأيام المختلفة في سجل الرهانات
// ==================================================

/**
 * Count unique DATE keys in rows.
 * حساب عدد التواريخ المختلفة.
 */

function countDateKeys(rows) {

    // إذا لم توجد بيانات نستخدم مصفوفة فارغة.
    rows = rows || [];

    // كائن لتسجيل التواريخ التي تمت زيارتها.
    var seen = {};

    // عداد عدد الأيام المختلفة.
    var n = 0;

    // المرور على جميع السجلات.
    for (var i = 0; i < rows.length; i++) {

        // استخراج تاريخ الرهان.
        var k = rowDateKey(rows[i]);

        // إذا لم يتم تسجيل هذا التاريخ سابقاً.
        if (!seen[k]) {

            // تسجيل التاريخ حتى لا نحسبه مرة أخرى.
            seen[k] = 1;

            // زيادة عداد الأيام.
            n++;
        }
    }

    // إرجاع عدد الأيام المختلفة.
    return n;
}


// ==================================================
// 25. إظهار أو إخفاء زر HIDE / SHOW
// ==================================================

/**
 * Show HIDE/SHOW link when history spans 2+ days.
 * إظهار رابط إخفاء/إظهار السجل عندما يحتوي على يومين أو أكثر.
 *
 * opts:
 * $toggleWrap: حاوية زر HIDE/SHOW.
 * $target: العنصر الذي سيتم إخفاؤه أو إظهاره.
 * rows: بيانات الرهانات.
 * minDays: الحد الأدنى لعدد الأيام.
 */

function syncHideShowToggle(opts) {

    // إذا لم توجد إعدادات نستخدم كائناً فارغاً.
    opts = opts || {};

    // الحصول على عنصر jQuery الخاص بحاوية الزر.
    var $wrap = opts.$toggleWrap;

    // الحصول على عنصر jQuery الخاص بالسجل.
    var $target = opts.$target;

    // التأكد من وجود الحاويتين.
    // والتأكد أن كل حاوية تحتوي على عنصر واحد على الأقل.
    if (!$wrap || !$wrap.length || !$target || !$target.length) {

        // إيقاف التنفيذ إذا كانت العناصر غير موجودة.
        return;
    }

    // تحديد أقل عدد من الأيام لإظهار زر HIDE/SHOW.
    // القيمة الافتراضية هي يومان.
    var minDays = opts.minDays != null
        ? opts.minDays
        : 2;

    // حساب عدد الأيام المختلفة داخل السجلات.
    var days = countDateKeys(opts.rows || []);

    // إذا وصل عدد الأيام إلى الحد المطلوب.
    if (days >= minDays) {

        // إظهار حاوية الزر.
        $wrap.show();

    } else {

        // إذا كان عدد الأيام أقل من الحد،
        // نخفي حاوية الزر.
        $wrap.hide();

        // ونضمن أن جدول الرهانات ظاهر.
        $target.show();
    }
}


// ==================================================
// 26. ربط زر HIDE / SHOW بالنقر
// ==================================================

/**
 * Bind click once.
 * ربط حدث النقر مرة واحدة فقط.
 */

function bindHideShowToggle($link, $target) {

    // التأكد من وجود الرابط والهدف.
    if (!$link || !$link.length || !$target || !$target.length) {

        // إيقاف التنفيذ إذا لم توجد العناصر.
        return;
    }

    // الحصول على عنصر DOM الأصلي من jQuery.
    var el = $link.get(0);

    // التحقق هل تم ربط الحدث سابقاً.
    if (el._dropBhHideBound) {

        // إذا تم ربطه سابقاً لا نكرر الربط.
        return;
    }

    // تسجيل أن الحدث تم ربطه.
    el._dropBhHideBound = true;

    // ربط حدث click بالرابط.
    $link.on('click', function (e) {

        // منع السلوك الافتراضي للرابط.
        e.preventDefault();

        // إظهار أو إخفاء عنصر سجل الرهانات.
        $target.toggle();
    });
}


// ==================================================
// 27. ربط أزرار توسيع تفاصيل الرهانات
// ==================================================

/**
 * Delegated expand toggle.
 * ربط حدث التوسيع باستخدام Event Delegation.
 *
 * يمكن استدعاء هذه الدالة أكثر من مرة
 * دون تكرار ربط الحدث على نفس العنصر.
 */

function bindExpand($root) {

    // التأكد من وجود عنصر الحاوية.
    if (!$root || !$root.length) {
        return;
    }

    // الحصول على عنصر DOM الأصلي.
    var el = $root.get(0);

    // إذا كان الحدث مربوطاً سابقاً لا نعيد ربطه.
    if (el._dropBhExpandBound) {
        return;
    }

    // تسجيل أن الحدث تم ربطه.
    el._dropBhExpandBound = true;


    // --------------------------------------------------
    // 27.1 حدث الضغط على زر التوسيع
    // --------------------------------------------------

    // Delegated Event:
    // نستمع للنقر على العناصر التي تحمل bh-expand
    // حتى لو أُنشئت هذه العناصر لاحقاً بواسطة AJAX.
    $root.on('click', '.bh-expand', function (e) {

        // منع الانتقال الافتراضي للرابط.
        e.preventDefault();

        // منع وصول الحدث إلى العناصر الأب.
        e.stopPropagation();

        // الحصول على أقرب حاوية للرهان الحالي.
        var $entry = $(this).closest('.bh-entry');

        // إذا لم نجد حاوية الرهان نوقف العملية.
        if (!$entry.length) {
            return;
        }

        // الحصول على عنصر تفاصيل الأرصدة داخل الرهان.
        var $detail = $entry.children('.bh-balance-detail');

        // الحصول على الأيقونة الموجودة داخل الزر.
        var $icon = $(this).find('i');

        // تحديد الحالة الجديدة:
        // إذا كانت التفاصيل مغلقة تصبح مفتوحة.
        // وإذا كانت مفتوحة تصبح مغلقة.
        var open = !$detail.hasClass('is-open');

        // إضافة أو إزالة CSS class حسب الحالة.
        $detail.toggleClass('is-open', open)

            // تحديث aria-hidden:
            // false تعني التفاصيل ظاهرة.
            // true تعني التفاصيل مخفية.
            .attr('aria-hidden', open ? 'false' : 'true');

        // إذا كانت التفاصيل ستفتح.
        if (open) {

            // عرض التفاصيل باستخدام CSS Grid.
            $detail.css('display', 'grid');

        } else {

            // إخفاء التفاصيل.
            $detail.css('display', 'none');

            // إغلاق أي Tooltips مفتوحة داخل تفاصيل الرهان.
            $detail.find('.bh-tip.is-open')
                .removeClass('is-open');
        }

        // تحديث حالة زر التوسيع.
        $(this).attr(
            'aria-expanded',
            open ? 'true' : 'false'
        );

        // تغيير الأيقونة حسب حالة التفاصيل.
        // مغلق: fa-arrows-alt.
        // مفتوح: fa-arrow-up.
        $icon.toggleClass('fa-arrows-alt', !open)
            .toggleClass('fa-arrow-up', open);
    });


    // --------------------------------------------------
    // 27.2 حدث الضغط على أيقونة المعلومات
    // --------------------------------------------------

    // Yellow tip:
    // إظهار المعلومة التوضيحية عند الضغط على الأيقونة.
    $root.on('click', '.bh-tip', function (e) {

        // منع السلوك الافتراضي للرابط.
        e.preventDefault();

        // منع انتشار الحدث.
        e.stopPropagation();

        // الحصول على Tooltip الحالي.
        var $tip = $(this);

        // البحث عن أقرب حاوية تمرير للسجل.
        var $scroll = $root.closest('.drop-bh-scroll');

        // التحقق هل Tooltip الحالي مفتوح.
        var wasOpen = $tip.hasClass('is-open');

        // إغلاق جميع Tooltips المفتوحة داخل الحاوية.
        $root.find('.bh-tip.is-open')
            .removeClass('is-open');

        // إذا كانت حاوية التمرير موجودة.
        if ($scroll.length) {

            // حفظ قيمة overflow الأصلية.
            // حتى نتمكن من إعادتها لاحقاً.
            $scroll.data(
                'dropBhOverflow',
                $scroll.css('overflow')
            );
        }

        // إذا لم يكن Tooltip مفتوحاً قبل الضغط.
        if (!wasOpen) {

            // فتح Tooltip الحالي.
            $tip.addClass('is-open');

            // السماح للمحتوى بالخروج من حدود الحاوية.
            // حتى لا يتم قص Tooltip.
            if ($scroll.length) {
                $scroll.css('overflow', 'visible');
            }

        } else if ($scroll.length) {

            // إذا كان مفتوحاً سابقاً وتم الضغط عليه،
            // نعيد قيمة overflow الأصلية.
            $scroll.css(
                'overflow',
                $scroll.data('dropBhOverflow') || ''
            );
        }
    });


    // --------------------------------------------------
    // 27.3 إغلاق Tooltip عند الضغط خارج السجل
    // --------------------------------------------------

    // إزالة الحدث السابق الذي يحمل الاسم dropBhTip.
    // ثم ربط حدث جديد على document.
    $(document)
        .off('click.dropBhTip')
        .on('click.dropBhTip', function () {

            // البحث عن جميع Tooltips المفتوحة
            // داخل عناصر drop-bh-rows.
            var $open = $('.drop-bh-rows .bh-tip.is-open');

            // إذا لم توجد Tooltips مفتوحة لا نفعل شيئاً.
            if (!$open.length) {
                return;
            }

            // إغلاق جميع Tooltips المفتوحة.
            $open.removeClass('is-open');

            // المرور على جميع حاويات التمرير.
            $('.drop-bh-scroll').each(function () {

                // تحويل العنصر الحالي إلى jQuery.
                var $s = $(this);

                // قراءة قيمة overflow التي حفظناها سابقاً.
                var prev = $s.data('dropBhOverflow');

                // إذا كانت القيمة الأصلية محفوظة.
                if (prev != null) {

                    // إعادة قيمة overflow الأصلية.
                    $s.css('overflow', prev);
                }
            });
        });
}


// ==================================================
// 28. نشر DropBetHistory على window
// ==================================================

// إنشاء كائن عام يمكن الوصول إليه من ملفات JavaScript الأخرى.
window.DropBetHistory = {

    // إنشاء نظام سجل رهانات جديد.
    create: create,

    // تجهيز بيانات الطلب وإضافة CSRF Token.
    csrfPayload: csrfPayload,

    // تحويل النصوص إلى HTML آمن.
    escapeHtml: escapeHtml,

    // الحصول على تاريخ اليوم بصيغة YYYY-MM-DD.
    todayKey: todayKey,

    // الحصول على تاريخ اليوم بصيغة DD/MM/YYYY.
    todayLabel: todayLabel,

    // استخراج مفتاح التاريخ من بيانات الرهان.
    rowDateKey: rowDateKey,

    // استخراج تسمية التاريخ.
    rowDateLabel: rowDateLabel,

    // استخراج وقت الرهان.
    rowTimeDisplay: rowTimeDisplay,

    // حساب عدد الأيام المختلفة.
    countDateKeys: countDateKeys,

    // إظهار أو إخفاء زر HIDE/SHOW.
    syncHideShowToggle: syncHideShowToggle,

    // ربط زر HIDE/SHOW بحدث النقر.
    bindHideShowToggle: bindHideShowToggle,

    // إنشاء HTML الخاص بزر التوسيع.
    expandToggleHtml: expandToggleHtml,

    // إنشاء HTML الخاص بتفاصيل الأرصدة.
    expandDetailHtml: expandDetailHtml,

    // دمج الصف الرئيسي مع تفاصيل الأرصدة.
    wrapEntryHtml: wrapEntryHtml,

    // إضافة الرهانات وتجميعها حسب التاريخ.
    appendGroupedRows: appendGroupedRows,

    // ربط أحداث توسيع الرهانات وTooltips.
    bindExpand: bindExpand
};


// ==================================================
// 29. نهاية الملف
// ==================================================

// إغلاق Immediately Invoked Function Expression.
// window: كائن نافذة المتصفح.
// jQuery: مكتبة jQuery المستخدمة في الملف.
})(window, jQuery);
