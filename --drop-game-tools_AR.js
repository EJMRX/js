/* Game presentation. Settlement notifications arrive after each game's reveal. */
// تعليق يوضح أن هذا الملف مسؤول عن عرض نتائج اللعبة.
// Settlement notifications هي إشعارات تصل بعد كشف نتيجة الجولة.

/*
  يبدأ تنفيذ الكود داخل دالة مستقلة.
  هذا يمنع إنشاء متغيرات ودوال عامة غير ضرورية.
*/
(function () {

    // تفعيل Strict Mode.
    // يجعل JavaScript أكثر صرامة في التعامل مع المتغيرات والأخطاء.
    'use strict';

    // إنشاء WeakMap لتخزين جلسات كل لوحة ألعاب.
    // WeakMap تربط كائناً (board) ببيانات الجلسة الخاصة به.
    // لا تمنع جمع الكائن من الذاكرة عندما يصبح غير مستخدم.
    const sessions = new WeakMap();

    // اكتشاف ما إذا كان عرض الشاشة صغيراً (هاتف).
    // إذا كان عرض الشاشة 768px أو أقل، تكون phone.matches = true.
    const phone = window.matchMedia('(max-width: 768px)');

    // دالة الحصول على جلسة لوحة ألعاب معينة.
    function session(board) {

        // التحقق هل توجد جلسة محفوظة لهذه اللوحة.
        if (!sessions.has(board)) {

            // إذا لم توجد جلسة، ننشئ واحدة ونحفظها.
            sessions.set(board, {

                // صافي الربح أو الخسارة.
                net: 0,

                // إجمالي المبالغ التي تم الرهان بها.
                wager: 0,

                // عدد الجولات الرابحة.
                wins: 0,

                // عدد الجولات الخاسرة.
                losses: 0,

                // عدد الجولات المتعادلة.
                pushes: 0,

                // إجمالي عدد الجولات.
                rounds: 0,

                // نقاط الرسم البياني.
                // تبدأ من صفر قبل أول جولة.
                points: [0],

                // رقم آخر جولة تمت معالجتها.
                // يستخدم لتجنب معالجة الجولة مرتين.
                lastId: 0
            });
        }

        // إرجاع بيانات الجلسة المرتبطة بهذه اللوحة.
        return sessions.get(board);
    }

// ==================================================
// الجزء 2: رسم الإحصائيات والمخطط البياني
// ==================================================

function drawStats(tools, state) {

    // قراءة عدد الأرقام العشرية للعملة.
    // مثال: إذا كانت decimals = 8 فهذا يعني 8 أرقام بعد الفاصلة.
    const decimals = Number(tools.dataset.decimals);

    // حساب معامل التحويل.
    // مثال: 10 ** 8 = 100000000.
    // نستخدمه لتحويل الوحدات الصحيحة إلى قيمة العملة.
    const factor = 10 ** decimals;

    // البحث عن جميع العناصر التي تحتوي على data-stat.
    // هذه العناصر مخصصة لعرض الإحصائيات.
    for (const field of tools.querySelectorAll('[data-stat]')) {

        // قراءة اسم الإحصائية من خاصية data-stat.
        // مثال: net أو wager أو wins.
        const key = field.dataset.stat;

        // الحصول على قيمة الإحصائية من state.
        // مثال: state.net أو state.wins.
        const value = state[key];

        // إذا كانت الإحصائية هي صافي الربح والخسارة.
        if (key === 'net') {

            // تحديد حالة الربح أو الخسارة أو التعادل.
            // gain = ربح.
            // loss = خسارة.
            // even = لا ربح ولا خسارة.
            field.dataset.sign =
                value > 0 ? 'gain' :
                value < 0 ? 'loss' : 'even';
        }

        // تحديث النص الظاهر للمستخدم.
        field.textContent =

            // إذا كانت القيمة تمثل مبلغ الرهان أو صافي الربح،
            // نقسمها على factor ونحدد عدد الخانات العشرية.
            key === 'wager' || key === 'net'
                ? (value / factor).toFixed(decimals)

                // أما عدد الانتصارات والخسائر والجولات،
                // فنعرضه كنص عادي.
                : String(value);
    }

    // تحديث تسمية عدد الجولات.
    // إذا كانت جولة واحدة نكتب round.
    // إذا كانت أكثر من جولة نكتب rounds.
    tools.querySelector('[data-round-label]').textContent =
        state.rounds === 1 ? 'round' : 'rounds';

    // إخفاء رسالة عدم وجود إحصائيات
    // عندما يبدأ عدد الجولات بالزيادة.
    tools.querySelector('.drop-stats-empty').hidden =
        state.rounds > 0;

    // إظهار مخطط الأرباح عند وجود جولة واحدة على الأقل.
    tools.querySelector('.drop-stat-trend').hidden =
        !state.rounds;

    // الحصول على عنصر SVG الخاص برسم الأرباح.
    const chart = tools.querySelector('.drop-profit-chart');

    // تحديد إشارة صافي الربح:
    // 1 = ربح.
    // -1 = خسارة.
    // 0 = تعادل.
    chart.dataset.sign = Math.sign(state.net);

    // إذا لم يتم لعب أي جولة، نوقف رسم المخطط.
    if (!state.rounds) return;

    // إيجاد أقل قيمة في نقاط الرسم مع الصفر.
    // Math.min يقارن جميع القيم.
    const lo = Math.min(0, ...state.points);

    // إيجاد أعلى قيمة في نقاط الرسم مع الصفر.
    const hi = Math.max(0, ...state.points);

    // دالة تحويل قيمة الربح إلى إحداثي رأسي Y.
    const y = value =>

        // إذا كانت جميع القيم متساوية،
        // نضع الخط في منتصف المخطط عند 30.
        hi === lo ? 30 :

        // وإلا نحول قيمة الربح إلى موقع داخل المخطط.
        55 - 50 * (value - lo) / (hi - lo);

    // الحصول على الخط الأفقي الذي يمثل الصفر.
    const baseline = chart.querySelector('line');

    // تحديث نقطة بداية الخط الأفقي.
    baseline.setAttribute('y1', y(0));

    // تحديث نقطة نهاية الخط الأفقي.
    // بذلك يصبح الخط عند مستوى الصفر الصحيح.
    baseline.setAttribute('y2', y(0));

    // الحصول على عنصر polyline داخل SVG.
    // هذا العنصر يرسم خطاً يربط نقاط الأرباح.
    chart.querySelector('polyline').setAttribute(

        // الخاصية points تحتوي إحداثيات نقاط الرسم.
        'points',

        // المرور على جميع نقاط الأرباح.
        state.points.map((v, i) =>

            // حساب الموقع الأفقي X لكل نقطة.
            // المجال الأفقي المستخدم من 2 إلى 298 تقريباً.
            (2 + 296 * i / (state.points.length - 1)) +

            // إضافة الفاصلة بين X وY.
            ',' +

            // حساب الموقع الرأسي اعتماداً على قيمة الربح.
            y(v)

        // تحويل قائمة النقاط إلى نص يفصل بينها فراغ.
        ).join(' ')
    );
}

// ==================================================
// الجزء 3: عرض نتيجة الجولة
// ==================================================

function displayResult(board, outcome, multiple, amount) {

    // البحث عن منطقة عرض لوحة اللعبة.
    const stage = board.querySelector('.drop-board-surface');

    // البحث عن بطاقة نتيجة سابقة.
    const previous = stage.querySelector('.drop-round-result');

    // إذا كانت هناك بطاقة قديمة، نحذفها.
    // حتى لا تتراكم البطاقات فوق بعضها.
    if (previous) previous.remove();

    // إنشاء عنصر DIV جديد.
    const card = document.createElement('div');

    // تحديد دور العنصر لقارئات الشاشة.
    // status يعني أن محتواه يمثل حالة أو تحديثاً.
    card.setAttribute('role', 'status');

    // إضافة CSS class لتنسيق بطاقة النتيجة.
    card.className = 'drop-round-result';

    // تخزين نوع النتيجة داخل data-outcome.
    // مثال: Win أو Loss أو Push.
    card.dataset.outcome = outcome;

    // إنشاء ثلاثة عناصر لعرض معلومات النتيجة.
    // small = نوع النتيجة.
    // strong = معامل الربح.
    // span = قيمة الربح أو الخسارة.
    for (const [tag, text] of [
        ['small', outcome],
        ['strong', multiple.toFixed(2) + '×'],
        ['span', amount]
    ]) {

        // إنشاء العنصر حسب نوع الوسم.
        const item = document.createElement(tag);

        // وضع النص داخل العنصر.
        // textContent لا يفسر النص على أنه HTML.
        item.textContent = text;

        // إضافة العنصر إلى بطاقة النتيجة.
        card.append(item);
    }

    // إضافة بطاقة النتيجة إلى لوحة اللعبة.
    stage.append(card);

    // حذف البطاقة تلقائياً بعد 1800 مللي ثانية.
    // 1800ms = 1.8 ثانية.
    window.setTimeout(() => card.remove(), 1800);
}

// ==================================================
// الجزء 4: تحويل قيمة العملة إلى وحدات صحيحة
// ==================================================

function coinUnits(text, factor) {

    // تحويل القيمة إلى نص.
    // إذا كانت null أو undefined تصبح سلسلة فارغة.
    const plain = String(text ?? '')

        // حذف أي وسوم HTML موجودة داخل النص.
        // مثال: <span>0.001</span> تصبح 0.001.
        .replace(/<[^>]*>/g, '')

        // حذف الفواصل المستخدمة لتنسيق الأرقام.
        // مثال: 1,000.50 تصبح 1000.50.
        .replace(/,/g, '')

        // حذف الفراغات من بداية النص ونهايته.
        .trim();

    // التحقق هل النص يمثل رقماً صالحاً.
    // يقبل:
    // 100
    // 100.50
    // .50
    // -10
    // +10
    return /^[+-]?(?:\d+\.?\d*|\.\d+)$/.test(plain)

        // إذا كان رقماً:
        // نحوله إلى Number ثم نضربه في factor.
        // Math.round تقرب الناتج إلى أقرب عدد صحيح.
        ? Math.round(Number(plain) * factor)

        // إذا لم يكن رقماً صالحاً نعيد NaN.
        : NaN;
}

// ==================================================
// الجزء 5: شريط النتائج الأخيرة
// ==================================================

// ملاحظة من المطور:
// الشريط يعرض العائد الأساسي للعبة.
// أرباح Jackpot تبقى في بطاقة التسوية والإحصائيات.

// الحد الأقصى لعدد النتائج في الشريط هو 12.
const railLimit = 12;


// ==================================================
// 5.1 إنشاء شريط النتائج أو الحصول عليه
// ==================================================

function resultRail(board) {

    // الحصول على منطقة عرض لوحة اللعبة.
    const stage = board.querySelector('.drop-board-surface');

    // البحث عن شريط النتائج الموجود مسبقاً.
    let rail = stage.querySelector('.drop-recent-rounds');

    // إذا لم يكن الشريط موجوداً، ننشئه.
    if (!rail) {

        // إنشاء عنصر DIV جديد.
        rail = document.createElement('div');

        // إعطاؤه CSS class لتنسيقه.
        rail.className = 'drop-recent-rounds';

        // تحديد دوره كمجموعة عناصر.
        rail.setAttribute('role', 'group');

        // وصف الشريط لقارئات الشاشة.
        // النتائج الأحدث تظهر في الجهة اليمنى.
        rail.setAttribute(
            'aria-label',
            'Recent returns, latest on the right'
        );

        // إنشاء حاوية داخلية لحركة النتائج.
        const track = document.createElement('div');

        // CSS class للحاوية الداخلية.
        track.className = 'drop-recent-track';

        // إضافة الحاوية الداخلية إلى الشريط.
        rail.append(track);

        // وضع الشريط في بداية منطقة اللعبة.
        stage.prepend(rail);
    }

    // إرجاع الحاوية الداخلية التي تحمل النتائج.
    return rail.firstElementChild;
}


// ==================================================
// 5.2 إنشاء بطاقة نتيجة واحدة
// ==================================================

function resultChip(row) {

    // تحويل مبلغ الرهان إلى وحدات صحيحة.
    // 100000000 هو معامل التحويل المستخدم هنا.
    const stake = coinUnits(row.bet_amount, 100000000),

        // تحويل الربح أو الخسارة إلى وحدات صحيحة.
        profit = coinUnits(row.profit, 100000000);

    // التحقق من صحة الأرقام.
    // Number.isSafeInteger يتأكد أن العدد صحيح وآمن.
    // stake <= 0 يمنع الرهان الصفري أو السالب.
    if (
        !Number.isSafeInteger(stake) ||
        !Number.isSafeInteger(profit) ||
        stake <= 0
    ) {

        // إذا كانت البيانات غير صالحة لا ننشئ بطاقة.
        return null;
    }

    // إنشاء عنصر SPAN لتمثيل نتيجة الجولة.
    const chip = document.createElement('span');

    // تحديد نوع النتيجة حسب قيمة الربح.
    // موجب = Win.
    // سالب = Loss.
    // صفر = Push.
    const result =
        profit > 0 ? 'Win' :
        profit < 0 ? 'Loss' :
        'Push';

    // تخزين نوع النتيجة داخل data-outcome.
    chip.dataset.outcome = result;

    // تخزين رقم الجولة داخل data-round.
    chip.dataset.round = String(row.game_id);

    // حساب معامل العائد وعرضه برقمين عشريين.
    // 1 + profit / stake يمثل العائد بالنسبة للرهان.
    // Math.max يمنع ظهور قيمة سالبة.
    chip.textContent = Math.max(
        0,
        1 + profit / stake
    ).toFixed(2) + '×';

    // إنشاء عنوان يظهر عند تمرير الماوس.
    // مثال: Win · 2.50×.
    chip.title = result + ' · ' + chip.textContent;

    // إضافة وصف لقارئات الشاشة.
    chip.setAttribute('aria-label', chip.title);

    // إرجاع بطاقة النتيجة.
    return chip;
}


// ==================================================
// 5.3 تعبئة شريط النتائج من سجل سابق
// ==================================================

function seedResults(board, rows) {

    // إذا لم توجد لوحة أو كانت القائمة فارغة،
    // نوقف العملية.
    if (!board || !rows.length) return;

    // الحصول على حاوية النتائج.
    const track = resultRail(board);

    // إنشاء Set يحتوي على أرقام الجولات الموجودة مسبقاً.
    // Set يمنع تكرار القيم.
    const existing = new Set(
        Array.from(
            track.children,
            chip => Number(chip.dataset.round)
        )
    );

    // المرور على أول 12 نتيجة من البيانات.
    for (const row of rows.slice(0, railLimit)) {

        // استخراج رقم الجولة وتحويله إلى Number.
        const id = Number(row.game_id);

        // التأكد من أن رقم الجولة عدد صحيح وآمن وموجب.
        // وإذا كان موجوداً مسبقاً نتجاهله.
        if (
            !Number.isSafeInteger(id) ||
            id <= 0 ||
            existing.has(id)
        ) {
            continue;
        }

        // إنشاء بطاقة النتيجة.
        const chip = resultChip(row);

        // إذا فشل إنشاء البطاقة نتجاوز السجل.
        if (!chip) continue;

        // البحث عن أول نتيجة موجودة رقم جولتها أكبر من id.
        // الهدف وضع البطاقة في ترتيب أرقام الجولات.
        const next = Array.from(track.children).find(
            item => Number(item.dataset.round) > id
        );

        // إدراج البطاقة قبل العنصر التالي.
        // إذا لم يوجد عنصر تالٍ، تتم إضافتها في نهاية الشريط.
        track.insertBefore(chip, next || null);

        // تسجيل رقم الجولة حتى لا تتم إضافتها مرة أخرى.
        existing.add(id);
    }

    // التأكد أن عدد النتائج لا يتجاوز 12.
    while (track.children.length > railLimit) {

        // حذف أول عنصر في الشريط.
        track.firstElementChild.remove();
    }
}


// ==================================================
// 5.4 إتاحة تعبئة النتائج للملفات الأخرى
// ==================================================

// إنشاء كائن عام باسم DropGameTools.
// يمكن لملفات JavaScript الأخرى استعمال seedResults.
window.DropGameTools = {
    seedResults
};

// ==================================================
// الجزء 6: إضافة نتيجة جديدة
// ==================================================

function appendResult(board, row) {

    // الحصول على حاوية النتائج الأخيرة.
    const track = resultRail(board);

    // إنشاء بطاقة النتيجة من بيانات الرهان.
    const chip = resultChip(row);

    // إذا لم تكن البطاقة صالحة نوقف التنفيذ.
    // أو إذا كان رقم الجولة موجوداً بالفعل،
    // لا نضيف نفس النتيجة مرة ثانية.
    if (
        !chip ||
        Array.from(track.children).some(
            item => item.dataset.round === chip.dataset.round
        )
    ) {
        return;
    }

    // إضافة النتيجة الجديدة في نهاية الشريط.
    track.append(chip);

    // إذا أصبح عدد النتائج أكثر من 12،
    // نحذف أقدم عنصر من البداية.
    if (track.children.length > railLimit) {
        track.firstElementChild.remove();
    }

    // التحقق هل المتصفح يدعم Web Animations API.
    // والتحقق أيضاً أن المستخدم لم يطلب تقليل الحركة.
    if (
        track.animate &&
        !window.matchMedia('(prefers-reduced-motion: reduce)').matches
    ) {

        // الحصول على جميع الحركات الحالية للشريط.
        // ثم إيقافها حتى لا تتداخل الحركات.
        for (const running of track.getAnimations()) {
            running.cancel();
        }

        // حساب المسافة الأفقية التي ستتحرك بها النتيجة.
        // offsetWidth = عرض البطاقة.
        // columnGap = المسافة بين العناصر.
        const shift =
            chip.offsetWidth +
            parseFloat(getComputedStyle(track).columnGap);

        // تنفيذ حركة انتقال للشريط.
        track.animate(

            // الإطار الأول: إزاحة أفقية.
            // الإطار الثاني: العودة إلى الموقع الطبيعي.
            [
                {
                    transform: 'translateX(' + shift + 'px)'
                },
                {
                    transform: 'translateX(0)'
                }
            ],

            // إعدادات الحركة.
            {
                // مدة الحركة 240 مللي ثانية.
                duration: 240,

                // تبدأ الحركة بسرعة ثم تتباطأ.
                easing: 'ease-out'
            }
        );
    }
}

// ==================================================
// الجزء 7: استقبال حدث انتهاء الجولة
// ==================================================

// الاستماع إلى حدث مخصص اسمه drop:round-settled.
// هذا الحدث يتم إطلاقه من جزء آخر في نظام اللعبة.
document.addEventListener('drop:round-settled', event => {

    // البحث عن أقرب لوحة ألعاب من العنصر الذي أطلق الحدث.
    const board = event.target.closest('.drop-settings-layout');

    // البحث عن أدوات اللعبة داخل اللوحة.
    // إذا لم يتم العثور على board ستكون tools = null.
    const tools = board && board.querySelector('.drop-game-tools');

    // الحصول على بيانات الرهان من تفاصيل الحدث.
    const row = event.detail.bet_data;

    // إذا لم نجد أدوات اللعبة أو بيانات الرهان،
    // نوقف المعالجة.
    if (!tools || !row) return;


    // ----------------------------------------------
    // 7.1 تحديث تقدم الرهان
    // ----------------------------------------------

    // إذا كانت بيانات تقدم الرهان موجودة
    // وكانت دالة تحديث التقدم متاحة.
    if (row.wager_progress && window.DropUpdateWagerProgress) {

        // إرسال بيانات التقدم إلى الدالة الخارجية.
        window.DropUpdateWagerProgress(row.wager_progress);
    }


    // ----------------------------------------------
    // 7.2 تحديث إحصائيات WP Faucet
    // ----------------------------------------------

    // إذا كانت بيانات wp_faucet موجودة
    // وكانت دالة تحديث الإحصائيات متاحة.
    if (row.wp_faucet && window.DropUpdateStatsWp) {

        // تمرير بيانات Faucet إلى الدالة.
        window.DropUpdateStatsWp(row.wp_faucet);
    }


    // ----------------------------------------------
    // 7.3 إعداد معامل العملة
    // ----------------------------------------------

    // قراءة عدد الخانات العشرية من HTML Dataset.
    const decimals = Number(tools.dataset.decimals);

    // إنشاء معامل التحويل.
    // مثال: decimals = 8 ينتج factor = 100000000.
    const factor = 10 ** decimals;


    // ----------------------------------------------
    // 7.4 حساب قيمة الرهان الإجمالية
    // ----------------------------------------------

    // تحويل مبلغ الرهان إلى وحدات صحيحة.
    // ثم إضافة تكلفة Jackpot إن وجدت.
    // إذا لم توجد jackpot_cost نستخدم صفر.
    const wager =
        coinUnits(row.bet_amount, factor) +
        Number(event.detail.jackpot_cost || 0);


    // ----------------------------------------------
    // 7.5 حساب صافي نتيجة الجولة
    // ----------------------------------------------

    // إذا لم يرسل الحدث win_amount،
    // نستخدم row.profit ونحوله إلى وحدات العملة.
    //
    // إذا كان win_amount موجوداً،
    // نستخدمه مباشرة بعد تحويله إلى Number.
    const net =
        event.detail.win_amount == null
            ? coinUnits(row.profit, factor)
            : Number(event.detail.win_amount);


    // ----------------------------------------------
    // 7.6 التحقق من صحة المبالغ
    // ----------------------------------------------

    // يجب أن يكون wager عدداً صحيحاً وآمناً وموجباً.
    // ويجب أن يكون net عدداً صحيحاً وآمناً.
    if (
        !Number.isSafeInteger(wager) ||
        wager <= 0 ||
        !Number.isSafeInteger(net)
    ) {

        // إذا كانت البيانات غير صالحة لا نحدّث الإحصائيات.
        return;
    }


    // ----------------------------------------------
    // 7.7 الحصول على جلسة اللوحة ورقم الجولة
    // ----------------------------------------------

    // الحصول على إحصائيات هذه اللوحة.
    const state = session(board);

    // استخراج رقم الجولة من بيانات الرهان.
    const id = Number(row.game_id);


    // ----------------------------------------------
    // 7.8 منع معالجة الجولة نفسها مرتين
    // ----------------------------------------------

    // إذا كان رقم الجولة موجوداً
    // ويساوي رقم آخر جولة تمت معالجتها،
    // نتجاهل الحدث.
    if (id && state.lastId === id) return;


    // ----------------------------------------------
    // 7.9 تحديث إحصائيات Faucet البديلة
    // ----------------------------------------------

    // إذا لم توجد بيانات wp_faucet،
    // وكانت دالة DropBumpStatsWp متاحة،
    // وكان مبلغ الرهان صحيحاً وموجباً،
    // نحدث الإحصائيات بطريقة بديلة.
    if (
        !row.wp_faucet &&
        window.DropBumpStatsWp &&
        Number.isSafeInteger(wager) &&
        wager > 0
    ) {

        // تمرير مبلغ الرهان إلى دالة التحديث.
        window.DropBumpStatsWp(wager);
    }


    // ----------------------------------------------
    // 7.10 تحديد نوع النتيجة
    // ----------------------------------------------

    // net موجب = Win.
    // net سالب = Loss.
    // net صفر = Push.
    const outcome =
        net > 0 ? 'Win' :
        net < 0 ? 'Loss' :
        'Push';


    // حفظ رقم الجولة الحالية.
    state.lastId = id;


    // ----------------------------------------------
    // 7.11 زيادة عداد النتائج
    // ----------------------------------------------

    // تحديد اسم العداد الذي سنزيده.
    // Win يرفع wins.
    // Loss يرفع losses.
    // Push يرفع pushes.
    state[
        outcome === 'Win' ? 'wins' :
        outcome === 'Loss' ? 'losses' :
        'pushes'
    ]++;


    // ----------------------------------------------
    // 7.12 زيادة عدد الجولات
    // ----------------------------------------------

    state.rounds++;


    // ----------------------------------------------
    // 7.13 تحديث صافي الأرباح والخسائر
    // ----------------------------------------------

    // إضافة نتيجة الجولة الحالية إلى صافي النتائج.
    state.net += net;


    // ----------------------------------------------
    // 7.14 تحديث إجمالي الرهانات
    // ----------------------------------------------

    // إضافة قيمة الرهان الحالي إلى إجمالي الرهانات.
    state.wager += wager;


    // ----------------------------------------------
    // 7.15 إضافة نقطة جديدة للرسم البياني
    // ----------------------------------------------

    // حفظ قيمة صافي الأرباح بعد الجولة الحالية.
    state.points.push(state.net);

    // الاحتفاظ بآخر 60 نقطة فقط.
    // إذا زاد العدد نحذف أقدم نقطة.
    if (state.points.length > 60) {
        state.points.shift();
    }


    // ----------------------------------------------
    // 7.16 تحديث واجهة الإحصائيات
    // ----------------------------------------------

    // التحقق هل نافذة الإحصائيات ظاهرة حالياً.
    if (!tools.querySelector('[data-pane=stats]').hidden) {

        // تحديث الإحصائيات والرسم البياني.
        drawStats(tools, state);
    }


    // ----------------------------------------------
    // 7.17 تحديث رابط التحقق من آخر جولة
    // ----------------------------------------------

    // التأكد أن رقم الجولة عدد صحيح موجب.
    if (Number.isSafeInteger(id) && id > 0) {

        // البحث عن رابط التحقق من آخر جولة.
        const link = tools.querySelector('.drop-last-verify');

        // قراءة الرابط الأساسي من العنصر.
        // new URL يحوله إلى كائن URL قابل للتعديل.
        const url = new URL(
            tools.querySelector('.drop-verify-link').href
        );

        // إضافة أو تحديث معامل game_id في الرابط.
        url.searchParams.set('game_id', id);

        // وضع الرابط الجديد داخل عنصر التحقق.
        link.href = url.href;

        // إظهار رابط التحقق.
        link.hidden = false;
    }


    // ----------------------------------------------
    // 7.18 إضافة النتيجة إلى شريط النتائج
    // ----------------------------------------------

    // إنشاء بطاقة النتيجة وإضافتها إلى Recent Rounds.
    appendResult(board, row);


    // ----------------------------------------------
    // 7.19 عرض نتيجة الجولة للمستخدم
    // ----------------------------------------------

    // لا نعرض البطاقة إذا كانت الجولة تلقائية.
    // ولا نعرضها إذا كانت اللوحة في وضع Auto.
    // ويجب أن تكون اللوحة ظاهرة في الشاشة.
    if (
        !event.detail.auto &&
        !board.classList.contains('drop-mode-auto') &&
        board.getClientRects().length
    ) {

        // تحويل صافي الربح إلى نص مع إشارة + عند الربح.
        const signed =
            (net > 0 ? '+' : '') +
            (net / factor).toFixed(decimals);

        // عرض بطاقة النتيجة.
        // outcome = نوع النتيجة.
        // multiple = معامل العائد.
        // amount = قيمة الربح أو الخسارة مع رمز العملة.
        displayResult(
            board,
            outcome,
            Math.max(0, 1 + net / wager),
            signed + ' ' + tools.dataset.token
        );
    }
});

// ==================================================
// الجزء 8: ترتيب عناصر لوحة اللعبة
// ==================================================

// تعليق المطور:
// ننقل عناصر التحكم الأصلية نفسها.
// الهدف الحفاظ على قيم الإدخال وترتيب التركيز
// وأحداث الرهان المرتبطة بالعناصر.

// دالة ترتيب لوحة واحدة.
function arrangeBoard(board) {

    // البحث عن أدوات اللعبة.
    const tools = board.querySelector('.drop-game-tools');

    // إذا لم تكن الأدوات موجودة نوقف التنفيذ.
    if (!tools) return;

    // التأكد من وجود شريط النتائج أو إنشاؤه.
    resultRail(board);

    // الحصول على شبكة عناصر اللعبة.
    const grid = board.querySelector('.drop-game-grid');

    // البحث عن حاوية أزرار Manual / Auto.
    const mode = grid.querySelector(
        '.manual_auto_bet_button_container'
    );

    // البحث عن سطح لوحة اللعبة.
    const stage = grid.querySelector('.drop-board-surface');

    // إذا كان الجهاز هاتفاً،
    // وكانت حاوية الأزرار موجودة،
    // ولم تكن الأزرار بعد سطح اللعبة مباشرة،
    // ننقلها بعد سطح اللعبة.
    if (
        mode &&
        phone.matches &&
        stage.nextElementSibling !== mode
    ) {

        // after ينقل العنصر بعد stage.
        stage.after(mode);
    }

    // إذا لم يكن الجهاز هاتفاً (كمبيوتر)،
    // وكانت حاوية الأزرار ليست داخل grid مباشرة،
    // ننقلها إلى بداية grid.
    if (
        mode &&
        !phone.matches &&
        mode.parentNode !== grid
    ) {

        // prepend ينقل العنصر إلى بداية grid.
        grid.prepend(mode);
    }
}


// ==================================================
// 8.1 ترتيب جميع لوحات الألعاب
// ==================================================

function arrangeBoards() {

    // البحث عن جميع لوحات الألعاب في الصفحة.
    document.querySelectorAll('.drop-settings-layout')

        // المرور على كل لوحة وتنفيذ arrangeBoard عليها.
        .forEach(arrangeBoard);
}


// ==================================================
// 8.2 تنفيذ الترتيب عند تحميل الملف
// ==================================================

// ترتيب لوحات الألعاب الموجودة حالياً.
arrangeBoards();

// الاستماع لتغيير حجم الشاشة أو اتجاهها
// عندما تتغير مطابقة شرط الهاتف.
phone.addEventListener('change', arrangeBoards);

// الاستماع لحدث مخصص عند إضافة لوحة جديدة.
// عند تركيب لوحة جديدة نرتب عناصرها.
document.addEventListener('drop:board-mounted', event => {

    // ترتيب اللوحة الجديدة فقط.
    arrangeBoard(event.target);
});

// ==================================================
// الجزء 9: إغلاق نافذة الإحصائيات
// ==================================================

function closeStats(tools) {

    // الحصول على لوحة الإحصائيات.
    const pane = tools.querySelector('[data-pane=stats]');

    // التحقق هل مؤشر لوحة المفاتيح موجود داخل نافذة الإحصائيات.
    // document.activeElement هو العنصر الذي لديه Focus حالياً.
    const returnFocus = pane.contains(document.activeElement);

    // إخفاء لوحة الإحصائيات.
    pane.hidden = true;

    // الحصول على زر فتح الإحصائيات.
    const toggle = tools.querySelector('[data-tool=stats]');

    // تحديث حالة الزر لقارئات الشاشة.
    // false تعني أن اللوحة مغلقة.
    toggle.setAttribute('aria-expanded', 'false');

    // إذا كان المستخدم يتفاعل مع عنصر داخل الإحصائيات،
    // نعيد التركيز إلى زر فتح الإحصائيات.
    if (returnFocus) {

        // focus يعيد التركيز إلى الزر.
        // preventScroll يمنع تحريك الصفحة تلقائياً.
        toggle.focus({ preventScroll: true });
    }
}

// ==================================================
// الجزء 10.1: التعامل مع زر Escape
// ==================================================

// الاستماع إلى أحداث لوحة المفاتيح على الصفحة.
document.addEventListener('keydown', event => {

    // إذا كان المفتاح المضغوط ليس Escape نتجاهل الحدث.
    // كذلك نتجاهل الحدث إذا تم منعه مسبقاً.
    // ونتجاهله إذا كانت هناك نافذة Dialog Modal مفتوحة.
    if (
        event.key !== 'Escape' ||
        event.defaultPrevented ||
        document.querySelector('dialog:modal')
    ) {
        return;
    }

    // البحث عن لوحة إحصائيات ظاهرة
    // داخل التبويب النشط.
    const pane = document.querySelector(
        '.drop-tab-active [data-pane=stats]:not([hidden])'
    );

    // إذا وجدنا لوحة إحصائيات ظاهرة،
    // نغلقها باستعمال closeStats.
    if (pane) {

        // البحث عن حاوية أدوات اللعبة التي تحتوي على اللوحة.
        closeStats(pane.closest('.drop-game-tools'));
    }
});


// ==================================================
// الجزء 10.2: التعامل مع نقرات الماوس
// ==================================================

// الاستماع إلى جميع نقرات الصفحة.
document.addEventListener('click', event => {

    // البحث عن عنصر الإغلاق الذي تم الضغط عليه.
    const close = event.target.closest('.drop-stats-close');

    // إذا تم الضغط على زر إغلاق الإحصائيات.
    if (close) {

        // إغلاق لوحة الإحصائيات.
        closeStats(close.closest('.drop-game-tools'));

        // إيقاف بقية معالجة حدث النقر.
        return;
    }


    // ------------------------------------------------
    // 10.3 إغلاق Dialog عند اختيار تبويب مضاعفات
    // ------------------------------------------------

    // البحث عن زر يحمل data-multiply-tab
    // داخل عنصر dialog.
    const selection = event.target.closest(
        'dialog [data-multiply-tab]'
    );

    // إذا وجدنا زر اختيار لعبة أو مضاعف داخل Dialog،
    // نغلق النافذة الأب.
    if (selection) {

        // الوصول إلى أقرب dialog ثم إغلاقه.
        selection.closest('dialog').close();
    }


    // ------------------------------------------------
    // 10.4 البحث عن أزرار أدوات اللعبة
    // ------------------------------------------------

    // البحث عن الزر الذي تم الضغط عليه.
    // يجب أن يكون داخل drop-game-tools
    // وأن يحمل data-tool.
    const button = event.target.closest(
        '.drop-game-tools [data-tool]'
    );

    // إذا لم يكن الضغط على زر أداة، ننهي التنفيذ.
    if (!button) return;

    // الحصول على حاوية أدوات اللعبة.
    const tools = button.closest('.drop-game-tools');

    // الحصول على نافذة Dialog داخل الأدوات.
    const dialog = tools.querySelector('dialog');

    // قراءة اسم الأداة من data-tool.
    // مثال: stats أو games.
    const tool = button.dataset.tool;


    // ------------------------------------------------
    // 10.5 إذا كان الزر خاصاً بالإحصائيات
    // ------------------------------------------------

    if (tool === 'stats') {

        // الحصول على لوحة الإحصائيات.
        const pane = tools.querySelector('[data-pane=stats]');

        // عكس حالة الإخفاء.
        // إذا كانت مخفية تصبح ظاهرة.
        // وإذا كانت ظاهرة تصبح مخفية.
        pane.hidden = !pane.hidden;

        // تحديث حالة زر الإحصائيات.
        button.setAttribute(
            'aria-expanded',
            String(!pane.hidden)
        );

        // إذا أصبحت الإحصائيات ظاهرة.
        if (!pane.hidden) {

            // تحديث بيانات الإحصائيات قبل عرضها.
            drawStats(
                tools,
                session(tools.closest('.drop-settings-layout'))
            );

            // إذا كان المستخدم على هاتف،
            // نمرر الصفحة إلى موضع لوحة الإحصائيات.
            if (phone.matches) {

                // scrollIntoView يحرك الصفحة
                // حتى تصبح اللوحة ضمن منطقة العرض.
                pane.parentElement.scrollIntoView({
                    block: 'nearest'
                });
            }
        }

        // ننهي معالجة الزر.
        return;
    }

// ==================================================
// الجزء 11.1: إخفاء جميع لوحات Dialog غير المحددة
// ==================================================

// المرور على جميع العناصر التي تحمل data-pane داخل Dialog.
for (const pane of dialog.querySelectorAll('[data-pane]')) {

    // إظهار اللوحة التي يطابق اسمها قيمة tool فقط.
    // وإخفاء بقية اللوحات.
    pane.hidden = pane.dataset.pane !== tool;
}


// ==================================================
// الجزء 11.2: إذا اختار المستخدم قائمة الألعاب
// ==================================================

if (tool === 'games') {

    // الحصول على لوحة الألعاب داخل Dialog.
    const pane = dialog.querySelector('[data-pane=games]');

    // الحصول على قائمة الألعاب الأصلية.
    // page_tabs هي حاوية التبويبات.
    // :scope يحدد العناصر الأبناء المباشرين فقط.
    const navigation = tools.closest('.page_tabs')
        .querySelector(':scope > .drop-multiply-submenu');

    // إنشاء نسخة مستقلة من قائمة الألعاب.
    // cloneNode(true) ينسخ العناصر الأبناء أيضاً.
    const menu = navigation.cloneNode(true);

    // المرور على جميع خيارات الألعاب داخل النسخة.
    for (const choice of menu.querySelectorAll('[data-multiply-tab]')) {

        // استخراج اسم اللعبة من data-multiply-tab.
        const key = choice.dataset.multiplyTab;

        // إنشاء عنصر صورة جديد.
        const cover = document.createElement('img');

        // عدم إضافة وصف للصورة لقارئات الشاشة.
        // لأن الصورة هنا زخرفية.
        cover.alt = '';

        // تحديد عرض الصورة وارتفاعها بـ 28 بكسل.
        cover.width = cover.height = 28;

        // تحديد مسار الصورة.
        // إذا كانت اللعبة double_your_btc
        // نستخدم اسم dice.svg.
        // أما بقية الألعاب فنستخدم اسمها مباشرة.
        //
        // new URL يبني رابط الصورة اعتماداً
        // على مسار صورة drop-tool-cover.
        cover.src = new URL(
            (key === 'double_your_btc' ? 'dice' : key) + '.svg',
            tools.querySelector('.drop-tool-cover').src
        );

        // إضافة الصورة في بداية عنصر اختيار اللعبة.
        choice.prepend(cover);
    }

    // حذف المحتويات السابقة داخل لوحة الألعاب
    // ووضع القائمة الجديدة مكانها.
    pane.replaceChildren(menu);

    // إذا كانت هناك لعبة نشطة تحمل CSS class active،
    // نضيف aria-current="page" إليها.
    pane.querySelector('.active')
        ?.setAttribute('aria-current', 'page');
}


// ==================================================
// الجزء 11.3: تحديث عنوان نافذة Dialog
// ==================================================

// إذا كانت الأداة games نعرض عنوان Switch game.
// وإلا نستخدم aria-label الخاص بالزر.
dialog.querySelector('h2').textContent =
    tool === 'games'
        ? 'Switch game'
        : button.getAttribute('aria-label');


// ==================================================
// الجزء 11.4: فتح النافذة
// ==================================================

// فتح نافذة Dialog في وضع Modal.
// أي تظهر فوق بقية الصفحة وتمنع التفاعل معها مؤقتاً.
dialog.showModal();


// ==================================================
// نهاية مستمع click
// ==================================================
});


// ==================================================
// نهاية الدالة المستقلة IIFE
// ==================================================
})();
