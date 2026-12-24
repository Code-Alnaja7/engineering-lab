# تلات AI بفريق واحد مع Hermes

<img src="images/team.jpg" width="520" alt="روبوت Hermes واقف ورا تلات روبوتات: ChatGPT وGemini وClaude">

أداة Hermes مجانية ومفتوحة المصدر من Nous Research. هي مش نموذج ذكاء اصطناعي جديد. بتعطيها المهمة مرّة وحدة، وهي بتوزّعها على ChatGPT وGemini وClaude وبترجّعلك النتيجة.

**قبل ما تبلّش**

- لابتوب عليه ويندوز ١١، إصدار 22H2 أو أحدث. عندك ماك أو ويندوز ١٠؟ شوف [أجهزة تانية](#أجهزة-تانية).
- حجم التنزيل حوالي 2.9 GB.
- الأداة نفسها ببلاش. الفريق بدّه رصيد، وبتدفع على قد ما بتستعمل.

كتبنا الخطوات من الصفحات الرسمية ومن أسماء الأزرار بكود البرنامج نفسه، بتاريخ 24-12-2026. البرنامج بيتحدّث بسرعة، فإذا طلع عندك إشي مختلف ابعتلنا صورة الشاشة وبنعدّل الدليل. صور البرنامج من حساب Nous Research الرسمي، وواجهتها بالإنجليزي.

## ١. نزّل البرنامج

افتح [صفحة Hermes Agent بمتجر مايكروسوفت](https://apps.microsoft.com/detail/9pmxk8czc7kr?gl=JO) واضغط «تثبيت». بتعرف إنه البرنامج الصح من شغلتين: الأيقونة بنت مرسومة بالأبيض والأسود، والناشر **Nous Research Inc.**

<img src="images/store.png" width="420" alt="صفحة Hermes Agent بمتجر مايكروسوفت، والناشر Nous Research Inc.">

**في مواقع مزيّفة باسم Hermes.** المصادر الرسمية هي [hermesagent.com](https://hermesagent.com/) و[nousresearch.com](https://nousresearch.com/) وحساب [NousResearch على GitHub](https://github.com/NousResearch).

## ٢. حوّله للعربي، وجرّبه ببلاش

البرنامج بياخد لغة الويندوز لحاله. إذا فتح بالإنجليزي، روح على **Settings → Appearance → Language** واختار «العربية».

<img src="images/language.png" width="640" alt="خانة اللغة بإعدادات Hermes">

بشاشة «اختر نموذجًا» (Choose a model) اضغط **«استخدام النموذج المجاني»** (Use free model). ممكن يطلب منك تعمل حساب مجاني. وبعدها اسأله أول سؤال:

> اشرحلي قانون أوم بمثال من البيت، وبعدها اسألني سؤال واحد تتأكّد إني فهمت.

إذا كتبلك إن النموذج المجاني غير متاح، كمّل على الخطوة ٣.

## ٣. وصّل التلاتة بمفتاح واحد

خدمة [OpenRouter](https://openrouter.ai/) بتفتحلك نماذج التلات شركات بحساب واحد. والأردن موجود بقائمة الدول المدعومة عند [OpenAI](https://developers.openai.com/api/docs/supported-countries) و[Google](https://ai.google.dev/gemini-api/docs/available-regions) و[Anthropic](https://www.anthropic.com/supported-countries).

١. اعمل حساب واشحن أقل رصيد. الخدمة بتاخد رسوم على الدفع بالبطاقة، يعني رصيد 5 دولار بيكلّفك 5.80. ولا تشحن أكثر من حاجتك، لأن الرصيد اللي ما بتستعمله ممكن ينتهي بعد سنة.

٢. من [صفحة المفاتيح](https://openrouter.ai/keys) اعمل مفتاح، و**حطّله حدّ صرف** من خانة Credit limit. انسخه فوراً، لأنه بيظهر مرّة وحدة.

٣. ارجع على Hermes وافتح **الإعدادات ← المزودون ← مفاتيح API** (Settings → Providers → API keys)، واختار OpenRouter، والصق المفتاح. بالشكل الجديد للبرنامج بتلاقيها جوّا «متقدم» أو «إعدادات الوكيل». وإذا ما لقيتها، اكتب API بخانة البحث اللي بالإعدادات.

<img src="images/agent-settings.png" width="480" alt="إعدادات الوكيل بالشكل الجديد: Model للنماذج، وProviders & Keys للمفاتيح">

٤. اختار نموذج للمدير نفسه. جرّب `openai/gpt-6-luna` لأنه رخيص.

**عندك اشتراك Claude Pro أو Google AI Pro؟** ما بيشتغل جوّا Hermes. الدفع على المفتاح لحاله.

## ٤. أعطي كل واحد وظيفته

١. افتح **الإعدادات ← النماذج ← الوكلاء الفرعيون** (Settings → Models → Subagents). بالشكل القديم اسم القائمة «النموذج» (Model).

٢. اضغط **«تثبيت الإضافة»** (Install plugin). اسم الإضافة Advanced Delegation وهي رسمية من Nous Research. إذا طلب إعادة تشغيل، وافق.

٣. اختار **«مسارات النماذج»** (Model routes)، واضغط **«إضافة مسار»** (Add route) تلات مرّات، وانسخ الجدول زي ما هو. المزوّد بكل سطر OpenRouter.

| الاسم (Name) | متى يُستخدم (When to use it) | النموذج (Model) |
| --- | --- | --- |
| `gemini` | Reads long lectures, PDFs, slides and videos. Writes summaries with page numbers. | `google/gemini-3.7-flash` |
| `chatgpt` | Explains hard ideas step by step and solves worked examples. | `openai/gpt-6-luna` |
| `claude` | Builds and tests files: quizzes, web pages and code. | `anthropic/claude-haiku-5.5` |

المدير بيقرأ الاسم والوصف بس، وعلى أساسهم بيختار مين يشتغل. عشان هيك الوصف مهم. بتفضّل تنسخ الإعدادات كملف؟ هي جاهزة في [team.yaml](team.yaml).

**ابدأ محادثة جديدة** بعد ما تخلّص، لأن التغيير ما بيوصل للمحادثات القديمة.

## ٥. ركّب مهارة «فريق الدراسة»

اكتب هاد الأمر بالمحادثة:

```text
/skills install Code-Alnaja7/engineering-lab/skills/study-team
```

البرنامج بيفحص الملف وبيسألك قبل ما يركّبه، لأنه من مصدر خارجي. اقرأ [ملف المهارة](../skills/study-team/SKILL.md) قبل ما توافق. هاي عادة منيحة مع أي مهارة بتنزّلها. وبعدها ابدأ محادثة جديدة.

## ٦. ارمي عليهم المحاضرة

اضغط + وأرفق ملف PDF أو Word أو PowerPoint، أو جرّب [محاضرتنا التجريبية](lecture-sample.md)، واكتب:

```text
/study-team جهّزني للامتحان من هاي المحاضرة
```

<img src="images/message.png" width="560" alt="خانة الرسالة بـ Hermes: علامة + للملفات، وزر Send للإرسال">

المهارة بتطلب من كل واحد ملف، وبتحطهم بمجلّد اسمه `study`: ملخّص من Gemini، وشرح من ChatGPT، وكويز تفاعلي من Claude.

إذا المحاضرة صور ممسوحة بالسكانر، البرنامج ما بيقرأها. بدها نسخة فيها نص.

## خلّي بالك

- البرنامج بيشتغل على لابتوبك وبيقدر ينفّذ أوامر. إذا طلعتلك «الموافقة مطلوبة» (Approval needed) وما فهمت الأمر، اضغط «رفض» (Reject) واسأله شو بيعمل.
- المفتاح زي بطاقة البنك. ما تبعته لحدا، ولا حتى إلنا.
- المحاضرة بتنبعت لسيرفرات الشركات. لا ترفع ملفات فيها معلومات خاصة.
- النماذج بتغلط. قارن الملخّص والكويز بالمحاضرة، واتأكّد من قوانين جامعتك قبل ما تستعملها بواجب عليه علامة.

## قديش بيكلّف؟

الأسعار على OpenRouter بتاريخ 24-12-2026، بالدولار لكل مليون توكن. راجعها من [صفحة النماذج](https://openrouter.ai/models) لأنها بتتغيّر.

| النموذج | القراءة | الكتابة |
| --- | --- | --- |
| `google/gemini-3.7-flash` | 0.75 | 3.75 |
| `openai/gpt-6-luna` | 0.10 | 0.50 |
| `anthropic/claude-haiku-5.5` | 0.10 | 0.50 |

ما بدك تدفع؟ في على OpenRouter [نماذج مجانية](https://openrouter.ai/models?max_price=0) حدّها 50 طلب باليوم، بس مش النماذج اللي بالجدول.

بدك جودة أعلى بالبرمجة؟ غيّر نموذج Claude إلى `anthropic/claude-sonnet-5.6`، وسعره 2 للقراءة و10 للكتابة.

## أجهزة تانية

- ماك بمعالج Apple Silicon ونظام macOS 13 أو أحدث: نزّل النسخة من [hermesagent.com](https://hermesagent.com/).
- ويندوز ١٠: افتح PowerShell واكتب `iex (irm https://hermesagent.com/install.ps1)`.
- موبايل: [تطبيق Hermes](https://hermesagent.com/mobile).

## المصادر

[المواقع الرسمية وتحذير المواقع المزيّفة](https://hermesagent.com/docs/getting-started/official-domains) · [توزيع المهام](https://hermesagent.com/docs/user-guide/features/delegation) · [المهارات](https://hermesagent.com/docs/user-guide/features/skills) · [أنواع الملفات](https://hermesagent.com/docs/user-guide/features/document-extraction) · [الاشتراكات والمفاتيح](https://hermesagent.com/docs/integrations/providers) · [رسوم OpenRouter](https://openrouter.ai/docs/faq) · [كود البرنامج](https://github.com/NousResearch/hermes-agent)

صور البرنامج من حساب Nous Research على GitHub، و[رخصتها MIT](images/LICENSE-Nous-Research.txt). صورة المتجر من صفحة Microsoft Store، ورسمة الروبوتات من عملنا. كود النجاح مش تابع لأي شركة من هدول. الدليل انكتب بمساعدة Claude، وهو واحد من التلاتة.
