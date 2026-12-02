const COIN = {                                       // كائن يحدد خصائص العملة المستخدمة في الرهان
  get decimals(){ return BET_DECIMAL_SCALE },        // عدد الخانات العشرية للعملة
  get unitsPerCoin(){ return BET_DECIMAL },          // عدد الوحدات الصغرى في العملة الواحدة
  zero: 0,                                           // قيمة الصفر المرجعية
  get minBet100(){ return MIN_BET_AMOUNT }           // أقل مبلغ رهان مسموح به
};

var payout_tables = {                                // جداول مضاعفات الربح لكل مستوى صعوبة (20 خطوة)
  easy:   [1.02,1.08,1.14,1.21,1.29,1.39,1.49,1.62,1.76,1.94,2.16,2.42,2.77,3.23,3.88,4.85,6.47,9.7,19.4,1], // مضاعفات السهل
  medium: [1.14,1.36,1.63,1.97,2.43,3.04,3.87,5.03,6.7,9.22,13.16,19.75,31.59,55.29,110.58,276.45,1105.8,1,1,1], // مضاعفات المتوسط
  hard:   [1.29,1.76,2.43,3.44,5.01,7.51,11.69,18.99,32.55,59.68,119.36,268.55,716.14,2506.48,15038.88,1,1,1,1,1], // مضاعفات الصعب
  expert: [1.94,4.1,9.22,22.38,59.68,179.03,626.62,2715.35,16292.12,179213.32,1,1,1,1,1,1,1,1,1,1] // مضاعفات الخبير
},
chicken_config = {                                   // إعدادات كل مستوى صعوبة (عدد المسارات وعدد مسارات الموت)
  easy:   { lanes: 20, death_count: 1 },             // سهل: 20 مساراً، احتمال خسارة 1
  medium: { lanes: 20, death_count: 3 },             // متوسط: 20 مساراً، احتمال خسارة 3
  hard:   { lanes: 20, death_count: 5 },             // صعب: 20 مساراً، احتمال خسارة 5
  expert: { lanes: 20, death_count: 10 }             // خبير: 20 مساراً، احتمال خسارة 10
},
current_step = 0,                                    // الخطوة الحالية للدجاجة (0 = على الرصيف)
current_difficulty = "easy",                         // مستوى الصعوبة المختار حالياً
game_active = !1,                                    // هل هناك جولة قيد اللعب حالياً (false)
chicken_busy = 0,                                    // قفل لمنع تكرار الطلبات أثناء تنفيذ حركة أو AJAX
chickenScrollSeq = 0,                                // عداد تسلسلي لإلغاء عمليات التمرير القديمة
chickenPositionSeq = 0,                              // عداد تسلسلي لإلغاء جدولة تموضع قديمة للدجاجة
chickenAnimVisualStep = null,                        // الخطوة المرئية المؤقتة أثناء تحريك القفزة
CHICKEN_SPRITE_BASE = (window.CHICKEN_ASSETS_BASE || "/assets/web_assets/img/games/chicken/") + "white_chicken/", // مسار صور إطارات الدجاجة
chickenAnimRaf = null,                               // مرجع requestAnimationFrame لحركة الدجاجة
chickenAnimSeq = 0,                                  // عداد تسلسلي لإيقاف أي أنيميشن سابق عند بدء آخر
chickenAnimState = "",                               // الحالة الحالية للأنيميشن (idle, hop, die, idle_look, static)
chickenAnimHoldDone = !1,                            // هل انتهى أنيميشن الموت وتثبت على الإطار الأخير
chickenIdleBoredCancel = null,                       // دالة لإلغاء مؤقت "تلفت الدجاجة عند الملل"
CHICKEN_IDLE_BORED_MS = 1800,                        // مدة الانتظار (1.8 ثانية) قبل تلفت الدجاجة
chickenDeathLane = null,                             // رقم المسار الذي ستموت فيه الدجاجة حالياً
chickenHopToLane = null,                             // رقم المسار الذي تقفز إليه الدجاجة حالياً
chickenLockedLane = null,                            // المسار الذي تم تثبيت الدجاجة عليه بعد الهبوط
chickenHopLoadingLane = null,                        // المسار الذي ينتظر رد الخادم حالياً
HOP_DURATION_MS = 500,                               // مدة القفزة بين المسارات بالملي ثانية
CHICKEN_WALK_MS = 500,                               // مدة أنيميشن مشي الدجاجة أثناء القفزة
HOP_SCROLL_MS = 460,                                 // مدة سحب الشاشة/الطريق أثناء القفزة
HOP_PULL_AFTER_STEP = 3,                             // يبدأ سحب الطريق للأسفل بعد المسار رقم 3
DEATH_CAR_STRIKE_MS = 420,                           // زمن اندفاع سيارة الصدم نحو الدجاجة
DEATH_HOP_INTERRUPT_MS = Math.max(0, HOP_DURATION_MS - 300), // لحظة مقاطعة القفزة بسيارة الموت (200ms)
HIT_CHICKEN_OFFSET_X = 26,                           // إزاحة أفقية عند الاصطدام (ثابت إعدادات)
CHICKEN_LANE_CENTER_OFFSET_Y = -10,                  // إزاحة عمودية (-10px) لضبط وقوف الدجاجة وسط غطاء البالوعة
DEATH_HIT_HOLD_MS = 900,                             // مدة الانتظار بعد أنيميشن الموت قبل إكمال النتيجة
DEATH_RESET_PAUSE_MS = 2800;                         // مدة بقاء مشهد الموت ظاهرًا قبل إعادة الطريق للرصيف

function chickenFrameFile(e, n){                     // توليد اسم ملف الإطار بصيغة 3 أرقام (000.png, 001.png...)
  var i = Math.max(0, n);
  return i < 10 ? e + "00" + i + ".png" : i < 100 ? e + "0" + i + ".png" : e + i + ".png";
}

function stopChickenAnim(){                          // إيقاف أي أنيميشن جارٍ للدجاجة وإزالة تحويلات CSS
  chickenAnimSeq++, chickenAnimRaf && (cancelAnimationFrame(chickenAnimRaf), chickenAnimRaf = null);
  var e = $("#chicken_marker .chicken_sprite");
  e.length && e.css("transform", "");
}

function onceCallback(e){                            // دالة تغليف تضمن تنفيذ الـ callback مرة واحدة فقط
  var n = !1;
  return function(){ n || (n = !0, "function" == typeof e && e()) };
}

function onTransitionEnd(e, n, i, a){                // الاستماع لانتهاء انتقال CSS (transitionend) مع مؤقت أمان احتياطي
  var t = onceCallback(i);
  e ? (e.addEventListener("transitionend", function i(a){
    a.target === e && (n && a.propertyName !== n || (e.removeEventListener("transitionend", i), t()));
  }), a && afterElapsed(a, t)) : t();
}

function afterElapsed(e, n, i){                      // مؤقت دقيق مبني على requestAnimationFrame مع إمكانية الإلغاء وشرط توقف
  var a = performance.now(), t = !1;
  return requestAnimationFrame(function c(){
    t || i && i() || (performance.now() - a >= e ? "function" == typeof n && n() : requestAnimationFrame(c));
  }), function(){ t = !0 };                          // يُرجع دالة لإلغاء المؤقت يدوياً
}

function chickenAnimConfig(e){                       // إرجاع إعدادات الإطارات لكل حالة حركة
  return "hop" === e ? { prefix: "__white_chicken_walk_", count: 4, durationMs: CHICKEN_WALK_MS, playOnce: !0 } :
         "die" === e ? { prefix: "__white_chicken_die_", count: 5, fps: 12, holdLast: !0 } :
                       { prefix: "__white_chicken_idle_", count: 1, fps: 8 };
}

