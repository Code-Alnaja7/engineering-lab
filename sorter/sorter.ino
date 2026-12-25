// Code Alnaja7 | Color sorter | ESP32 DevKitC + TCS3200 + FC-51 + TB6612FNG + servo
// Boards package: "esp32 by Espressif Systems", version 3.0 or newer. No extra libraries.
// Open the Serial Monitor at 115200 and send one letter:
//   r g b  save the red / green / blue sample that is under the sensor
//   p      print what both sensors see now
//   1 2 3  turn the chute to the red / green / blue box
//   m      run the belt for two seconds
//   s      start sorting
//   x      stop
#include <Preferences.h>

// ---------- Pins ----------
const int colorS0 = 18, colorS1 = 19, colorS2 = 21, colorS3 = 22, colorOut = 23;
const int pieceSensor = 27;                         // FC-51 OUT is LOW when a piece is there
const int servoPin = 14;
const int motorPWM = 25, motorIN1 = 26, motorIN2 = 33, motorSTBY = 32;

// ---------- Change these for your own machine ----------
const int BELT_SPEED = 160;                         // 0 to 255
const int MOTOR_HZ = 1000;                          // the motor whines? try 20000
const int BOX_US[3] = {1200, 1500, 1800};           // servo pulse for the red, green, blue box
const unsigned long SETTLE_MS = 400;                // let the piece stop shaking
const unsigned long SERVO_MS = 600;                 // let the chute arrive
const unsigned long TRAVEL_MS = 2500;               // from the sensor to the box
const unsigned long STUCK_MS = 3000;                // still under the sensor after this? stop
const float MAX_DISTANCE = 0.12f;                   // further than this from every sample: unclear
const float MIN_GAP = 0.05f;                        // two samples almost as close: unclear
const float MIN_HZ = 100.0f;                        // less light than this: check the wiring

// Share of the light behind each filter. The three always add up to 1.
struct Color { float r, g, b; };

const char *NAMES[3] = {"red", "green", "blue"};
Preferences memory;
Color samples[3];                                   // kept after the power goes off
bool saved[3] = {false, false, false};
bool running = false;
int sorted[3] = {0, 0, 0};
volatile uint32_t pulses = 0;

void IRAM_ATTR onPulse() { pulses = pulses + 1; }

void belt(bool on) {
  digitalWrite(motorIN1, on ? HIGH : LOW);
  digitalWrite(motorIN2, LOW);
  ledcWrite(motorPWM, on ? BELT_SPEED : 0);
}

void chute(int box) {
  // One servo frame is 20000 us and 65536 steps.
  ledcWrite(servoPin, uint32_t(BOX_US[box]) * 65536UL / 20000UL);
}

// Counts the pulses for 50 ms. More light through the filter = more pulses.
float readFilter(int s2, int s3) {
  digitalWrite(colorS2, s2);
  digitalWrite(colorS3, s3);
  delay(10);
  pulses = 0;
  unsigned long start = micros();
  delay(50);
  uint32_t count = pulses;
  return count * 1000000.0f / (micros() - start);
}

Color readColor(bool show) {
  float r = readFilter(LOW, LOW);
  float g = readFilter(HIGH, HIGH);
  float b = readFilter(LOW, HIGH);
  float total = r + g + b;
  if (show) Serial.printf("R %.0f Hz | G %.0f Hz | B %.0f Hz\n", r, g, b);
  if (total < MIN_HZ) return {0, 0, 0};
  return {r / total, g / total, b / total};
}

float distance(Color a, Color b) {
  return fabsf(a.r - b.r) + fabsf(a.g - b.g) + fabsf(a.b - b.b);
}

// 0 red, 1 green, 2 blue, -1 unclear
int classify(Color c) {
  int best = -1;
  float first = 9, second = 9;
  for (int i = 0; i < 3; i++) {
    float d = distance(c, samples[i]);
    if (d < first) { second = first; first = d; best = i; }
    else if (d < second) second = d;
  }
  if (first > MAX_DISTANCE || second - first < MIN_GAP) return -1;
  return best;
}

void saveSample(int box) {
  Color sum = {0, 0, 0};
  for (int i = 0; i < 5; i++) {
    Color c = readColor(false);
    if (c.r + c.g + c.b == 0) { Serial.println("No pulses. Check the color sensor wiring."); return; }
    sum.r += c.r; sum.g += c.g; sum.b += c.b;
  }
  samples[box] = {sum.r / 5, sum.g / 5, sum.b / 5};
  saved[box] = true;
  memory.putBytes(NAMES[box], &samples[box], sizeof(Color));
  Serial.printf("Saved %s: R %.2f  G %.2f  B %.2f\n", NAMES[box], samples[box].r, samples[box].g, samples[box].b);
}

