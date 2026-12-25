// Code Alnaja7 | A pretend MQ-7 for the Wokwi simulation, with its transistor inside.
// Its shape follows the MQ-7 datasheet: 100 ppm drops the resistance 5 times, 300 ppm a bit more.
// The numbers are examples, not measurements. A real sensor gives its own numbers.
#include "wokwi-api.h"
#include <stdlib.h>
#include <math.h>

typedef struct { pin_t ao, heat; uint32_t co; timer_t timer; float warm; } chip_t;

static void tick(void *data) {
  chip_t *c = (chip_t *)data;
  int on = pin_read(c->heat);
  c->warm += ((on ? 1.0f : 0.0f) - c->warm) * 0.004f;             // the heater warms and cools slowly
  float cool = c->warm < 0.25f ? 1.0f : c->warm > 0.6f ? 0.0f : (0.6f - c->warm) / 0.35f;
  float ppm = attr_read(c->co);
  float drop = 1.0f + 4.0f * powf(ppm / 100.0f, 0.465f) * cool;   // it only feels the gas when it is cool
  float rs = 30.0f / drop;                                        // clean air: 30 times the module's resistor
  pin_dac_write(c->ao, on ? 4.6f / (rs + 1.0f) : 4.7f);           // heater off: the wire rises to the supply
}

void chip_init() {
  chip_t *c = malloc(sizeof(chip_t));
  c->warm = 0;
  c->ao = pin_init("AO", ANALOG);
  c->heat = pin_init("HEAT", INPUT_PULLDOWN);
  pin_init("VCC", INPUT); pin_init("GND", INPUT);
  c->co = attr_init("co", 0);
  const timer_config_t t = { .callback = tick, .user_data = c };
  c->timer = timer_init(&t);
  timer_start(c->timer, 1000, true);
}
