# Ticketing System: Development Handover

> **Status of this document (reconciled 2026-12-05).** This is the later of the two reports (it covers deployment). It is kept as history. For the current, code-verified state read [`README.md`](README.md) in this folder.
> Some network addresses and cloud identifiers were replaced with `<placeholders>`; the unredacted original is kept outside the repository on the owner's machine.
>
> **Claims below that are now outdated or newly verified:**
>
> | Section | Original claim | Verified on 2026-12-05 |
> | --- | --- | --- |
> | 1.6, 4.6, 4.9 | `openapi.json` and the updated `README.md` are only proposed | Both are committed (`9e4cf8c`, `2e350b8`). The spec lives at `docs/openapi.json` |
> | 1.2, 1.5 | Contents of `253e45c` and the permanent healthcheck fix are unconfirmed | `docker-compose.prod.yml` has `start_period: 120s` and `retries: 20` |
> | 3, 5 | The pytest total is unknown (59 or 68) | 67 passed. One of the 68 definitions was a shadowed duplicate, removed in `ad96d0e` |
> | 4.8 | Unsure whether `NUM_PROXIES` reached `.env.prod.example` | The template has `NUM_PROXIES=1`. The value on the server is still unverified |
>
> Nothing about the remote server was re-verified during this reconciliation.


تاريخ التقرير: 5 ديسمبر 2026. المصدر: هذه المحادثة فقط (ما فحصته في المستودع، وما نفّذه المستخدم وأرسل ناتجه، وما لم يصلني ناتجه).

**مفتاح الحالة المستخدم في التقرير**

| الوسم | المعنى |
| --- | --- |
| **[مؤكد]** | نُفّذ ووصلني دليل (ناتج أمر، لقطة شاشة، أو فحصي للمستودع) |
| **[غير مؤكد]** | قيل إنه نُفّذ أو يُفترض أنه نُفّذ، ولم يصلني ناتجه |
| **[مقترح]** | اقتراح أو ملف كتبته ولم يثبت تطبيقه |

ملاحظة: أنا لا أستطيع الدفع إلى GitHub ولا الدخول إلى السيرفر. كل التطبيق نفّذه المستخدم.

---

## 1. Changes Implemented

### 1.1 حالة المستودع عند بداية التدقيق (فحصي، دون تشغيل الاختبارات)

آخر commit وقتها: `8f7a2e6`. **[مؤكد]** وجود:
- حماية الحجز: `select_for_update` في `events/services.py`، والقيدان `unique_active_booking_per_seat` و`unique_seat_label_per_event`.
- مهمة Celery beat `release_expired_holds`، وwebhook موقّع بـ HMAC مع جدول أحداث للـ idempotency.
- إعدادات الإنتاج: `SECRET_KEY` من البيئة (حد أدنى 32 حرفاً مع `DEBUG` False)، `ALLOWED_HOSTS` من البيئة، HSTS، Gunicorn.

**[مؤكد] غير موجود** وقتها: ملف `.github/workflows/` (رغم أن رسالة commit تقول إنها أضافت CI)، و`config/logs.py`، و`NUM_PROXIES`، وسكربتات النسخ والنشر.

### 1.2 ما أُضيف إلى المستودع (commits على `main`)

| Commit | الملفات / المحتوى | الحالة |
| --- | --- | --- |
| `c80a676` "Read client IP from X-Forwarded-For behind one proxy" | `NUM_PROXIES` في `REST_FRAMEWORK` داخل `config/settings.py` (القيمة من البيئة، الافتراضي 0)، و`tests/test_client_ip.py` (دالتا اختبار) | **[مؤكد]** رأيته على `origin/main` |
| `e0e8b79` "Add structured JSON logging, business event logs and log rotation" | `config/logs.py` (`JsonFormatter`, `PlainFormatter`)، قاموس `LOGGING` في `settings.py` (يتبدّل بـ `LOG_JSON` و`LOG_LEVEL`)، `tests/test_logging.py` (6 دوال)، 13 استدعاء logger في `events/` و`payments/`، وتدوير اللوجات في `docker-compose.prod.yml` | **[مؤكد]** |
| `253e45c` "Add backup, restore test, CI workflow and healthcheck fix" | `.github/workflows/ci.yml`، `scripts/backup.sh`، `scripts/restore_test.sh`، تعديل healthcheck قاعدة البيانات، وغالباً `.env.prod.example` | الـ commit **[مؤكد]** من قائمة تشغيلات CI. محتواه التفصيلي **[غير مؤكد]** |
| `6f980af` "Add deploy script with pre-deploy backup and automatic rollback" | `scripts/deploy.sh` | **[مؤكد]** |
| `45673ea` "Add server hardening script and Nginx reverse proxy config" | `scripts/server_setup.sh`، `deploy/nginx.conf` | **[مؤكد]** |
| `fdbd9f8` "Add CI-gated deploy workflow over SSH" | `.github/workflows/deploy.yml` | **[مؤكد]** ثم أُزيل |
| `cea9fa9` "Remove CI/CD deploy workflow, deploy manually with scripts/deploy.sh" | حذف `deploy.yml` | **[مؤكد]**، وهو الـ commit المنشور حالياً على السيرفر |

