// UrjaSense board settings. Change values here, not in the .ino file.
#pragma once
#include <stdint.h>

// ---------- What is wired right now? 1 = yes, 0 = no ----------
// Leave a part at 0 until it is wired. An unwired input pin reads random noise.
#define HAS_BUTTON  1
#define HAS_PIR     1
#define HAS_ACS712  1
#define HAS_INA226  0

// ---------- Zones ----------
#define RELAY_ACTIVE_LOW 1   // 1 = relay clicks ON when the pin is LOW (most blue boards)

enum ZoneOutput {
  RELAY,     // a channel on the relay board
  LED,       // an LED straight from the ESP32 pin: pin -> LED -> resistor -> GND, HIGH = ON
  VIRTUAL    // nothing wired, the state is only kept in software
};

struct ZoneConfig {
  const char* name;
  int         backendId;   // zone id in backend/seed.py. Do not renumber these
  uint8_t     pin;
  ZoneOutput  output;
  bool        bootOn;      // state after power-up
};

// The order here gives each entry its board number, 1 to 8. The Serial Monitor uses it.
// 1-4 are the zones on relays IN1-IN4. 5-8 are the device groups, one LED each.
// The backend keeps its own ids, and the program translates between the two.
// The kW values live in the backend. They are repeated here only as a reminder.
static const ZoneConfig ZONE_CONFIG[] = {
  // name                backendId  pin  output  bootOn
  { "Security & Server", 1,         13,  RELAY,  true  },   // 1 = IN1, 5.0 kW, critical
  { "Campus Canteen",    6,         27,  RELAY,  true  },   // 2 = IN2, 6.5 kW
  { "Admin & Office",    7,         26,  RELAY,  true  },   // 3 = IN3, 5.0 kW
  { "Computer Lab",      4,         25,  RELAY,  true  },   // 4 = IN4, 8.5 kW, shed first
  { "AC",                8,         32,  LED,    false },   // 5, 5 ACs, 10.0 kW
  { "Fan",               2,         33,  LED,    false },   // 6, 15 fans, 1.2 kW
  { "Bulb",              3,         18,  LED,    false },   // 7, 50 bulbs, 1.0 kW, motion sensor
  { "TV",                5,         19,  LED,    false },   // 8, 8 TVs, 1.0 kW
};
static const int ZONE_COUNT = sizeof(ZONE_CONFIG) / sizeof(ZONE_CONFIG[0]);

// 1 = the button stays in until pushed again. 0 = it springs back when released.
#define BUTTON_LATCHING  1

// The "peak load" demo turns PEAK_ZONES on to push demand above 34.85 kW.
//   Latching:     leave the switch ON for 1.5 s = peak starts. Switch OFF = peak ends.
//   Springs back: hold 1.5 s = peak starts. Hold again = peak ends.
// A quick on and off (under 1.5 s) flips BUTTON_ZONE instead.
// These are board numbers, 1 to 8.
static const int BUTTON_ZONE  = 4;            // Computer Lab
static const int PEAK_ZONES[] = { 5, 6 };     // AC, Fan

// ---------- Pins ----------
#define PIN_ACS712      34
#define PIN_PIR         35
#define PIN_BUTTON       4   // other leg to GND
#define PIN_LED_GREEN   22
#define PIN_LED_YELLOW  23
#define PIN_LED_RED     17
#define PIN_BUZZER      21
// The usual ESP32 I2C pins (21, 22) are taken by the buzzer and the green LED.
#define PIN_INA_SDA      5
#define PIN_INA_SCL     14

#define BUZZER_PASSIVE   1   // 1 = send a 2500 Hz tone (works for most buzzers), 0 = steady on/off

// ---------- Sensors ----------
#define ACS_MV_PER_AMP   100.0f   // chip text ends in 05B: 185, 20A: 100, 30A: 66
#define ACS_DIVIDER      1.0f     // 0.5 with two equal resistors, 1.0 with OUT wired without a divider
#define ACS_DEADBAND_A   0.08f    // smaller readings are noise, reported as 0
#define ACS_SAMPLES      200
#define SUPPLY_VOLTS     5.0f     // load supply, measured with a multimeter (used with ACS712)
#define INA_ADDRESS      0x40
#define INA_SHUNT_OHMS   0.1f     // "R100" printed on the shunt resistor
#define PIR_WARMUP_MS    30000UL  // the PIR gives false triggers just after power-up

// ---------- Timing ----------
#define TELEMETRY_MS     1500UL
#define MIN_SEND_GAP_MS  300UL
#define OFFLINE_AFTER_MS 6000UL
#define BUZZER_MS        3000UL
#define RED_HOLD_MS      3000UL
#define DEBOUNCE_MS      30UL
#define LONG_PRESS_MS    1500UL

#define DEVICE_ID "esp32-urjasense-01"