function clearIdleBoredTimer(){                      // إلغاء مؤقت التلفت عند الملل إن وجد
  chickenIdleBoredCancel && (chickenIdleBoredCancel(), chickenIdleBoredCancel = null);
}

function scheduleIdleBoredAnimation(){               // جدولة حركة تلفت الدجاجة يميناً ويساراً بعد 1.8 ثانية من الوقوف
  clearIdleBoredTimer();
  chickenIdleBoredCancel = afterElapsed(CHICKEN_IDLE_BORED_MS, function(){
    chickenIdleBoredCancel = null;
    if("idle" !== chickenAnimState) return;          // التوقف إذا تغيرت حالة الدجاجة
    var e = $("#chicken_marker .chicken_sprite");
    if(!e.length) return;
    chickenAnimState = "idle_look";                  // تفعيل حالة التلفت
    var n = ++chickenAnimSeq,
        center = CHICKEN_SPRITE_BASE + "__white_chicken_idle_000.png",
        lookL  = CHICKEN_SPRITE_BASE + "__white_chicken_idle_look_L.png",
        lookR  = CHICKEN_SPRITE_BASE + "__white_chicken_idle_look_R.png",
        poses = [{src:center,ms:100},{src:lookL,ms:420},{src:lookL,ms:280},{src:center,ms:180},{src:lookR,ms:420},{src:lookR,ms:280},{src:center,ms:200}], // تسلسل النظر يساراً ثم يميناً
        i = -1, a = performance.now();
    e.css("transform", "");
    chickenAnimRaf = requestAnimationFrame(function t(c){ // حلقة عرض وضعيات التلفت حسب الوقت المنقضي
      if(n !== chickenAnimSeq || "idle_look" !== chickenAnimState) return;
      var elapsed = c - a, acc = 0, poseIdx = poses.length - 1, s;
      for(s = 0; s < poses.length; s++){ acc += poses[s].ms; if(elapsed < acc){ poseIdx = s; break } }
      if(elapsed >= acc){ chickenAnimRaf = null; e.attr("src", center); setChickenAnim("idle"); return } // العودة لوضع idle بعد الانتهاء
      if(poseIdx !== i){ i = poseIdx; e.attr("src", poses[poseIdx].src) }
      chickenAnimRaf = requestAnimationFrame(t);
    });
  }, function(){ return "idle" !== chickenAnimState });
}

function setChickenSpriteStatic(e, n){               // عرض صورة ثابتة محددة للدجاجة وإيقاف أي أنيميشن
  stopChickenAnim(), clearIdleBoredTimer(), chickenAnimState = "static", chickenAnimHoldDone = !0;
  var i = $("#chicken_marker .chicken_sprite");
  i.length && i.attr("src", CHICKEN_SPRITE_BASE + chickenFrameFile(e, n));
}

function setChickenAnim(e, n){                       // الدالة الرئيسية لتشغيل أنيميشن الدجاجة (idle / hop / die)
  if("idle" === e && !n && "idle" === chickenAnimState) return void(!chickenIdleBoredCancel && scheduleIdleBoredAnimation()); // تجنب إعادة التشغيل إن كانت بالفعل في idle
  "die" !== e && (chickenAnimHoldDone = !1);
  "die" === e && chickenAnimHoldDone && (chickenAnimHoldDone = !1);
  "idle" !== e && clearIdleBoredTimer();             // إيقاف مؤقت الملل إذا بدأت حركة أخرى
  var i = $("#chicken_marker .chicken_sprite");
  if(i.length){
    var a = chickenAnimConfig(e),
        t = a.durationMs ? Math.max(40, Math.round(a.durationMs / a.count)) : Math.max(40, Math.round(1e3 / a.fps)), // زمن كل إطار
        c = "function" == typeof n ? onceCallback(n) : null;
    stopChickenAnim(), chickenAnimState = e;
    var l = chickenAnimSeq, r = performance.now();
    if(a.count <= 1) return o(0), a.holdLast && (chickenAnimHoldDone = !0), c && c(), void("idle" === e && scheduleIdleBoredAnimation()); // في حالة إطار واحد فقط
    c && (a.holdLast || a.playOnce) && afterElapsed(t * a.count + 80, c), o(0);
    chickenAnimRaf = requestAnimationFrame(function n(i){ // حلقة تحديث الإطارات
      if(l === chickenAnimSeq){
        var s = i - r, d = Math.floor(s / t);
        if(a.holdLast || a.playOnce){                // إذا كانت الحركة تُلعب مرة واحدة (hop أو die)
          if(d >= a.count) return o(a.count - 1), chickenAnimRaf = null, a.holdLast && (chickenAnimHoldDone = !0), c && c(), void("idle" === e && scheduleIdleBoredAnimation());
          o(d);
        } else o(d % a.count);                       // تكرار مستمر إن لم تكن playOnce
        chickenAnimRaf = requestAnimationFrame(n);
      }
    }), "idle" === e && scheduleIdleBoredAnimation();
  } else "function" == typeof n && n();
  function o(e){ i.attr("src", CHICKEN_SPRITE_BASE + chickenFrameFile(a.prefix, e)) } // تحديث مسار صورة الإطار
}

function multForStep(e, n){                          // إرجاع معامل الربح للخطوة n في مستوى الصعوبة e
  if(n <= 0) return 1;
  var i = payout_tables[e] || [];
  return n > i.length ? i[i.length - 1] || 1 : i[n - 1];
}
function formatMult(e){ return parseFloat(e).toFixed(2) + "×" } // تنسيق المعامل برقمين عشريين (مثل 1.29×)
function formatLaneMult(e){                          // تنسيق المعامل المختصر على المسار (K× للآلاف، M× للملايين)
  var n = parseFloat(e);
  return n >= 1e6 ? +(n/1e6).toFixed(2) + "M×" : n >= 1e4 ? Math.round(n/1e3) + "K×" : n >= 1e3 ? +(n/1e3).toFixed(1) + "K×" : formatMult(n);
}

var CHICKEN_ASSETS = window.CHICKEN_ASSETS_BASE || "/assets/web_assets/img/games/chicken/",
    CAR_FILES = ["police-car.png","taxi.png","white-car.png","yellow-car.png","red-car.png","green-car.png","ambulance.png","fire-truck.png","garbage-truck.png","school-bus.png","tank-truck.png"], // قائمة صور الـ 11 مركبة
    CAR_ANIM_MS = 620, CAR_ANIM_SEC = .62;           // سرعة عبور السيارة للمسار

function getLaneCount(){ return (chicken_config[current_difficulty] || chicken_config.easy).lanes } // إجمالي عدد المسارات (20)
function laneIndexFromStep(e){ return e <= 0 ? "sidewalk" : e - 1 } // تحويل رقم الخطوة (1..20) إلى فهرس المسار (0..19) أو الرصيف
function laneCarFile(e){ return CAR_FILES.length ? CAR_FILES[e % CAR_FILES.length] : "" } // اختيار صورة سيارة لكل مسار بالتناوب
function laneCarSpanHtml(e, n, i){                   // بناء HTML السيارة (متحركة dir_ltr أو سيارة اصطدام مخفية crash_car)
  var a = CHICKEN_ASSETS + e;
  return '<span class="lane_car lane_car_img' + (i ? " crash_car" : " dir_ltr") + '"' + (i ? "" : ' style="animation-delay:-' + n.toFixed(2) + 's"') + '><img src="' + a + '" alt="" draggable="false"></span>';
}