### 1.3 وظائف السكربتات (كما كتبتها وكما اختُبرت)

- **`backup.sh`**: `pg_dump -Fc` داخل حاوية `db`، يكتب إلى ملف `.tmp`، ويتحقق منه بـ `pg_restore --list` ثم يعيد تسميته، ويحذف ما أقدم من 14 يوماً (`KEEP_DAYS`)، والمجلد `~/backups/ticketing` (`BACKUP_DIR`).
- **`restore_test.sh`**: يستعيد آخر نسخة في قاعدة مؤقتة `restore_test`، يقارن عدد الجداول مع القاعدة الحية، ثم يحذفها.
- **`deploy.sh`**: يرفض العمل إذا غاب `.env.prod` أو وُجدت تعديلات محلية، ثم نسخ احتياطي، ثم `git merge --ff-only`، ثم `up -d --build --wait`، ثم فحص `/api/health/`، وعند الفشل يعيد الكود السابق.
- **`server_setup.sh`**: تحديث النظام، تثبيت ufw وfail2ban وunattended-upgrades وNginx وgit وDocker، مستخدم `deploy` في مجموعة docker بمفتاح SSH، تعطيل الباسورد ودخول root عبر ملف `00-hardening.conf`، ufw للمنافذ 22/80/443، وswap بحجم 2 GB.
- **`deploy/nginx.conf`**: proxy إلى `127.0.0.1:8000`، و`X-Forwarded-For` يُضبط على `$remote_addr`، و`X-Forwarded-Proto`.

### 1.4 ما نُفّذ على السيرفر (خارج المستودع)

| الإجراء | الحالة |
| --- | --- |
| إنشاء EC2: `ticketing-backend`، `<instance-id>`، `eu-north-1c`، النوع `t3.small` (من الجدول الذي لصقه المستخدم)، مفتاح `ticketing-aws` | **[مؤكد]** |
| تشغيل `server_setup.sh` بنجاح (ظهرت `DONE`، ufw فعّال، swap 2 GB، مستخدم `deploy`) | **[مؤكد]** من لقطة الشاشة |
| استنساخ المشروع في `/home/deploy/ticketing` وإنشاء `.env.prod` بأسرار عشوائية (`openssl rand`) | **[مؤكد]** أن الحاويات الخمس بدأت. وصحة `SECRET_KEY` مؤكدة بالضرورة لأن التطبيق يرفض التشغيل بأقل من 32 حرفاً. باقي الأسرار **[غير مؤكد]** (لم يصلني `grep -c CHANGE_ME` من السيرفر) |
| تشغيل الحاويات الخمس (web, worker, beat, db, redis)، كلها `Healthy`، و`curl 127.0.0.1:8000/api/health/` أعاد `{"status": "ok"}` | **[مؤكد]** |
| قواعد الـ security group `launch-wizard-2`: SSH من `<admin-ip>` (My IP)، HTTP وHTTPS من `0.0.0.0/0` (كانت قاعدة SSH فقط) | **[مؤكد]** من لقطة الشاشة، وبعدها عمل `curl` الخارجي على المنفذ 80 |
| حجز Elastic IP **`16.192.222.243`** وربطه بـ `ticketing-backend` | **[مؤكد]** (نجح SSH عبره) |
| تحديث `ALLOWED_HOSTS` إلى العنوان الجديد وإعادة تشغيل `web`، وتفعيل إعداد Nginx | **[مؤكد] ضمنياً**: `curl -i http://16.192.222.243/api/health/` أعاد `200` ورأس `Server: nginx/1.24.0`. أما ناتجا `env ok` و`nginx ok` فلم يصلاني |
| جدولة cron: `0 3 * * * cd ~/ticketing && ./scripts/backup.sh >> ~/backups.log 2>&1` | **[مؤكد]** من `crontab -l` |
| تشغيل `deploy.sh` على السيرفر | **[مؤكد]**: `==> Deployed cea9fa9902ec98a38dd8344e78027c25b99c0842d` |