void stopSorting(const char *why) {
  belt(false);
  running = false;
  Serial.println(why);
}

void readCommand() {
  if (!Serial.available()) return;
  char c = Serial.read();
  if (c == 'x') { stopSorting("Stopped."); return; }
  if (running) return;                              // while sorting, only x works
  if (c == 'r') saveSample(0);
  else if (c == 'g') saveSample(1);
  else if (c == 'b') saveSample(2);
  else if (c >= '1' && c <= '3') { chute(c - '1'); Serial.printf("Chute: %s box\n", NAMES[c - '1']); }
  else if (c == 'm') { Serial.println("Belt test"); belt(true); delay(2000); belt(false); }
  else if (c == 'p') {
    Serial.println(digitalRead(pieceSensor) == LOW ? "Piece: yes" : "Piece: no");
    readColor(true);
  }
  else if (c == 's') {
    for (int i = 0; i < 3; i++)
      if (!saved[i]) { Serial.printf("Save the %s sample first.\n", NAMES[i]); return; }
    Serial.println("Sorting. Put one piece on the belt.");
    running = true;
    belt(true);
  }
}

// Waits, but still listens for x. Returns false if sorting was stopped.
bool waitRunning(unsigned long ms) {
  unsigned long start = millis();
  while (running && millis() - start < ms) { readCommand(); delay(5); }
  return running;
}

void sortPiece() {
  belt(false);
  if (!waitRunning(SETTLE_MS)) return;
  int box = classify(readColor(true));
  if (box < 0) { stopSorting("Not sure about this one. Take it out, then send s."); return; }
  Serial.printf("It is %s\n", NAMES[box]);
  chute(box);
  if (!waitRunning(SERVO_MS)) return;
  belt(true);
  unsigned long start = millis();
  while (digitalRead(pieceSensor) == LOW) {
    if (millis() - start > STUCK_MS) { stopSorting("Stuck. Unplug the motor power before you touch it."); return; }
    if (!waitRunning(10)) return;
  }
  // The chute must not move until this piece is in its box, so nothing else may arrive yet.
  start = millis();
  while (millis() - start < TRAVEL_MS) {
    if (millis() - start > 300 && digitalRead(pieceSensor) == LOW) {
      stopSorting("The next piece came too early. Clear the belt, then send s.");
      return;
    }
    if (!waitRunning(10)) return;
  }
  sorted[box]++;
  Serial.printf("Sorted: red %d, green %d, blue %d. Next piece.\n", sorted[0], sorted[1], sorted[2]);
}

void setup() {
  // Keep the motor driver asleep until every output is ready.
  pinMode(motorSTBY, OUTPUT);
  digitalWrite(motorSTBY, LOW);
  pinMode(motorIN1, OUTPUT);
  pinMode(motorIN2, OUTPUT);
  // Channels 0 and 2 use different timers, so the servo and the motor do not disturb each other.
  ledcAttachChannel(servoPin, 50, 16, 0);
  ledcAttachChannel(motorPWM, MOTOR_HZ, 8, 2);
  belt(false);
  chute(1);

  pinMode(colorS0, OUTPUT);
  pinMode(colorS1, OUTPUT);
  pinMode(colorS2, OUTPUT);
  pinMode(colorS3, OUTPUT);
  digitalWrite(colorS0, HIGH);                      // S0 high, S1 low: output scaled to 20%
  digitalWrite(colorS1, LOW);
  pinMode(colorOut, INPUT);
  attachInterrupt(digitalPinToInterrupt(colorOut), onPulse, RISING);
  pinMode(pieceSensor, INPUT_PULLUP);

  Serial.begin(115200);
  memory.begin("sorter", false);
  for (int i = 0; i < 3; i++)
    saved[i] = memory.getBytes(NAMES[i], &samples[i], sizeof(Color)) == sizeof(Color);

  digitalWrite(motorSTBY, HIGH);
  Serial.println("Ready. r g b = save samples, p = print, 1 2 3 = chute, m = belt, s = start, x = stop");
}

void loop() {
  readCommand();
  if (running && digitalRead(pieceSensor) == LOW) sortPiece();
  delay(5);                                         // a short rest also speeds up the simulation
}