function getDisplayStep(){ return null !== chickenAnimVisualStep ? chickenAnimVisualStep : current_step } // الخطوة المعروضة بصرياً
function isNextHighlightAllowed(){                   // السماح بإبراز المسار التالي فقط عندما لا تكون الدجاجة في قفزة أو موت
  return null === chickenDeathLane && null === chickenHopToLane && !$("#chicken_marker").hasClass("is_hopping") && !$("#chicken_road").hasClass("is_hop_busy");
}
function getNextCrossLaneIndex(){ return getDisplayStep() } // فهرس المسار القادم المطلوب عبوره
function laneHasTraffic(e){ return !game_active || e !== getNextCrossLaneIndex() } // المسار التالي القابل للنقر تتوقف فيه السيارات، وبقية المسارات بها مرور
function shouldHoldLaneTraffic(e){                   // هل يجب تجميد/إيقاف المرور فوراً في هذا المسار
  return null !== chickenDeathLane && e === chickenDeathLane || !(!$("#chicken_road").hasClass("is_hop_busy") || e !== getNextCrossLaneIndex());
}

function stopLaneTrafficImmediate(e){                // إيقاف فوري لحركة المرور في المسار e وحذف السيارات المتحركة
  cancelLaneTrafficDrain(e);
  var n = getRoadScroll().find('.chicken_lane[data-lane="' + e + '"]');
  n.length && (n.removeClass("traffic_draining").addClass("traffic_stopped"), n.find(".lane_car.dir_ltr").remove());
}

var laneDrainToken = {};                             // رموز أمان لإلغاء تصريف السيارات السابق عند تغيير حالة المسار
function cancelLaneTrafficDrain(e){                  // إلغاء عملية خروج السيارات وإعادة ضبط أنماطها
  laneDrainToken[e] = (laneDrainToken[e] || 0) + 1;
  var n = getRoadScroll().find('.chicken_lane[data-lane="' + e + '"]');
  n.length && (n.removeClass("traffic_draining"), n.find(".lane_car.dir_ltr").each(function(){
    this.style.animation = "", this.style.transition = "", this.style.left = "", this.style.transform = "", $(this).removeClass("dir_exiting");
  }));
}

function driveCarOffLane(e, n, i){                   // قيادة السيارة الموجودة حالياً لإخراجها من يمين المسار بسلاسة
  var a = e[0], t = n[0], c = a.getBoundingClientRect(), l = t.getBoundingClientRect();
  if(c.width && l.width){
    var r = c.left - l.left, o = l.width + 30, s = o - r;
    if(s <= 2) "function" == typeof i && i();
    else {
      var d = l.width + 165, h = Math.max(100, Math.round(s / d * CAR_ANIM_MS)); // حساب الزمن المتبقي للخروج
      e.addClass("dir_exiting"), a.style.animation = "none", a.style.transition = "none",
      a.style.left = r + "px", a.style.transform = "translateY(-50%)", a.offsetHeight,
      a.style.transition = "left " + h / 1e3 + "s linear",
      onTransitionEnd(a, "left", i, h + 80), a.style.left = o + "px";
    }
  } else "function" == typeof i && i();
}

function spawnDeathStrikeCar(e){                     // تجهيز وإدراج سيارة الصدم في المسار e عند الخسارة
  var n = getRoadScroll().find('.chicken_lane[data-lane="' + e + '"]');
  if(!n.length) return null;
  var i = n.find(".lane_cars");
  return i.length || (n.find(".lane_track").append('<div class="lane_cars"></div>'), i = n.find(".lane_cars")),
         i.find(".lane_car.dir_ltr").remove(), i.find(".lane_car.crash_car").not(":first").remove(),
         i.find(".lane_car.crash_car").length || i.append(laneCarSpanHtml(laneCarFile(e), 0, !0)),
         i.append(laneCarSpanHtml(laneCarFile(e), 0, !1)),
         n.removeClass("traffic_draining traffic_stopped"),
         { $lane: n, $track: n.find(".lane_track"), $car: i.find(".lane_car.dir_ltr").first() };
}

function playChickenCrashFx(e, n){                   // تشغيل مؤثرات الصدم (اهتزاز، علامات فرامل، وميض، نجمة، وتطاير 8 ريشات)
  var i = $("#chicken_road");
  i.removeClass("chicken_crash_shake"), i.length && i[0].offsetHeight, i.addClass("chicken_crash_shake"),
  setTimeout(function(){ i.removeClass("chicken_crash_shake") }, 520),
  n && n.length && (n.addClass("crash_braked"), setTimeout(function(){ n.removeClass("crash_braked") }, 900));
  var a = $("#chicken_marker"), t = getRoadScroll();
  if(a.length && t.length){
    var c = a[0].style.top || "50%",
        l = $('<div class="chicken_crash_fx" aria-hidden="true"></div>');
    l[0].style.top = c,
    l.append('<span class="chicken_skid_mark skid_a"></span><span class="chicken_skid_mark skid_b"></span>'),
    l.append('<span class="chicken_crash_flash"></span><span class="chicken_crash_star"></span>');
    for(var r = 0; r < 8; r++){                      // توليد 8 ريشات متطايرة بزوايا ومسافات عشوائية
      var o = Math.PI * 2 * r / 8 + .6 * Math.random(), s = 24 + 34 * Math.random(),
          d = $('<span class="chicken_feather"></span>');
      d[0].style.setProperty("--fx", Math.round(Math.cos(o) * s) + "px"),
      d[0].style.setProperty("--fy", Math.round(Math.sin(o) * s - 20) + "px"),
      d[0].style.setProperty("--fr", Math.round(520 * Math.random() - 260) + "deg"),
      d[0].style.animationDelay = Math.round(90 * Math.random()) + "ms", l.append(d);
    }
    t.append(l), setTimeout(function(){ l.remove() }, 1400); // إزالة المؤثرات بعد 1.4 ثانية
  }
}

function runDeathCarStrike(e, n){                    // تحريك سيارة الصدم من اليسار (-60px) إلى منتصف المسار لصدم الدجاجة
  var i = spawnDeathStrikeCar(e);
  if(i && i.$car.length && i.$track.length){
    var a = i.$car[0], t = DEATH_CAR_STRIKE_MS, c = i.$track[0].clientWidth / 2, l = !1,
        r = function(){ l || (l = !0, playChickenCrashFx(e, i.$car)), "function" == typeof n && n() };
    a.style.animation = "none", a.style.transition = "none", a.style.visibility = "visible", a.style.opacity = "0.9",
    a.style.left = "-60px", a.style.transform = "translateY(-50%)", a.offsetHeight,
    a.style.transition = "left " + t / 1e3 + "s linear",
    onTransitionEnd(a, "left", r, t + 80), a.style.left = c + "px";
  } else "function" == typeof n && n();
}

function startLaneTrafficDrain(e){                   // بدء إخراج السيارات من المسار بسلاسة ثم وضع حالة traffic_stopped
  var n = getRoadScroll().find('.chicken_lane[data-lane="' + e + '"]');
  if(n.length && !n.hasClass("traffic_draining")){
    var i = n.find(".lane_cars"), a = i.find(".lane_car.dir_ltr");
    if(a.length){
      n.addClass("traffic_draining"), n.removeClass("traffic_stopped");
      var t = (laneDrainToken[e] || 0) + 1; laneDrainToken[e] = t;
      var c = n.find(".lane_track"), l = a.length;
      a.each(function(){ driveCarOffLane($(this), c, r) });
    } else n.addClass("traffic_stopped").removeClass("traffic_draining");
  }
  function r(){ laneDrainToken[e] === t && (--l > 0 || (n.removeClass("traffic_draining"), i.find(".lane_car.dir_ltr").remove(), n.addClass("traffic_stopped"))) }
}

