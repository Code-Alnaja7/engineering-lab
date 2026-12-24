// Code Alnaja7 | Parking sensor | Arduino UNO simulation
// اضغط تشغيل، واضغط على الحساس الأزرق وغيّر المسافة
// Try 120, 60 and 15 cm. Above 150 cm the buzzer is silent.
#include <Wire.h>
#include <LiquidCrystal_I2C.h>
LiquidCrystal_I2C lcd(0x27, 16, 2);
const byte triggerPin = 9, echoPin = 10, buzzerPin = 8;
unsigned long lastBeep;
int lastCM = -2;
void setup() {
  pinMode(triggerPin, OUTPUT);
  digitalWrite(triggerPin, LOW);
  pinMode(echoPin, INPUT);
  pinMode(buzzerPin, OUTPUT);
  lcd.init();
  lcd.backlight();
  lcd.print("    DISTANCE");
}
void loop() {
  digitalWrite(triggerPin, HIGH);
  delayMicroseconds(10);
  digitalWrite(triggerPin, LOW);
  unsigned long echoUS = pulseIn(echoPin, HIGH, 30000UL);
  // Measured in this simulation: about 5847 us per metre round trip.
  // Distance = time x speed of sound / 2. Round to the nearest cm.
  const float soundCmPerUs = 0.0342f;
  int cm = echoUS ? int(echoUS * soundCmPerUs / 2.0f + 0.5f) : -1;
  if (cm != lastCM) {
    lcd.setCursor(0, 1);
    lcd.print("                ");
    lcd.setCursor(4, 1);
    if (cm < 0) lcd.print("No echo");
    else {
      lcd.print(cm);
      lcd.print(" cm");
    }
    lastCM = cm;
  }
  unsigned long now = millis();
  if (cm < 0 || cm > 150) noTone(buzzerPin);
  else {
    unsigned long gap = 95UL + 6UL * cm;
    if (now - lastBeep >= gap) {
      tone(buzzerPin, 977, 75);
      lastBeep = now;
    }
  }
  // Finish each 75 ms tone before timing the next echo.
  delay(80);
}