### 1.5 مشاكل تم إصلاحها

| المشكلة | السبب | الإصلاح | الحالة |
| --- | --- | --- | --- |
| `docker compose -f docker-compose.prod.yml up -d` فشل على الجهاز المحلي: `container ticketing-db-1 is unhealthy` | بطء بدء Postgres على WSL، فانتهت مهلة الـ healthcheck قبل أن يصبح جاهزاً (بعد دقائق ظهر `healthy`) | تشغيل مؤقت بـ `--wait --wait-timeout 300` نجح. والإصلاح الدائم: `start_period: 120s` و`retries: 20` بأمر `sed` | الحل المؤقت **[مؤكد]**. التعديل الدائم **[غير مؤكد]** (لم أرَ `git diff`، ورسالة commit `253e45c` تذكر "healthcheck fix") |
| فشل SSH (`Permission denied (publickey)`) | استُخدم عنوان آخر (`<other-ip-1>`) غير عنوان السيرفر (`<other-ip-2>`)، إضافة إلى أخطاء في مسار المفتاح والـ terminal | استعمال `ticketing-aws.pem` والعنوان الصحيح | **[مؤكد]** أنه عمل لاحقاً. السبب الجذري الدقيق للفشل الأول **[غير محسوم]** |
| الموقع غير ظاهر من الخارج | لا توجد قاعدة HTTP/HTTPS في الـ security group، وNginx غير مفعّل | إضافة القاعدتين وتفعيل Nginx | **[مؤكد]** |
| تغيّر عنوان السيرفر عند إعادة التشغيل | العنوان العام العادي غير ثابت | Elastic IP | **[مؤكد]** |
| فشل workflow `Deploy` (رمز 255، وطبع `usage: ssh`) | `$USER_NAME@$HOST` فارغ، أي أن أسرار GitHub لم تُضف على الأرجح | حذف الـ workflow والنشر يدوياً | الحذف **[مؤكد]**. تشخيص السبب **[مرجّح]** ولم يُتحقق (لم تُعرض صفحة الأسرار) |

### 1.6 ملفات أنتجتها ولم يثبت تطبيقها

| الملف | ما فيه | الحالة |
| --- | --- | --- |
| `openapi.json` | 13 مساراً، ولّدته من الكود بـ drf-spectacular، ثم عدّلته **يدوياً** لإكمال 6 مسارات ناقصة (الحجز، الإلغاء، إنشاء المقاعد، بدء الدفع، الدفع، الـ webhook) وأضفت `servers` ووصف التوكن وقيود المقاعد | **[مقترح]**: لم يُؤكَّد وضعه في `docs/openapi.json` ولا دفعه |
| `README.md` محدّث | رابط Swagger، Nginx في المخطط، قسم السكربتات، الـ logging، قراءة IP، حدود معروفة جديدة | **[مقترح]** |
| `ticketing_handoff.md` و`handover.md` | ملفات نقل السياق للشات الجديد | **[مقترح]**. تنبيه: تذكر أن `.env.prod` على السيرفر فيه `NUM_PROXIES=1`، وهذا **[غير مؤكد]** |
| بوست LinkedIn (إنجليزي وعربي) | مسودة | **[مقترح]** ولم يُنشر على حد علمي |

---

## 2. Technical Decisions

