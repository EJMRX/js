var QRCode;                                          // التصريح عن المتغير العام للمكتبة
!function(){                                         // دالة فورية IIFE لعزل المتغيرات الداخلية

  function a(a){                                     // كلاس لتمثيل النص المُدخل وتحويله إلى بايتات UTF-8:
    this.mode = c.MODE_8BIT_BYTE,                    // ضبط وضع الترميز على 8-بت بايت (يدعم كل الحروف واللغات)
    this.data = a,                                   // حفظ النص الأصلي
    this.parsedData = [];                            // مصفوفة لتخزين البايتات بعد تحويل UTF-8
    for(var b=[], d=0, e=this.data.length; e>d; d++){ // المرور على كل حرف في النص
      var f = this.data.charCodeAt(d);               // قراءة رمز Unicode للحرف
      f > 65536 ? (                                  // إذا تطلب الحرف 4 بايتات في UTF-8:
        b[0] = 240 | (1835008 & f) >>> 18,
        b[1] = 128 | (258048 & f) >>> 12,
        b[2] = 128 | (4032 & f) >>> 6,
        b[3] = 128 | 63 & f
      ) : f > 2048 ? (                               // إذا تطلب الحرف 3 بايتات (مثل العربية أو الرموز):
        b[0] = 224 | (61440 & f) >>> 12,
        b[1] = 128 | (4032 & f) >>> 6,
        b[2] = 128 | 63 & f
      ) : f > 128 ? (                                // إذا تطلب الحرف بايتين:
        b[0] = 192 | (1984 & f) >>> 6,
        b[1] = 128 | 63 & f
      ) : b[0] = f,                                  // إذا كان ASCII عادياً (بايت واحد)
      this.parsedData = this.parsedData.concat(b);   // إضافة بايتات الحرف للمصفوفة
    }
    this.parsedData.length != this.data.length && (  // إذا تغير الطول (أي وُجدت أحرف غير إنجليزية):
      this.parsedData.unshift(191),                  // إضافة علامة UTF-8 BOM (EF BB BF) في البداية
      this.parsedData.unshift(187),                  // لكي تتعرف قارئات QR على الترميز كـ UTF-8
      this.parsedData.unshift(239)
    );
  }

  a.prototype = {
    getLength: function(){ return this.parsedData.length }, // إرجاع عدد البايتات الفعلي
    write: function(a){                              // كتابة كل بايت (8 بت) داخل مخزن البتات BitBuffer
      for(var b=0, c=this.parsedData.length; c>b; b++) a.put(this.parsedData[b], 8);
    }
  };
function b(a, b){                                  // المُنشئ الأساسي لمصفوفة الـ QR:
    this.typeNumber = a,                             // رقم الإصدار (من 1 إلى 40؛ يحدد حجم المصفوفة)
    this.errorCorrectLevel = b,                      // مستوى تصحيح الأخطاء (L, M, Q, H)
    this.modules = null,                             // مصفوفة المربعات ثنائية الأبعاد (أسود=true / أبيض=false)
    this.moduleCount = 0,                            // طول ضلع المصفوفة (عدد المربعات في الصف/العمود)
    this.dataCache = null,                           // تخزين مؤقت لبيانات البتات المشفرة
    this.dataList = [];                              // قائمة النصوص المضافة
  }

  function i(a, b){                                  // كلاس كثيرات الحدود (Polynomial) لحسابات تصحيح الأخطاء:
    if(void 0 == a.length) throw new Error(a.length + "/" + b); // التحقق من صحة المصفوفة
    for(var c=0; c<a.length && 0 == a[c];) c++;      // تجاهل الأصفار البادئة
    this.num = new Array(a.length - c + b);          // إنشاء مصفوفة المعاملات بحجم الإزاحة b
    for(var d=0; d<a.length - c; d++) this.num[d] = a[d + c]; // نسخ المعاملات
  }

  function j(a, b){ this.totalCount=a, this.dataCount=b } // كلاس يمثل كتلة Reed-Solomon (إجمالي البايتات وبايتات البيانات)
  function k(){ this.buffer=[], this.length=0 }      // كلاس BitBuffer لتخزين البتات متتالية

  function m(){ return "undefined" != typeof CanvasRenderingContext2D } // فحص دعم المتصفح للرسم عبر Canvas 2D

  function n(){                                      // فحص إن كان المتصفح Android واستخراج رقم إصداره (لمعالجة عيوب Android القديم)
    var a=!1, b=navigator.userAgent;
    return /android/i.test(b) && (a=!0, aMat=b.toString().match(/android ([0-9]\.[0-9])/i), aMat && aMat[1] && (a=parseFloat(aMat[1]))), a;
  }

  function r(a, b){                                  // حساب أقل إصدار QR (1..40) يتسع لطول النص a مع مستوى التصحيح b
    for(var c=1, e=s(a), f=0, g=l.length; g>=f; f++){
      var h = 0;
      switch(b){
        case d.L: h = l[f][0]; break;                // السعة عند مستوى L (7%)
        case d.M: h = l[f][1]; break;                // السعة عند مستوى M (15%)
        case d.Q: h = l[f][2]; break;                // السعة عند مستوى Q (25%)
        case d.H: h = l[f][3];                       // السعة عند مستوى H (30%)
      }
      if(h >= e) break;                              // التوقف عند أول إصدار يتسع للبيانات
      c++;
    }
    if(c > l.length) throw new Error("Too long data"); // رمي خطأ إذا كان النص أطول من أقصى سعة للـ QR
    return c;
  }

  function s(a){                                     // حساب الطول التقريبي للنص بالبايتات (مع احتساب 3 بايتات BOM لـ UTF-8)
    var b = encodeURI(a).toString().replace(/\%[0-9a-fA-F]{2}/g, "a");
    return b.length + (b.length != a ? 3 : 0);
  }
b.prototype = {
    addData: function(b){ var c = new a(b); this.dataList.push(c), this.dataCache = null }, // إضافة نص جديد وتصفير الكاش
    isDark: function(a, b){                          // إرجاع هل المربع (a, b) داكن (true) أم فاتح (false)
      if(0>a || this.moduleCount<=a || 0>b || this.moduleCount<=b) throw new Error(a + "," + b);
      return this.modules[a][b];
    },
    getModuleCount: function(){ return this.moduleCount }, // إرجاع حجم المصفوفة
    make: function(){ this.makeImpl(!1, this.getBestMaskPattern()) }, // توليد الرمز بأفضل قناع تشويش

    makeImpl: function(a, c){                        // بناء المصفوفة بالكامل (a=true أثناء اختبار الأقنعة فقط):
      this.moduleCount = 4 * this.typeNumber + 17,   // معادلة حجم مصفوفة QR القياسية (مثلاً Version 1 = 21×21)
      this.modules = new Array(this.moduleCount);
      for(var d=0; d<this.moduleCount; d++){         // تهيئة المصفوفة الثنائية بقيم null
        this.modules[d] = new Array(this.moduleCount);
        for(var e=0; e<this.moduleCount; e++) this.modules[d][e] = null;
      }
      this.setupPositionProbePattern(0, 0),          // رسم مربع البحث في الزاوية العلوية اليسرى
      this.setupPositionProbePattern(this.moduleCount-7, 0), // رسم مربع البحث في الزاوية السفلية اليسرى
      this.setupPositionProbePattern(0, this.moduleCount-7), // رسم مربع البحث في الزاوية العلوية اليمنى
      this.setupPositionAdjustPattern(),             // رسم مربعات المحاذاة الصغيرة (للإصدار 2 فأعلى)
      this.setupTimingPattern(),                     // رسم خطوط التوقيت المتقطعة (الصف 6 والعمود 6)
      this.setupTypeInfo(a, c),                      // كتابة معلومات التنسيق (مستوى التصحيح + رقم القناع)
      this.typeNumber >= 7 && this.setupTypeNumber(a), // كتابة رقم الإصدار (BCH) إذا كان الإصدار >= 7
      null == this.dataCache && (this.dataCache = b.createData(this.typeNumber, this.errorCorrectLevel, this.dataList)), // تشفير البيانات وبايتات RS
      this.mapData(this.dataCache, c);               // توزيع البتات على المربعات الفارغة وتطبيق القناع c
    },

    setupPositionProbePattern: function(a, b){       // رسم مربع 7×7 المحاط بإطار أبيض (فاصل 1 بكسل)
      for(var c=-1; 7>=c; c++) if(!(-1>=a+c || this.moduleCount<=a+c))
        for(var d=-1; 7>=d; d++) -1>=b+d || this.moduleCount<=b+d || (
          this.modules[a+c][b+d] = c>=0&&6>=c&&(0==d||6==d) || d>=0&&6>=d&&(0==c||6==c) || c>=2&&4>=c&&d>=2&&4>=d ? !0 : !1
        );
    },

    getBestMaskPattern: function(){                  // تجربة الأقنعة الـ 8 واختيار الأقل نقاط عقوبة (أفضل تباين للقراءة)
      for(var a=0, b=0, c=0; 8>c; c++){
        this.makeImpl(!0, c);
        var d = f.getLostPoint(this);
        (0 == c || a > d) && (a = d, b = c);
      }
      return b;
    },

    createMovieClip: function(a, b, c){ ... },       // دالة قديمة لرسم الرمز في Flash MovieClip (غير مستخدمة بالمتصفح الحديث)
    setupTimingPattern: function(){                  // ملء العمود 6 والصف 6 بنمط متناوب (أسود/أبيض) للمحاذاة
      for(var a=8; a<this.moduleCount-8; a++) null==this.modules[a][6] && (this.modules[a][6] = 0==a%2);
      for(var b=8; b<this.moduleCount-8; b++) null==this.modules[6][b] && (this.modules[6][b] = 0==b%2);
    },
    setupPositionAdjustPattern: function(){          // رسم مربعات المحاذاة 5×5 عند الإحداثيات المحددة في الجدول
      for(var a=f.getPatternPosition(this.typeNumber), b=0; b<a.length; b++)
        for(var c=0; c<a.length; c++){
          var d=a[b], e=a[c];
          if(null == this.modules[d][e])
            for(var g=-2; 2>=g; g++) for(var h=-2; 2>=h; h++)
              this.modules[d+g][e+h] = -2==g||2==g||-2==h||2==h||0==g&&0==h ? !0 : !1;
        }
    },
    setupTypeNumber: function(a){ ... },             // ترميز رقم الإصدار في موضعين (18 بت BCH) للإصدارات >= 7
    setupTypeInfo: function(a, b){ ... },            // ترميز مستوى الخطأ والقناع في موضعين (15 بت BCH) + النقطة الداكنة الثابتة
    mapData: function(a, b){                         // توزيع البتات بشكل متعرج (صعوداً وهبوطاً بعمودين كل مرة) مع عكس اللون حسب القناع
      for(var c=-1, d=this.moduleCount-1, e=7, g=0, h=this.moduleCount-1; h>0; h-=2)
        for(6 == h && h--;;){                        // تخطي العمود 6 المحجوز للتوقيت
          for(var i=0; 2>i; i++) if(null == this.modules[d][h-i]){
            var j = !1; g < a.length && (j = 1 == (1 & a[g] >>> e));
            var k = f.getMask(b, d, h-i); k && (j = !j);
            this.modules[d][h-i] = j, e--, -1 == e && (g++, e = 7);
          }
          if(d += c, 0>d || this.moduleCount<=d){ d -= c, c = -c; break } // عكس الاتجاه عند الوصول لأعلى أو أسفل المصفوفة
        }
    }
  };

  b.PAD0 = 236, b.PAD1 = 17;                         // بايتات الحشو القياسية في QR (0xEC و 0x11)
  b.createData = function(a, c, d){                  // تحويل البيانات لبتات + إضافة رمز الإنهاء + الحشو + استدعاء createBytes
    ...
    for(g.getLengthInBits()+4 <= 8*l && g.put(0,4); 0 != g.getLengthInBits()%8;) g.putBit(!1); // إنهاء ومحاذاة لحدود البايت
    for(;;){ if(g.getLengthInBits()>=8*l) break; if(g.put(b.PAD0,8), g.getLengthInBits()>=8*l) break; g.put(b.PAD1,8) } // تعبئة المساحة المتبقية
    return b.createBytes(g, e);
  };
  b.createBytes = function(a, b){                    // تقسيم البيانات إلى كتل Reed-Solomon، حساب بايتات تصحيح الأخطاء عبر i.mod، ثم دمجها بالتناوب (Interleaving)
    ... return s;
  };
for(var c={ MODE_NUMBER:1, MODE_ALPHA_NUM:2, MODE_8BIT_BYTE:4, MODE_KANJI:8 }, // ثوابت أوضاع الترميز
          d={ L:1, M:0, Q:3, H:2 },                  // ثوابت مستويات تصحيح الأخطاء
          e={ PATTERN000:0, ..., PATTERN111:7 },     // ثوابت الأقنعة الثمانية
          f={
            PATTERN_POSITION_TABLE: [[],[6,18],...,[6,30,58,86,114,142,170]], // مواضع مربعات المحاذاة لكل إصدار 1..40
            G15:1335, G18:7973, G15_MASK:21522,      // كثيرات الحدود المولدة لرموز BCH
            getBCHTypeInfo / getBCHTypeNumber / getBCHDigit, // حساب بتات تصحيح الخطأ لمعلومات النوع والإصدار
            getPatternPosition,                      // جلب إحداثيات المحاذاة
            getMask: function(a,b,c){ ... },         // المعادلات الرياضية الثمانية لأقنعة التشويش
            getErrorCorrectPolynomial,               // توليد كثيرة حدود Reed-Solomon
            getLengthInBits,                         // عدد بتات حقل الطول حسب وضع الترميز والإصدار
            getLostPoint: function(a){ ... }         // حساب نقاط العقوبة (تتابع 5+ مربعات، كتل 2×2، أنماط 1:1:3:1:1، وتوازن الأسود/الأبيض)
          },
          g={ glog, gexp, EXP_TABLE:new Array(256), LOG_TABLE:new Array(256) }, // جداول الأس واللوغاريتم في حقل GF(256)
          h=0; 8>h; h++) g.EXP_TABLE[h] = 1 << h;    // تعبئة أول 8 قيم لجدول الأس
  for(var h=8; 256>h; h++) g.EXP_TABLE[h] = g.EXP_TABLE[h-4] ^ g.EXP_TABLE[h-5] ^ g.EXP_TABLE[h-6] ^ g.EXP_TABLE[h-8]; // توليد باقي جدول GF(256)
  for(var h=0; 255>h; h++) g.LOG_TABLE[g.EXP_TABLE[h]] = h; // تعبئة جدول اللوغاريتم العكسي

  i.prototype = { get, getLength, multiply, mod };   // دوال ضرب وباقي قسمة كثيرات الحدود
  j.RS_BLOCK_TABLE = [ ... ];                        // جدول كتل RS (عدد الكتل، الإجمالي، البيانات) لكل إصدار × 4 مستويات
  j.getRSBlocks = ...; j.getRsBlockTable = ...;      // استخراج كتل Reed-Solomon المطلوبة
  k.prototype = { get, put, getLengthInBits, putBit }; // دوال القراءة والكتابة على مستوى البت الواحد

  var l = [[17,14,11,7], ..., [2953,2331,1663,1273]], // جدول السعة القصوى بالبايتات للإصدارات 1..40 (L, M, Q, H)
o = function(){                                    // محرك الرسم 1: SVG (يُستخدم فقط إذا كان المستند نفسه SVG)
    var a = function(a, b){ this._el=a, this._htOption=b };
    return a.prototype.draw = function(a){           // إنشاء عنصر <svg> ورسم قالب مربع <rect id="template"> وتكراره بـ <use> لكل خلية داكنة
      ...
    }, a.prototype.clear = function(){ ... }, a;
  }(),

  p = "svg" === document.documentElement.tagName.toLowerCase(), // التحقق إن كانت الصفحة الحالية مستند SVG

  q = p ? o : m() ? function(){                      // اختيار محرك الرسم: SVG إن كانت صفحة SVG، وإلا Canvas إذا كان مدعوماً، وإلا جدول HTML
    function a(){                                    // تحويل لوحة Canvas إلى صورة <img> PNG وإخفاء الـ Canvas
      this._elImage.src = this._elCanvas.toDataURL("image/png"),
      this._elImage.style.display = "block", this._elCanvas.style.display = "none";
    }
    function d(a, b){ ... }                          // اختبار دعم المتصفح لـ Data URI عبر صورة GIF صغيرة في Base64
    if(this._android && this._android <= 2.1){ ... } // تصحيح نسبة البكسلات devicePixelRatio في أندرويد 2.1 وما دون

    var e = function(a, b){                          // المُنشئ لمحرك Canvas: ينشئ عنصر <canvas> وعنصر <img> مخفي داخل العنصر الأب a
      this._bIsPainted=!1, this._android=n(), this._htOption=b,
      this._elCanvas=document.createElement("canvas"), this._elCanvas.width=b.width, this._elCanvas.height=b.height,
      a.appendChild(this._elCanvas), this._el=a, this._oContext=this._elCanvas.getContext("2d"),
      this._elImage=document.createElement("img"), this._elImage.style.display="none", this._el.appendChild(this._elImage),
      this._bSupportDataURI=null;
    };
    return e.prototype.draw = function(a){           // رسم المصفوفة على Canvas باستخدام fillRect و strokeRect لمنع ظهور خطوط فارغة بين المربعات
      ...
      this._bIsPainted = !0;
    },
    e.prototype.makeImage = function(){ this._bIsPainted && d.call(this, a) }, // تحويل الرسم لصورة عند تفعيل makeImage
    e.prototype.isPainted = function(){ return this._bIsPainted },
    e.prototype.clear = function(){ this._oContext.clearRect(0, 0, this._elCanvas.width, this._elCanvas.height), this._bIsPainted=!1 },
    e.prototype.round = function(a){ return a ? Math.floor(1e3*a)/1e3 : a },
    e;
  }() : function(){                                  // محرك الرسم 3 (البديل): بناء جدول HTML <table> بأبعاد وخلايا ملونة <td>
    var a = function(a, b){ this._el=a, this._htOption=b };
    return a.prototype.draw = function(a){ ... c.innerHTML = g.join(""); ... }, // إدراج الجدول وتوسيطه بالهامش
    a.prototype.clear = function(){ this._el.innerHTML = "" }, a;
  }();
QRCode = function(a, b){                           // الدالة المُنشئة العامة التي يستدعيها المطور: new QRCode(element, options)
    if(this._htOption = {                            // الإعدادات الافتراضية:
      width: 256, height: 256, typeNumber: 4,
      colorDark: "#000000", colorLight: "#ffffff", correctLevel: d.H
    }, "string" == typeof b && (b = { text: b }), b) // السماح بتمرير النص مباشرة بدل كائن الخيارات
      for(var c in b) this._htOption[c] = b[c];      // دمج الخيارات الممررة مع الافتراضية
    "string" == typeof a && (a = document.getElementById(a)), // قبول id نصي أو عنصر DOM مباشرة
    this._android = n(), this._el = a, this._oQRCode = null,
    this._oDrawing = new q(this._el, this._htOption), // تهيئة محرك الرسم المناسب للمتصفح
    this._htOption.text && this.makeCode(this._htOption.text); // توليد الرمز فوراً إذا تم تمرير نص
  },

  QRCode.prototype.makeCode = function(a){           // توليد ورسم رمز QR جديد للنص a
    this._oQRCode = new b(r(a, this._htOption.correctLevel), this._htOption.correctLevel), // تحديد أقل إصدار مناسب تلقائياً
    this._oQRCode.addData(a), this._oQRCode.make(),  // ترميز البيانات وحساب المصفوفة
    this._el.title = a,                              // وضع النص في خاصية title للعنصر
    this._oDrawing.draw(this._oQRCode),              // رسم الرمز
    this.makeImage();                                // تحويله لصورة PNG إن أمكن
  },

  QRCode.prototype.makeImage = function(){           // تحويل الـ Canvas إلى صورة (ما عدا Android < 3 لتفادي أخطاء قديمة)
    "function" == typeof this._oDrawing.makeImage && (!this._android || this._android >= 3) && this._oDrawing.makeImage();
  },

  QRCode.prototype.clear = function(){ this._oDrawing.clear() }, // مسح رمز الـ QR من العنصر
  QRCode.CorrectLevel = d;                           // إتاحة مستويات تصحيح الأخطاء خارجياً (QRCode.CorrectLevel.L/M/Q/H)
}();