function syncLaneTraffic(e){                         // مزامنة حركة المرور في المسار e (تشغيل أو تصريف أو إيقاف)
  var n = getRoadScroll().find('.chicken_lane[data-lane="' + e + '"]');
  if(n.length){
    var i = n.find(".lane_cars");
    if(i.length)
      if(laneHasTraffic(e)){
        if(n.hasClass("traffic_draining") && cancelLaneTrafficDrain(e), !i.find(".lane_car.dir_ltr").length && !n.hasClass("is_death")){
          n.removeClass("traffic_stopped");
          var a = laneCarFile(e), t = .31 * e % CAR_ANIM_SEC;
          i.find(".lane_car.crash_car").length || i.append(laneCarSpanHtml(a, 0, !0)),
          i.append(laneCarSpanHtml(a, t, !1));
        }
      } else i.find(".lane_car.dir_ltr").length ? (shouldHoldLaneTraffic(e) ? stopLaneTrafficImmediate(e) : startLaneTrafficDrain(e)) : (n.hasClass("traffic_draining") || n.addClass("traffic_stopped"));
    else n.find(".lane_track").append($("<div>").html(permanentLaneCarsHtml(e)).children());
  }
}
function syncAllLaneTraffic(){ for(var e = getLaneCount(), n = 0; n < e; n++) syncLaneTraffic(n) } // مزامنة كل المسارات
function permanentLaneCarsHtml(e){                   // توليد HTML السيارات المبدئي للمسار
  if(!laneHasTraffic(e)) return '<div class="lane_cars"></div>';
  var n = laneCarFile(e), i = '<div class="lane_cars">';
  return i += laneCarSpanHtml(n, .31 * e % CAR_ANIM_SEC, !1), i += laneCarSpanHtml(n, 0, !0), i += "</div>";
}

function buildDeathReveal(e){ if(e < 0) return null; var n = {}; return n[e] = 1, n } // كائن يحدد مسار الموت لكشفه
function setLaneHopLoading(e, n){                    // تفعيل/إزالة علامة التحميل is_hop_loading على المسار أثناء انتظار AJAX
  n ? chickenHopLoadingLane = e : chickenHopLoadingLane === e && (chickenHopLoadingLane = null);
  var i = getRoadScroll().find('.chicken_lane[data-lane="' + e + '"]');
  i.length && i.toggleClass("is_hop_loading", !!n);
}

function getLaneClass(e, n){                         // تحديد كلاسات CSS للمسار (is_death, is_cleared, is_current, is_next, is_upcoming...)
  var i = ["chicken_lane"], a = getDisplayStep(), t = a > 0 ? a - 1 : -1, c = a;
  return n && 1 == n[e] ? i.push("is_death") :
         t >= 0 && e < t ? i.push("is_cleared") :
         game_active && t >= 0 && e === t ? i.push("is_current") :
         game_active && e === c && c < getLaneCount() && isNextHighlightAllowed() ? i.push("is_next") :
         i.push("is_upcoming"),
         shouldHoldLaneTraffic(e) && i.push("is_traffic_hold"),
         chickenHopLoadingLane === e && i.push("is_hop_loading"),
         n && 0 == n[e] && t >= 0 && e < t && i.push("is_safe_revealed"),
         i.join(" ");
}

function sidewalkHtml(){                             // بناء HTML الرصيف الابتدائي مع الشجيرات
  var e = "chicken_sidewalk";
  return game_active && 0 === current_step && (e += " is_active"),
         '<div class="' + e + '"><img class="sidewalk_bush sidewalk_bush--a" src="' + CHICKEN_ASSETS + 'bush.png" alt="" draggable="false"><img class="sidewalk_bush sidewalk_bush--b" src="' + CHICKEN_ASSETS + 'bush.png" alt="" draggable="false"></div>';
}

function updateLane(e, n){                           // تحديث كلاسات وحركة مرور مسار محدد
  var i = getRoadScroll().find('.chicken_lane[data-lane="' + e + '"]');
  if(i.length){
    var a = n && 1 == n[e];
    i.attr("class", getLaneClass(e, n) + (i.hasClass("traffic_draining") ? " traffic_draining" : "") + (i.hasClass("traffic_stopped") ? " traffic_stopped" : "")),
    a || syncLaneTraffic(e);
  }
}
function applyHopLaneUpdates(e, n){ for(var i = getLaneCount(), a = [e-1,e,e+1,e+2], t = 0; t < a.length; t++){ var c = a[t]; c >= 0 && c < i && updateLane(c, n) } } // تحديث المسار الحالي والمجاورين فقط للأداء
function refreshAllLaneClasses(e){ for(var n = getLaneCount(), i = 0; i < n; i++) updateLane(i, e) } // تحديث كل المسارات

function renderRoad(e){                              // رسم الطريق كاملاً (المسارات من الأعلى للأسفل + الرصيف + الدجاجة)
  e = e || null, laneDrainToken = {};
  for(var n = getLaneCount(), i = payout_tables[current_difficulty] || [], a = "", t = n - 1; t >= 0; t--){
    var c = i[t] ? i[t] : 1;
    a += '<div class="' + getLaneClass(t, e) + '" data-lane="' + t + '"><div class="lane_track"><div class="lane_manhole"><span class="lane_manhole_mult">' + formatLaneMult(c) + "</span></div>" + permanentLaneCarsHtml(t) + "</div></div>";
  }
  a += sidewalkHtml();
  var l = $("#chicken_marker").detach();             // فصل عنصر الدجاجة مؤقتاً قبل استبدال HTML
  $("#chicken_road").html('<div class="chicken_road_scroll">' + a + "</div>"),
  l.length ? getRoadScroll().append(l) : ensureChickenMarker(),
  l.length && (l.hasClass("is_hopping") || "die" === chickenAnimState && !chickenAnimHoldDone) || (null !== chickenLockedLane ? positionChickenAt(chickenLockedLane, !1) : schedulePositionChicken(!1)),
  syncAllLaneTraffic();
}

function getRoadScroll(){ return $("#chicken_road .chicken_road_scroll") } // إرجاع حاوية المسارات القابلة للتمرير
function offsetWithinAncestor(e, n){ for(var i=0,a=0,t=e; t&&t!==n;) i+=t.offsetTop, a+=t.offsetLeft, t=t.offsetParent; return {top:i,left:a} } // حساب موقع عنصر بالنسبة لأب محدد
function getLaneAnchorElement(e){                    // إرجاع العنصر المرجعي للوقوف (الرصيف أو غطاء البالوعة)
  var n = getRoadScroll();
  if("sidewalk" === e) return n.find(".chicken_sidewalk");
  var i = n.find('.chicken_lane[data-lane="' + e + '"] .lane_manhole');
  return i.length || (i = n.find('.chicken_lane[data-lane="' + e + '"] .lane_track')), i;
}
function getLaneTrackElement(e){ var n = getRoadScroll(); return "sidewalk" === e ? n.find(".chicken_sidewalk") : n.find('.chicken_lane[data-lane="' + e + '"] .lane_track') }
function getLaneAnchorTop(e, n){                     // حساب الإحداثي العمودي top بالبكسل لوقوف الدجاجة
  n = n || "center";
  var i = getRoadScroll()[0]; if(!i) return null;
  var a = "sidewalk" !== e && "center" === n ? CHICKEN_LANE_CENTER_OFFSET_Y : 0;
  if("bottom" === n){ var t = getLaneTrackElement(e); return t.length ? offsetWithinAncestor(t[0], i).top + t.outerHeight() - 6 : null }
  var c = getLaneAnchorElement(e);
  return c.length ? offsetWithinAncestor(c[0], i).top + c.outerHeight() / 2 + a : null;
}

