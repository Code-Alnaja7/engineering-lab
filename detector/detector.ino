// Code Alnaja7 | Learning project: a carbon monoxide detector with an Arduino Nano and an MQ-7.
// NOT a safety device. Every home needs a certified alarm.
//
// The sensor works in two turns (MQ-7 datasheet):
//   clean, 60 s, heater at 5 V    -> it burns off what it smelled before
//   sniff, 90 s, heater at 1.4 V  -> it feels carbon monoxide, and we read it at the end
#include <EEPROM.h>

const byte HEAT = 3, NOSE = A0, BUZZ = 5, RED = 6, GREEN = 7, BUTTON = 8;
const unsigned long SPEED = 1;          // 1 on the real board. 20 in the simulator, so it does not take all day
const unsigned long CLEAN = 60000 / SPEED, SNIFF = 90000 / SPEED;
const float ALARM = 3.5;                // alarm when the resistance is 3.5 times lower than in clean air (about 36 ppm by the datasheet)

float air = 0;                          // the sensor in clean air, learned with the button
float r = 0, co = 0;                    // its resistance now, and how many times lower than clean air
bool cleaning = true, broken = false, fresh = false, checked = false;
byte turns = 0, learning = 0;           // turns finished, turns left to learn
float sum = 0;
unsigned long turnStart = 0;

// The sensor's resistance, compared with the small resistor on its module
float nose() {
  long raw = 0;
  for (byte i = 0; i < 8; i++) raw += analogRead(NOSE);
  float v = max(raw, 1L) / 8.0 * 1.1 / 1023;
  return (4.6 - v) / v;
}

// With the heater off, the sensor's wire rises to 5 V. Pull it down, let go: if it stays down, a wire is loose
bool wired() {
  pinMode(NOSE, OUTPUT); digitalWrite(NOSE, LOW); delayMicroseconds(20);
  pinMode(NOSE, INPUT); delayMicroseconds(200);
  return analogRead(NOSE) > 900;
}

void lights() {
  unsigned long t = millis();
  bool on = false, beep = false;
  if (co >= ALARM) { t %= 5400; on = beep = t < 800 && t % 200 < 100; }   // 4 short beeps, a rest, again
  else if (broken) { on = true; beep = t % 30000 < 60; }                  // steady red, a chirp every 30 seconds
  digitalWrite(BUZZ, beep); digitalWrite(RED, on);
  bool ready = air > 0 && turns >= 2 && !learning;
  digitalWrite(GREEN, co < ALARM && !broken && (ready || t % 600 < 300)); // blinking = not ready yet
}

void selfTest() {
  digitalWrite(GREEN, LOW);
  for (byte i = 0; i < 4; i++) {
    digitalWrite(BUZZ, HIGH); digitalWrite(RED, HIGH); delay(100);
    digitalWrite(BUZZ, LOW);  digitalWrite(RED, LOW);  delay(100);
  }
}

// Short press: test the sound and the light. Hold 3 seconds: learn clean air
void button() {
  static unsigned long down = 0;
  static bool done = false;
  if (digitalRead(BUTTON) == HIGH) {
    if (down && !done && millis() - down > 40) selfTest();
    down = 0; done = false; return;
  }
  if (!down) down = millis();
  if (!done && millis() - down > 3000) {
    done = true; learning = 4; sum = 0; air = 0; co = 0;
    Serial.println(F("Learning clean air. Leave it in fresh air for 10 minutes."));
  }
}

void sniffed() {                        // the end of a sniffing turn
  if (turns < 250) turns++;
  if (learning && !broken) {
    if (r < 5) { broken = true; learning = 0; Serial.println(F("This is not clean air, or a wire is wrong.")); return; }
    if (learning < 4) sum += r;         // the first turn is only a warm-up
    if (--learning == 0) { air = sum / 3; EEPROM.put(0, air); Serial.println(F("Learned. Watching now.")); }
  }
  if (air > 0) co = air / r;
  Serial.print(F("sensor ")); Serial.print(r, 1);
  Serial.print(F("   x")); Serial.print(co, 1); Serial.print(F("   "));
  if (co >= ALARM)   Serial.println(F("CARBON MONOXIDE! GET OUT"));
  else if (broken)   Serial.println(F("CHECK THE WIRES"));
  else if (learning) Serial.println(F("learning"));
  else if (air <= 0) Serial.println(F("hold the button in clean air to teach it"));
  else               Serial.println(F("clean"));
}

void setup() {
  Serial.begin(9600);
  pinMode(HEAT, OUTPUT); pinMode(BUZZ, OUTPUT); pinMode(RED, OUTPUT); pinMode(GREEN, OUTPUT);
  pinMode(BUTTON, INPUT_PULLUP);
  analogReference(INTERNAL);            // read small voltages well: full scale is 1.1 V
  EEPROM.get(0, air);
  if (!(air >= 5 && air < 5000)) air = 0;   // nothing learned yet
  selfTest();
  Serial.println(F("Ready. New sensor? Leave it on for 48 hours, then hold the button for 3 seconds in clean air."));
  turnStart = millis();
}

void loop() {
  button();
  lights();
  unsigned long t = millis() - turnStart;
  if (cleaning) {
    digitalWrite(HEAT, HIGH);
    if (t >= CLEAN) { cleaning = false; r = 0; turnStart = millis(); }
    return;
  }
  // Heat follows the square of the voltage: on for 9 ms of every 100 ms gives the same heat as 1.4 V
  byte p = millis() % 100;
  digitalWrite(HEAT, p < 9);
  if (p < 5) fresh = checked = true;
  if (fresh && p >= 6 && p < 8) { fresh = false; float now = nose(); r = r ? .8 * r + .2 * now : now; }
  if (checked && p >= 50) { checked = false; broken = !wired(); }
  if (t >= SNIFF) { sniffed(); cleaning = true; turnStart = millis(); }
}
