// Code Alnaja7 | A pretend TCS3200 for the Wokwi simulation
// The numbers are examples, not measurements. A real sensor gives its own numbers.
#include "wokwi-api.h"
#include <stdlib.h>

typedef struct {
  pin_t oe, s0, s1, s2, s3, out;
  timer_t timer;
  uint32_t piece;
  uint32_t level;
} chip_t;

// Pulses per second at 20% scaling: red, green and blue filter
static const float HZ[4][3] = {
  {6200, 1900, 2300},   // red piece
  {2400, 4300, 2600},   // green piece
  {1700, 2700, 5600},   // blue piece
  {5200, 5100, 5300},   // white piece: no color wins
};

static void tick(void *data) {
  chip_t *chip = (chip_t *)data;
  uint32_t s0 = pin_read(chip->s0), s1 = pin_read(chip->s1);
  uint32_t s2 = pin_read(chip->s2), s3 = pin_read(chip->s3);
  if (pin_read(chip->oe) == HIGH || (s0 == LOW && s1 == LOW)) {   // output off or asleep
    pin_write(chip->out, LOW);
    timer_start(chip->timer, 1000, false);
    return;
  }
  uint32_t piece = attr_read(chip->piece);
  if (piece < 1) piece = 1;
  if (piece > 4) piece = 4;
  const float *c = HZ[piece - 1];
  float hz = s2 == LOW ? (s3 == LOW ? c[0] : c[2]) : (s3 == HIGH ? c[1] : c[0] + c[1] + c[2]);
  if (s0 == LOW) hz *= 0.1f;                      // 2%
  else if (s1 == HIGH) hz *= 5.0f;                // 100%
  hz *= 0.98f + 0.04f * (rand() % 101) / 100.0f;  // a little noise, like a real reading
  chip->level = !chip->level;
  pin_write(chip->out, chip->level ? HIGH : LOW);
  timer_start(chip->timer, (uint32_t)(500000.0f / hz), false);    // half a pulse
}

void chip_init() {
  chip_t *chip = malloc(sizeof(chip_t));
  chip->level = 0;
  chip->oe = pin_init("OE", INPUT);
  chip->s0 = pin_init("S0", INPUT);
  chip->s1 = pin_init("S1", INPUT);
  chip->s2 = pin_init("S2", INPUT);
  chip->s3 = pin_init("S3", INPUT);
  chip->out = pin_init("OUT", OUTPUT_LOW);
  chip->piece = attr_init("piece", 1);
  const timer_config_t config = {.callback = tick, .user_data = chip};
  chip->timer = timer_init(&config);
  timer_start(chip->timer, 1000, false);
}