function ensureChickenMarker(){                      // إنشاء عنصر #chicken_marker إن لم يكن موجوداً وإلحاقه بالطريق
  var e = getRoadScroll(), n = $("#chicken_marker"), i = !1;
  n.length || (chickenAnimState = "", chickenAnimHoldDone = !1,
    n = $('<div id="chicken_marker" class="chicken_marker_global" aria-hidden="true"><img class="chicken_sprite" src="' + CHICKEN_SPRITE_BASE + '__white_chicken_idle_000.png" alt=""></div>'),
    n.find(".chicken_sprite").on("load", function(){ schedulePositionChicken(!1) }), i = !0),
  n.appendTo(e), i && (n.addClass("is_visible"), setChickenAnim("idle"));
}
function showChickenMarker(){ ensureChickenMarker(), $("#chicken_marker").addClass("is_visible") } // إظهار الدجاجة
function invalidateChickenScroll(){ chickenScrollSeq++, $("#chicken_road").stop(!0) } // إلغاء أي تمرير جارٍ
function invalidateChickenPosition(){ chickenPositionSeq++ } // إلغاء أي جدولة تموضع معلقة

function schedulePositionChicken(e, n){              // جدولة إعادة تموضع الدجاجة في الإطار القادم بأمان
  var i = ++chickenPositionSeq;
  requestAnimationFrame(function(){
    i === chickenPositionSeq && null === chickenDeathLane && null === chickenHopToLane &&
    ($("#chicken_marker").hasClass("is_hopping") || $("#chicken_marker").hasClass("is_hit") || ("die" !== chickenAnimState || chickenAnimHoldDone) && null === chickenLockedLane && (void 0 !== n && current_step !== n || positionChicken(!!e)));
  });
}

function getDeathLaneIndex(e, n){ return null != n ? laneIndexFromStep(n) : e }
function getChickenLaneIndex(){                      // معرفة المسار الحالي للدجاجة (sidewalk أو رقم المسار)
  if(!game_active || 0 === current_step) return "sidewalk";
  var e = getRoadScroll().find(".chicken_lane.is_death").first();
  return e.length ? parseInt(e.attr("data-lane"), 10) : current_step - 1;
}
function resetChickenToSidewalk(){                   // إعادة الدجاجة إلى الرصيف وتصفير حالات القفز والموت
  chickenLockedLane = null, chickenHopToLane = null, chickenAnimVisualStep = null, chickenDeathLane = null, chickenAnimHoldDone = !1,
  invalidateChickenPosition(), $("#chicken_marker").removeClass("is_hopping is_hit"), setChickenAnim("idle"), commitChickenLanding("sidewalk");
}
function commitChickenLanding(e, n){                 // تثبيت الدجاجة على المسار e وتمرير الشاشة إليه
  chickenLockedLane = e, showChickenMarker(), n || positionChickenAt(e, !1), scrollLaneIntoView(e, function(){}, !0);
}
function settleChickenAfterHop(){                    // تثبيت الدجاجة في موقعها بعد انتهاء القفزة
  var e = null !== chickenLockedLane ? chickenLockedLane : getChickenLaneIndex();
  null != e && requestAnimationFrame(function(){ commitChickenLanding(e) });
}
function positionChickenAt(e, n, i){                 // وضع #chicken_marker عند إحداثي المسار e (مع أو بدون انتقال)
  ensureChickenMarker();
  var a = $("#chicken_marker"), t = a[0], c = getLaneAnchorTop(e, i || "center");
  return null === c ? (a.removeClass("is_visible is_hopping is_hit"), !1) : !!t && (n ? t.style.top = c + "px" : (t.style.transition = "none", t.style.left = "", t.style.top = c + "px", t.offsetHeight), a.addClass("is_visible"), !0);
}
function positionChicken(e){                         // وضع الدجاجة في موقعها الفعلي حسب حالة اللعبة الحالية
  ensureChickenMarker();
  var n = $("#chicken_marker");
  if(!n.hasClass("is_hopping") && ("die" !== chickenAnimState || chickenAnimHoldDone) && null === chickenLockedLane){
    var i = getChickenLaneIndex(), a = getRoadScroll(), t = "sidewalk" !== i && a.find('.chicken_lane.is_death[data-lane="' + i + '"]').length > 0;
    if(n.toggleClass("is_hit", t), positionChickenAt(i, e), !n.hasClass("is_hopping")){
      if(t){ if("die" === chickenAnimState && !chickenAnimHoldDone) return; return void(chickenAnimHoldDone && setChickenSpriteStatic("__white_chicken_dead_", 0)) }
      setChickenAnim("idle");
    }
  }
}

function getLaneScrollTarget(e){                     // حساب قيمة scrollTop المطلوبة لتوسيط المسار e داخل شاشة اللعبة
  var n = $("#chicken_road")[0], i = getRoadScroll(), a = "sidewalk" === e ? i.find(".chicken_sidewalk") : i.find('.chicken_lane[data-lane="' + e + '"]');
  if(!a.length) return null;
  var t = a[0].getBoundingClientRect(), c = n.getBoundingClientRect(),
      l = "sidewalk" !== e ? CHICKEN_LANE_CENTER_OFFSET_Y : 0,
      r = t.top - c.top + n.scrollTop - n.clientHeight / 2 + a.outerHeight() / 2 + l;
  r < 0 && (r = 0);
  var o = n.scrollHeight - n.clientHeight;
  return r > o && (r = o), Math.round(r);
}
function easeOutCubic(e){ return 1 - Math.pow(1 - e, 3) } // منحنى تباطؤ ناعم للتمرير
function scrollLanePullDown(e, n, i){                // سحب الطريق بسلاسة نحو المسار e خلال HOP_SCROLL_MS
  var a = ++chickenScrollSeq, t = $("#chicken_road"), c = t[0];
  function l(){ if(a === chickenScrollSeq){ t.removeClass("is_lane_pulling"); var n = getLaneScrollTarget(e); null !== n && (c.scrollTop = n), "function" == typeof i && i() } }
  var r = getLaneScrollTarget(e);
  if(null !== r){
    var o = c.scrollTop;
    if(Math.abs(r - o) < 2) l();
    else {
      t.addClass("is_lane_pulling"), t.stop(!0);
      var s = o, d = HOP_SCROLL_MS, h = null;
      requestAnimationFrame(function e(n){
        if(a === chickenScrollSeq){
          h || (h = n);
          var i = Math.min(1, (n - h) / d);
          c.scrollTop = s + (r - s) * easeOutCubic(i), i < 1 ? requestAnimationFrame(e) : l();
        }
      });
    }
  } else l();
}