| القرار | السبب | البدائل |
| --- | --- | --- |
| **تدوير اللوجات عبر Docker** (`json-file`، `max-size: 10m`، `max-file: 5` على 5 خدمات) والتطبيق يكتب على stdout | يعمل مع Gunicorn وCelery بلا إعداد إضافي ولا ملفات داخل الحاوية | ملفات لوج داخل التطبيق: لم تُناقش كبديل |
| **`NUM_PROXIES=1` مع Nginx يضبط `X-Forwarded-For` على `$remote_addr`** | حدود الطلبات (login وbooking) تعتمد على IP العميل. Nginx يتجاهل القيمة التي يرسلها العميل، فلا يمكنه انتحال عنوانه | ترك `NUM_PROXIES=0`: كان سيجعل كل المستخدمين يشتركون بعنوان الـ proxy نفسه |
| **نسخ احتياطي بصيغة custom ويُتحقق منه قبل الاحتفاظ به + اختبار استعادة** | "نسخة لم تُستعَد ليست نسخة". ملف `.tmp` ثم إعادة تسمية يمنع بقاء ملف ناقص | لم تُناقش بدائل. الحدّان في القسم 5 |
| **`deploy.sh`: `--ff-only` ونسخة قبل النشر وتراجع للكود فقط** | بساطة وأمان: لا merge تلقائي، ونسخة جاهزة قبل أي migration | تراجع تلقائي لقاعدة البيانات: لم يُعتمد، فتُستعاد النسخة يدوياً عند migration مدمّر |
| **تقوية السيرفر**: مستخدم `deploy` بلا باسورد وبلا `sudo`، و`ubuntu` للأعمال الإدارية، دخول بالمفتاح فقط | تقليل الصلاحيات: التشغيل والنشر لا يحتاجان sudo | **رفضت** إعطاء `deploy` باسورد وsudo لأنه يفتح ثغرة بلا فائدة |
| **تفعيل SSH لعنوان المستخدم فقط (My IP)** | تقليل سطح الهجوم | `0.0.0.0/0` كحل مؤقت إن تغيّر عنوانه (اقترحته احتياطاً ولم يُستخدم) |
| **النشر يدوياً بـ `deploy.sh`** بدل GitHub Actions | لا نشر متكرر، والـ workflow يحتاج 4 أسرار وفتح SSH لعناوين GitHub المتغيّرة | **رُفض حالياً**: النشر التلقائي مع فتح المنفذ 22 للجميع (لا أنصح به). الـ workflow (ssh عادي بلا action خارجي، مع known_hosts مثبت) أُزيل |
| **Elastic IP** | عنوان ثابت للـ ALLOWED_HOSTS وSSH | العنوان العادي (يتغير عند الإيقاف) |
| **النشر على IP بدون دومين وHTTP فقط** (قرار المستخدم: "ما عندي دومين") | لا دومين الآن | HTTPS مؤجل لحين وجود دومين |
| **`t3.small` (2 GB)** | Postgres وRedis وGunicorn وworker وbeat معاً ضيقة على 1 GB | `t3.micro` |
| **إنشاء الأسرار عشوائياً على السيرفر** (`openssl rand`) وعدم رفع `.env.prod` | القيم لا تظهر في المحادثة ولا في git | نسخ قيم الجهاز المحلي: رُفض |
| **`openapi.json` يُعدّل يدوياً** | المسارات الستة بلا serializer فلا يستطيع drf-spectacular وصفها، وتعديل الكود لم يكن مطلوباً | تعديل الكود بـ `@extend_schema`: لم يُناقش، وهو الحل الدائم (انظر القسم 4) |
| **أفضل مرفق لمن سيبني الفرونت: `openapi.json` + وصف للمتطلبات، وليس `handover.md`** | فيه كل المسارات والحقول بدقة | لا بديل مُقارَن |

لم يُتخذ بعد: نوع الفرونت. اقترحت React + Vite + Tailwind وتشغيله على `localhost:5173`، وهذا **[مقترح]** ولم يردّ المستخدم عليه.

---

## 3. Current Status

### هل طُبّقت التغييرات؟
نعم، ما في القسم 1.2 و1.4 **[مؤكد]** بالأدلة المذكورة. وما في 1.6 غير مؤكد التطبيق.

### هل اختُبرت؟ النتائج

