# من الكاميرا لأقصر طريق

في صورة فيها هدف أحمر وشبكة مربّعات. بدنا نعرف وين الهدف، ونقارن بين روبوت بقدر يتحرّك بأربع اتجاهات وروبوت بقدر يمشي قطري كمان.

١. نزّل [N7.ipynb](N7.ipynb) من زر **Download raw file** أو استعمل النسخة اللي فكّيت ضغطها.

٢. افتح [Google Colab](https://colab.research.google.com/) واختار **File → Upload notebook** وارفع الملف. الصورة موجودة جوّاته.

٣. شغّل الخلايا بالترتيب باستخدام **Shift + Enter**. راقب القناع اللي عمله OpenCV، وبعدها شوف المسارين اللي حسبهم A*.

٤. في آخر تجربة، غيّرنا الهدف من `(5,5)` إلى `(5,0)`. توقّع قديش رح يختصر المسار القطري قبل ما تشغّل الخلية.

<details>
<summary>قارن النتيجة</summary>

على شبكة فاضية طول ضلع المربّع فيها متر، الطريق الأول للهدف (5,5) طوله ١٠ أمتار. لما نسمح بالحركة القطرية بصير تقريباً ٧٫٠٧ متر. يعني وفّرنا ٢٩٫٣٪ من المسافة. أمّا للهدف (5,0) فالمسارين طولهم ٥ أمتار.

</details>

## سؤال للمساعد البرمجي

انسخ دالّة `route` مع تعريف `get_motion_model` من الدفتر واسأل المساعد، وبعدين شغّل الاختبار عشان تتأكد من الجواب.

> Using only the supplied functions, explain how the planner chooses its allowed moves. Predict both path lengths for a target at (3, 4) on an empty grid with one-metre cells. Show an assertion that checks each prediction without changing the start or the target.

الدفتر فيه كود من [PythonRobotics](https://github.com/AtsushiSakai/PythonRobotics) وبيستخدم [OpenCV](https://github.com/opencv/opencv) و[SymPy](https://github.com/sympy/sympy). نص رخصة MIT ومصدر كود التخطيط موجودين بآخر الدفتر.