function applyHitOffsetToMarker(e){ e && e.length && e.addClass("is_hit") } // إضافة كلاس الإصابة للدجاجة
function runChickenHopWalk(e, n, i){                 // تحريك قفزة الدجاجة من المسار e إلى المسار n باستخدام cubic-bezier
  var a = $("#chicken_marker"), t = a[0], c = HOP_DURATION_MS / 1e3, l = !1;
  function r(){ l || (l = !0, positionChickenAt(n, !1), "function" == typeof i && i()) }
  setChickenAnim("hop"), showChickenMarker(), a.addClass("is_hopping"), positionChickenAt(e, !1),
  requestAnimationFrame(function(){ requestAnimationFrame(function(){
    if(t){
      var i = getLaneAnchorTop(n, "center");
      if(null !== i){
        if(t.style.transition = "none", "sidewalk" === e){ var a = getLaneAnchorTop(e, "center"); null !== a && (t.style.top = a + "px") }
        else { var l = getLaneAnchorTop(n, "bottom"); null !== l ? t.style.top = l + "px" : positionChickenAt(n, !1, "bottom") }
        t.offsetHeight, t.style.transition = "top " + c + "s cubic-bezier(0.34,1.1,0.64,1)",
        onTransitionEnd(t, "top", r, HOP_DURATION_MS + 80), t.style.top = i + "px";
      } else r();
    } else r();
  }) });
}

function scrollLaneIntoView(e, n, i){                // تمرير حاوية الطريق إلى المسار e (فوراً إذا كان i=true، أو بسلاسة 280ms)
  var a = ++chickenScrollSeq, t = $("#chicken_road"), c = t[0];
  function l(){ a === chickenScrollSeq && "function" == typeof n && n() }
  var r = getLaneScrollTarget(e);
  if(null !== r && c) return i ? (t.stop(!0), c.scrollTop = r, void l()) : void(Math.abs(c.scrollTop - r) < 6 ? l() : t.stop(!0).animate({ scrollTop: r }, 280, l));
  l();
}

function rectsOverlap(e, n){ return !(e.right < n.left || e.left > n.right || e.bottom < n.top || e.top > n.bottom) } // فحص تقاطع مستطيلين
function carStillOnLane(e, n){ return rectsOverlap(e[0].getBoundingClientRect(), n[0].getBoundingClientRect()) } // فحص هل السيارة لا تزال داخل المسار
function waitForLaneClear(e, n){                     // الانتظار حتى تخلو الحارة من السيارات العابرة قبل قفز الدجاجة
  if(e < 0 || e >= getLaneCount()) n();
  else {
    var i = getRoadScroll().find('.chicken_lane[data-lane="' + e + '"]');
    if(!i.hasClass("traffic_stopped") && laneHasTraffic(e)){
      var a = i.find(".lane_track"), t = a.find(".lane_car.dir_ltr");
      t.length && a.length ? function e(){ var i = !1; t.each(function(){ if(carStillOnLane($(this), a)) return i = !0, !1 }), i ? requestAnimationFrame(e) : n() }() : n();
    } else n();
  }
}

function playDeathAnimation(e, n, i){                // تشغيل مشهد موت الدجاجة وتثبيت سيارة الاصطدام
  null != i && (current_step = i);
  var a = getDeathLaneIndex(e, i);
  chickenAnimVisualStep = null, ensureChickenMarker();
  var t = $("#chicken_marker"), c = t[0],
      l = getRoadScroll().find('.chicken_lane[data-lane="' + a + '"]'),
      r = l.find(".lane_car.dir_ltr"), o = l.find(".lane_car.crash_car");
  if(r.length && o.length){                          // نقل صورة السيارة الصادمة إلى عنصر crash_car وإزالة المتحركة
    var s = r.first().find("img").attr("src");
    r.remove(), o.not(":first").remove(),
    (o = l.find(".lane_car.crash_car").first()).find("img").attr("src", s), o.removeAttr("style");
  }
  applyHopLaneUpdates(e, buildDeathReveal(e)), c && (c.style.transition = "none", c.style.left = ""),
  t.removeClass("is_hopping"), chickenLockedLane = a;
  var d = onceCallback(function(){ "function" == typeof n && n() });
  function h(){
    positionChickenAt(a, !1), applyHitOffsetToMarker(t), t.addClass("is_visible is_hit"),
    chickenDeathLane = null, chickenAnimHoldDone = !1, setChickenAnim("die"), // تشغيل أنيميشن الموت (5 إطارات)
    afterElapsed(5 * Math.round(1e3 / 12) + 120 + DEATH_HIT_HOLD_MS, d); // الانتظار ثم استدعاء نهاية الجولة
  }
  scrollLaneIntoView(a, function(){ requestAnimationFrame(function(){ requestAnimationFrame(h) }) }, !0);
}

function playHopAnimation(e, n, i, a){               // تنسيق القفزة الكاملة (إما نجاة أو اصطدام بسيارة)
  var t = null != a ? a : current_step, c = e, l = n && 1 == n[e]; // l = true تعني مسار موت
  if(invalidateChickenScroll(), invalidateChickenPosition(), l){ // حالة الخسارة (الاصطدام):
    var r = laneIndexFromStep(t), o = laneIndexFromStep(t - 1), s = $("#chicken_marker"), d = !1;
    function h(){
      if(!d){
        d = !0, current_step = t, chickenAnimVisualStep = null, chickenLockedLane = laneIndexFromStep(t);
        for(var n = getLaneCount(), a = 0; a < n; a++) updateLane(a, null);
        runDeathCarStrike(e, function(){ s.removeClass("is_hopping"), playDeathAnimation(e, i, t) }); // انطلاق سيارة الصدم ثم الموت
      }
    }
    return chickenDeathLane = e, chickenLockedLane = null, chickenAnimVisualStep = e,
           invalidateChickenPosition(), invalidateChickenScroll(), s.addClass("is_hopping"),
           stopLaneTrafficImmediate(e), applyHopLaneUpdates(e, null),
           void function(){
             function n(){ runChickenHopWalk(o, r, function(){ d || h() }) }
             showChickenMarker(), 0 === e ? n() : scrollLaneIntoView(r, n, !0),
             afterElapsed(DEATH_HOP_INTERRUPT_MS, h, function(){ return d }); // مقاطعة القفزة بعد 200ms لتصدمها السيارة
           }();
  }
  waitForLaneClear(c, function(){                    // حالة النجاة (العبور الآمن): انتظار خلو المسار
    var a = laneIndexFromStep(t), c = a, l = laneIndexFromStep(t - 1), r = $("#chicken_marker"), o = e >= HOP_PULL_AFTER_STEP, s = !1;
    function d(){
      s || (s = !0, current_step = t, chickenAnimVisualStep = null, chickenHopToLane = null, chickenLockedLane = a,
      invalidateChickenPosition(), invalidateChickenScroll(), r.removeClass("is_hopping"),
      $("#chicken_road").removeClass("is_hop_busy"), commitChickenLanding(a, !1), refreshAllLaneClasses(n),
      setChickenAnim("idle"), "function" == typeof i && i());
    }
    chickenLockedLane = null, chickenAnimVisualStep = e, chickenHopToLane = a,
    invalidateChickenPosition(), invalidateChickenScroll(), r.addClass("is_hopping"), applyHopLaneUpdates(e, n),
    o ? runChickenHopWalk(l, c, function(){ scrollLanePullDown(c, c, d) }) : // بعد الخطوة 3 يسحب الطريق للأسفل بعد القفزة
    0 === e ? runChickenHopWalk(l, c, d) :
    scrollLaneIntoView(c, function(){ runChickenHopWalk(l, c, d) }, !0);
  });
}