| الاختبار | النتيجة |
| --- | --- |
| `backup.sh` على الجهاز المحلي | `OK ... (48K)` |
| `restore_test.sh` على الجهاز المحلي | `RESTORE OK: 15 tables` |
| `backup.sh` ثم `restore_test.sh` على السيرفر | `OK .../ticketing_20261130_083043.dump (48K)` ثم `RESTORE OK: 15 tables` |
| `curl -i http://16.192.222.243/api/health/` من جهاز المستخدم (30 نوفمبر، 08:50 GMT) | `200 OK`، `Server: nginx/1.24.0`، `{"status": "ok"}` |
| `deploy.sh` على السيرفر | اكتمل: `Deployed cea9fa9...` (تضمّن نسخة احتياطية وفحص الصحة) |
| CI على GitHub | **أخضر في التشغيلات الخمسة** (#1 إلى #5)، آخرها على `cea9fa9`، بأزمنة 46 إلى 59 ثانية |
| workflow `Deploy` | فشل بعد ثانيتين برمز 255، ثم حُذف |
| `POST /api/events/` من Swagger **بدون توكن** | `401` مع `Authentication credentials were not provided.` وهذا السلوك المتوقع |

**لم أشغّل `pytest` بنفسي.** عدد الاختبارات غير محسوم: README القديم يقول 59، وعددتُ في ملفات `tests/` الثلاثة عشر **68 دالة `def test_`** (دون ملفات `tests.py` داخل التطبيقات)، والرقم الذي يعطيه `pytest` لم يصلني. أرقام Locust (20 مقعداً، 100 مستخدم، 563 طلباً، 20 حجزاً بالضبط، صفر حجز مزدوج) وقياس الفهرس (0.66 ms مقابل 8.22 ms) موجودة في README من أعمال سابقة على جهاز المستخدم، **ولم أعد إنتاجها**، ولم تُقَس على السيرفر.

### هل بقيت مشاكل؟
- **سلسلة Swagger الكاملة لم تُؤكَّد**: لم يصلني ناتج التسجيل (`201`)، ولا أمر ترقية المستخدم إلى organizer (يجب أن يطبع `1`)، ولا تسجيل الدخول، ولا إنشاء فعالية أو مقاعد أو حجز.
- الموقع على **HTTP فقط**.
- **لا يوجد CORS**: لا `django-cors-headers` في `requirements.txt` ولا إعداد في `settings.py` (فحصت بـ grep)، فالفرونت من أصل آخر سيُرفض.
- البريد: `EMAIL_BACKEND` هو `console` في الإعدادات، فالرسائل تُطبع في لوج الـ worker ولا تُرسل.
- الدفع محاكاة، و`refund_required` لا تُعالج.

---

## 4. Pending Tasks

**قبل أي مستخدم حقيقي**
1. HTTPS: يحتاج دومين، ثم شهادة (Let's Encrypt)، ثم `USE_HTTPS=True` و`CSRF_TRUSTED_ORIGINS` في `.env.prod`.
2. تأمين `/admin/` (مفتوحة للإنترنت، وكلمة مرور قوية على الأقل).
3. نسخة احتياطية **خارج السيرفر** (النسخ الحالية على الجهاز نفسه).

**للفرونت**
4. إضافة CORS (`django-cors-headers` و`CORS_ALLOWED_ORIGINS`)، وهو غير منفّذ.
5. تحديد نوع الفرونت ومكان تشغيله (وهو ما لم يجب عنه المستخدم).
6. وضع `openapi.json` في المستودع. وإن تغيّر الـ API فيجب إعادة توليده، لأنه معدّل يدوياً ولم يُعدَّل الكود.

**للمتابعة والتحقق**
7. إكمال اختبار Swagger: تسجيل ثم ترقية organizer ثم login ثم Authorize (التوكن في ترويسة `Authorization: Bearer`، صالح 15 دقيقة) ثم فعالية (`201`) ثم مقاعد (`201`) ثم مستخدم attendee يحجز ثم إلغاء، ثم تجربة الدفع بالبطاقة `4242424242424242`.
8. **التحقق من `NUM_PROXIES` على السيرفر**: `grep NUM_PROXIES ~/ticketing/.env.prod`. يجب أن تكون `1`. إن كانت `0` فكل المستخدمين يتشاركون سلة حدود واحدة. ولم أتأكد أن تعديل `.env.prod.example` وصل إلى GitHub.
9. دفع `README.md` المحدّث (يحتوي رابطاً إلى `docs/openapi.json` ورابط Swagger بالـ IP، وعدد الاختبارات "أكثر من 60" ويلزم استبداله بالرقم الفعلي من `pytest`).
10. إعادة اختبار Locust على السيرفر وتحديث أرقام README (ما زال ينص على أنها لم تُعَد).
11. إضافة مقارنة عدد صفوف `bookings` إلى `restore_test.sh` (يقارن الجداول فقط).
12. تفعيل 2FA على GitHub (آخر موعد ذُكر كان 24 نوفمبر)، ولم أتحقق من حالة حسابه.
13. النشر التلقائي: مؤجل. يحتاج أسرار GitHub الأربعة (`SERVER_HOST`, `SERVER_USER`, `SSH_PRIVATE_KEY` لمفتاح مخصص لـ CI, `SSH_KNOWN_HOSTS`) وحلاً لمشكلة عناوين GitHub المتغيرة.
14. نشر منشور LinkedIn بعد استبدال `[GitHub link]`.

**اختياري لاحقاً**: SMTP حقيقي، معالجة الاسترداد، لوحة المنظّم والتقارير، إيميلات الإلغاء، المحفظة.

---

## 5. Important Notes

### تفاصيل تؤثر على التطوير
- **السيرفر**: `http://16.192.222.243`، منطقة `eu-north-1`، مستخدم `deploy` للمشروع (مسار `/home/deploy/ticketing`)، و`ubuntu` للأعمال الإدارية (sudo بلا باسورد). كلاهما بالمفتاح فقط. لا يوجد باسورد لأي منهما.
- **النشر**: `ssh -i ~/.ssh/ticketing-aws.pem deploy@16.192.222.243 "cd ~/ticketing && ./scripts/deploy.sh"`.
- **تراجع `deploy.sh` يعيد الكود فقط**: بعد migration يحذف أو يعيد تسمية أعمدة، تُستعاد النسخة الأخيرة يدوياً.
- **`restore_test.sh` يقارن عدد الجداول فقط** (15)، لا الصفوف. حجم النسخة 48K لأن القاعدة شبه فارغة.
- **حساب organizer لا يُنشأ بالتسجيل**: التسجيل ينشئ attendee دائماً، والترقية بأمر `manage.py shell` على السيرفر.
- **حدود الطلبات**: login بحد 10 في الدقيقة، وbooking بحد 30 في الدقيقة. التوكن: access 15 دقيقة، refresh يوم.
- **AWS**: الحساب على نظام الـ credits (حتى 200$ لمدة 6 أشهر، ويُغلق حساب الخطة المجانية عند الانتهاء، بحسب وثائق AWS التي بحثت فيها). العنوان العام وElastic IP يُحاسبان بالساعة. في الحساب instance آخر `<unrelated-instance>` لمشروع آخر، لا تلمسه. ولا تحذف (Terminate) السيرفر قبل نسخ النسخ الاحتياطية.
- **قاعدة SSH** مرتبطة بعنوان واحد (`<admin-ip>`). إن تغيّر عنوان المستخدم فسيعلق `ssh` (timeout) حتى تُحدَّث القاعدة إلى My IP.
- **عنوان `<other-ip-1>`** ظهر في محاولات المستخدم، وهو على الأرجح للـ instance الآخر. لم أتحقق.
- `NUM_PROXIES=1` يصحّ فقط خلف Nginx. بدون proxy يستطيع العميل انتحال عنوانه بترويسة `X-Forwarded-For`.

### أخطاء وتحذيرات يجب عدم تكرارها
- **الخلط بين الـ terminals** كان أكبر سبب لتعطيل العمل. الـ prompt الذي يبدأ بـ `<user>@<local-machine>` هو جهاز المستخدم (هنا `ssh` و`scp`). و`deploy@ip-...` أو `ubuntu@ip-...` هو داخل السيرفر (لا `ssh` ولا `scp`، لأن المفتاح غير موجود هناك). اذكر دائماً أين يُشغَّل كل أمر.
- **لا تكتب `<IP>` بأقواس** في bash (تُفسَّر تحويل مدخلات). اكتب العنوان الحقيقي.
- **لا تكتب `sudo` كمستخدم `deploy`**: لا يملك صلاحية، وسيطلب باسوردَ غير موجود.
- لا تُرفع `.env.prod` ولا ملف `.pem` إلى git أو المحادثة.
- **لا تفترض أن ملف الـ workflow موجود** لأن رسالة commit تقول ذلك: أول تدقيق كشف أن `ci.yml` لم يكن في المستودع.
- ملفات النقل السابقة (`ticketing_handoff.md` و`handover.md`) تضم بنوداً **[غير مؤكدة]** (`NUM_PROXIES=1` على السيرفر، عدد الاختبارات 68)، فاعتمد على هذا التقرير عند التعارض.
- المستخدم يفضّل ردوداً قصيرة وأمراً واحداً في كل مرة، وكتب بالعربية.