function calc_profit(){                              // حساب وعرض المضاعف الحالي والربح الصافي وربح الخطوة التالية
  var e = parseFloat($("#chicken_bet_amount").val());
  (isNaN(e) || e < MIN_BET_AMOUNT) && (e = MIN_BET_AMOUNT);
  var n = multForStep(current_difficulty, current_step), i = multForStep(current_difficulty, current_step + 1);
  $("#chicken_current_multiplier").val(formatMult(n)),
  $("#chicken_total_profit_label").text(((window.DROP_I18N && DROP_I18N["game.common.total_profit"]) || "Total Profit ({MULT})").replace("{MULT}", formatMult(n)));
  var a = e * n - e, t = e * i - e;
  $("#chicken_total_profit").val(a >= 0 ? a.toFixed(COIN.decimals) : "0"),
  game_active && current_step < (chicken_config[current_difficulty] || chicken_config.easy).lanes ? (
    $("#chicken_next_profit_label").text(((window.DROP_I18N && DROP_I18N["game.common.next_lane"]) || "Next Lane ({MULT})").replace("{MULT}", formatMult(i))),
    $("#chicken_next_lane_profit").val(t.toFixed(COIN.decimals))
  ) : (
    $("#chicken_next_profit_label").text(((window.DROP_I18N && DROP_I18N["game.common.next_lane"]) || "Next Lane ({MULT})").replace("{MULT}", "—")),
    $("#chicken_next_lane_profit").val("0.00000000")
  );
}

function setGameControlsActive(e){                   // تبديل حالة عناصر التحكم بين وضع اللعب (Cashout) ووضع البداية (Bet)
  game_active = e,
  e ? (chickenLockedLane = null, $("#chicken_bet_btn").hide(), $("#chicken_cashout_btn").show(),
       $("#chicken_bet_amount").prop("disabled", !0).parent().addClass("disabled"),
       $("#chicken_difficulty").prop("disabled", !0).parent().addClass("disabled"),
       $("#chicken_difficulty").parent().find(".nice-select").addClass("disabled"),
       $("#chicken_cashout_btn").prop("disabled", current_step <= 0)) :
      ($("#chicken_bet_btn").show(), $("#chicken_cashout_btn").hide(),
       $("#chicken_bet_amount").prop("disabled", !1).parent().removeClass("disabled"),
       $("#chicken_difficulty").prop("disabled", !1).parent().removeClass("disabled"),
       $("#chicken_difficulty").parent().find(".nice-select").removeClass("disabled"),
       chickenLockedLane = null, current_step = 0);
}

function showResult(e, n, i){                        // تشغيل صوت الفوز/الخسارة وإظهار بطاقة النتيجة لمدة 2.2 ثانية
  if(window.DropSounds){ if("win" === e) DropSounds.win(); else if("death" === e) DropSounds.lose() }
  var a = $(".chicken_road_wrap .game_result_wrap");
  a.removeClass("win lose"),
  "death" === e ? (a.addClass("lose"), a.find(".multiplier").hide().text(""), a.find(".win_amount").hide().text("")) :
                  (a.addClass("win"), a.find(".multiplier").show().text(formatMult(n)), a.find(".win_amount").show().text("+" + parseFloat(i).toFixed(COIN.decimals))),
  a.fadeIn(200), postbackViewUpdatedEvent(), afterElapsed(2200, function(){ a.fadeOut(300) });
}

function finishRound(e, n){                          // إنهاء الجولة وتحديث الرصيد والسجل والإحصائيات وإعادة الطريق للرصيف
  var i = e.deaths || null;
  setGameControlsActive(!1),
  void 0 !== n && n >= 0 && $(".chicken_road_wrap .game_result_wrap").hide(),
  void 0 !== e.balance && (user_balance = e.balance_no_dec, postbackBalanceUpdatedEvent(e.balance)),
  e.bet_data && postbackHistoryUpdatedEvent(e.bet_data),
  "function" == typeof recordLiveStatsBet && e.bet_data && recordLiveStatsBet(e.bet_data),
  i && void 0 !== n && n >= 0 ? (                    // في حالة الخسارة: إظهار مكان الموت لـ 2.8 ثانية ثم إعادة الدجاجة للرصيف
    renderRoad(buildDeathReveal(n)), postbackViewUpdatedEvent(), schedulePositionChicken(!1),
    afterElapsed(DEATH_RESET_PAUSE_MS, function(){ current_step = 0, renderRoad(null), scrollLaneIntoView("sidewalk", function(){ resetChickenToSidewalk() }) })
  ) : (                                              // في حالة الفوز/السحب: العودة مباشرة للرصيف
    renderRoad(null), postbackViewUpdatedEvent(), scrollLaneIntoView("sidewalk", function(){ schedulePositionChicken(!1), showChickenMarker(), setChickenAnim("idle") })
  ),
  calc_profit();
}

function set_bet_double_amount(){                    // مضاعفة مبلغ الرهان (2x) مع احترام الحد الأقصى ورصيد المستخدم
  if(!$("#chicken_bet_amount").prop("disabled")){
    var e = 2 * parseFloat($("#chicken_bet_amount").val());
    e > Math.min(MAX_BET_AMOUNT, user_balance) && (e = Math.min(MAX_BET_AMOUNT, user_balance)),
    $("#chicken_bet_amount").val(e.toFixed(COIN.decimals)), calc_profit();
  }
}
function set_bet_half_amount(){                      // تنصيف مبلغ الرهان (1/2) مع احترام الحد الأدنى
  if(!$("#chicken_bet_amount").prop("disabled")){
    var e = parseFloat($("#chicken_bet_amount").val()) / 2;
    (e < MIN_BET_AMOUNT || isNaN(e)) && (e = MIN_BET_AMOUNT),
    $("#chicken_bet_amount").val(e.toFixed(COIN.decimals)), calc_profit();
  }
}

function process_bet_game_chicken(){                 // بدء جولة جديدة وإرسال قيمة الرهان والصعوبة إلى process.php
  if(!chicken_busy){
    var e = parseFloat($("#chicken_bet_amount").val()), n = $("#chicken_difficulty").val();
    chicken_busy = 1, $("#chicken_bet_btn span").hide(), $("#chicken_bet_btn img").show(),
    $("#chicken_bet_btn").prop("disabled", !0), $(".chicken_road_wrap .game_result_wrap").hide(),
    $.ajax({
      url: window.PROCESS_URL || "/process.php", type: "POST", dataType: "json",
      data: "action=bet_game_chicken&bet_amount=" + e + "&difficulty=" + n,
      error: function(){ "function" == typeof showChickenError && showChickenError(null), chicken_busy = 0, $("#chicken_bet_btn img").hide(), $("#chicken_bet_btn span").show(), $("#chicken_bet_btn").prop("disabled", !1) },
      success: function(e){
        if(0 != e.ret) return current_difficulty = n, current_step = 0, setGameControlsActive(!0),
          user_balance = e.balance_no_dec, postbackBalanceUpdatedEvent(e.balance),
          invalidateChickenScroll(), invalidateChickenPosition(), renderRoad(), calc_profit(),
          void scrollLaneIntoView("sidewalk", function(){ resetChickenToSidewalk(), chicken_busy = 0, $("#chicken_bet_btn img").hide(), $("#chicken_bet_btn span").show(), $("#chicken_bet_btn").prop("disabled", !1) });
        "function" == typeof showChickenError && showChickenError(e.mes), chicken_busy = 0, $("#chicken_bet_btn img").hide(), $("#chicken_bet_btn span").show(), $("#chicken_bet_btn").prop("disabled", !1);
      }
    });
  }
}

function process_hop_game_chicken(e){                // تنفيذ خطوة القفز نحو المسار التالي وطلب النتيجة من الخادم
  if(!chicken_busy && game_active && !(current_step >= getLaneCount())){
    var n = current_step;
    if(void 0 === e || e === n){                     // التأكد أن النقر تم على المسار الصحيح التالي فقط
      chicken_busy = 1, $("#chicken_cashout_btn").prop("disabled", !0), $("#chicken_road").addClass("is_hop_busy"),
      stopLaneTrafficImmediate(current_step), setLaneHopLoading(n, !0), applyHopLaneUpdates(current_step, null);
      var i = current_step, a = i;
      waitForLaneClear(a, function(){
        $.ajax({
          url: window.PROCESS_URL || "/process.php", type: "POST", dataType: "json", data: "action=hop_game_chicken",
          success: function(e){
            "function" == typeof onChickenHopExtras && onChickenHopExtras(e);
            function n(e){ chicken_busy = 0, chickenHopToLane = null, chickenAnimVisualStep = null, $("#chicken_road").removeClass("is_hop_busy"), game_active && ($("#chicken_cashout_btn").prop("disabled", current_step <= 0), refreshAllLaneClasses(null)), e || settleChickenAfterHop() }
            if(setLaneHopLoading(a, !1), 0 == e.ret) "function" == typeof showChickenError && showChickenError(e.mes), n();
            else if("death" === e.type){             // في حالة الاصطدام والخسارة:
              var t = i, c = e.step;
              invalidateChickenScroll(), invalidateChickenPosition(),
              playHopAnimation(t, buildDeathReveal(t), function(){ try{ if(window.DropSounds) DropSounds.lose(); finishRound(e, t) } finally{ n(!0) } }, c);
            } else if("win" === e.type){             // في حالة الوصول لآخر مسار والفوز التلقائي:
              var l = i, r = e.step;
              invalidateChickenScroll(), invalidateChickenPosition(),
              playHopAnimation(l, null, function(){ showResult("win", e.multiplier, e.win_amount_no_dec), finishRound(e), n(!0) }, r);
            } else {                                 // في حالة النجاة والاستمرار للمسار التالي:
              var o = i, s = e.step;
              invalidateChickenScroll(), invalidateChickenPosition(),
              playHopAnimation(o, null, function(){ calc_profit(), n(!0) }, s);
            }
          },
          error: function(){ setLaneHopLoading(a, !1), chicken_busy = 0, $("#chicken_road").removeClass("is_hop_busy"), game_active && ($("#chicken_cashout_btn").prop("disabled", current_step <= 0), refreshAllLaneClasses(null)) }
        });
      });
    }
  }
}

function process_cashout_game_chicken(){             // سحب الأرباح الحالية وإنهاء الجولة بنجاح
  chicken_busy || current_step <= 0 || (
    chicken_busy = 1, $("#chicken_cashout_btn span").hide(), $("#chicken_cashout_btn img").show(), $("#chicken_cashout_btn").prop("disabled", !0),
    $.ajax({
      url: window.PROCESS_URL || "/process.php", type: "POST", dataType: "json", data: "action=cashout_game_chicken",
      success: function(e){
        0 != e.ret ? (showResult("win", e.multiplier, e.win_amount_no_dec), finishRound(e), "function" == typeof setChickenBoostBadge && setChickenBoostBadge(!1)) : ("function" == typeof showChickenError && showChickenError(e.mes)),
        chicken_busy = 0, $("#chicken_cashout_btn img").hide(), $("#chicken_cashout_btn span").show(), $("#chicken_cashout_btn").prop("disabled", !1);
      },
      error: function(){ "function" == typeof showChickenError && showChickenError(null), chicken_busy = 0, $("#chicken_cashout_btn img").hide(), $("#chicken_cashout_btn span").show(), $("#chicken_cashout_btn").prop("disabled", !1) }
    })
  );
}

function blockChickenRoadUserScroll(){               // منع المستخدم من تمرير منطقة الطريق يدوياً بعجلة الماوس أو اللمس
  var e = document.getElementById("chicken_road");
  e && !e._chickenUserScrollBlocked && (e._chickenUserScrollBlocked = !0,
    e.addEventListener("wheel", function(e){ e.preventDefault() }, { passive: !1 }),
    e.addEventListener("touchmove", function(e){ e.preventDefault() }, { passive: !1 }));
}

function load_existing_state(){                      // استعادة حالة جولة مفتوحة مسبقاً عند تحديث الصفحة (من CHICKEN_INITIAL_STATE)
  return new Promise(function(e){
    var n = window.CHICKEN_INITIAL_STATE || null;
    if(n){
      if(current_difficulty = n.difficulty, current_step = parseInt(n.step, 10) || 0, $("#chicken_difficulty").val(current_difficulty), $.fn && $.fn.niceSelect)
        try{ $("#chicken_difficulty").niceSelect("update") } catch(i){}
      setGameControlsActive(!0);
    }
    e(n);
  });
}

$(document).ready(function(){                        // التهيئة عند جاهزية الصفحة:
  var e = setInterval(function(){                    // انتظار تحميل ثوابت الرهان لضبط الحد الأدنى في حقل الإدخال
    CONST_LOADED && (window.CHICKEN_INITIAL_STATE || ($("#chicken_bet_amount").val(MIN_BET_AMOUNT.toFixed(BET_DECIMAL_SCALE)), $("#chicken_bet_amount").trigger("change")), clearInterval(e));
  }, 100);
  blockChickenRoadUserScroll(),                      // تفعيل منع التمرير اليدوي
  load_existing_state().then(function(){             // تحميل الحالة المبدئية ثم رسم الطريق وتموضع الدجاجة
    renderRoad(), calc_profit(),
    scrollLaneIntoView(laneIndexFromStep(game_active ? current_step : 0), function(){ schedulePositionChicken(!1), showChickenMarker(), setChickenAnim("idle") }, !0);
  }),
  $(window).on("resize", function(){ null !== chickenLockedLane ? positionChickenAt(chickenLockedLane, !1) : schedulePositionChicken(!1) }), // إعادة ضبط موقع الدجاجة عند تغيير حجم النافذة
  $("#chicken_bet_double").click(set_bet_double_amount), // ربط زر مضاعفة الرهان (2x)
  $("#chicken_bet_half").click(set_bet_half_amount),     // ربط زر تنصيف الرهان (1/2)
  $("#chicken_bet_amount").on("keyup change", calc_profit), // تحديث الأرباح المتوقعة عند تغيير قيمة الرهان
  $("#chicken_difficulty").on("change", function(){      // عند تغيير الصعوبة (خارج اللعب): إعادة رسم المسارات بالمضاعفات الجديدة
    current_difficulty = $(this).val(), game_active || (current_step = 0, renderRoad(), calc_profit(), scrollLaneIntoView("sidewalk", function(){ schedulePositionChicken(!1), showChickenMarker(), setChickenAnim("idle") }));
  }),
  $("#chicken_bet_btn").click(process_bet_game_chicken),     // ربط زر بدء الرهان
  $("#chicken_cashout_btn").click(process_cashout_game_chicken), // ربط زر سحب الأرباح
  $("#chicken_road").on("click", ".chicken_lane.is_next .lane_track", function(e){ // ربط النقر على المسار التالي لتنفيذ القفزة
    if(game_active && !chicken_busy){
      var n = parseInt($(this).closest(".chicken_lane").attr("data-lane"), 10);
      isNaN(n) || process_hop_game_chicken(n);
    }
  });
});

