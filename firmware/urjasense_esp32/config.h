// UrjaSense board settings. Change values here, not in the .ino file.
#pragma once
#include <stdint.h>

// ---------- What is wired right now? 1 = yes, 0 = no ----------
// Leave a part at 0 until it is wired. An unwired input pin reads random noise.
#define HAS_BUTTON  1
#define HAS_PIR     1
#define HAS_ACS712  0
#define HAS_INA226  0

// ---------- Relay board ----------
#define RELAY_ACTIVE_LOW 1   // 1 = relay clicks ON when the pin is LOW (most blue boards)

struct ZoneConfig {
  int     id;       // must match the zone id in backend/seed.py
  uint8_t pin;      // must match relay_pin in backend/seed.py
  bool    real;     // true = a real relay is wired. false = virtual (simulated) zone
  bool    bootOn;   // state after power-up
};

// 4-channel board: zones 1, 3, 4, 5 are real relays. The rest are virtual.
// With an 8-channel board, wire the other pins and change false to true.
static const ZoneConfig ZONE_CONFIG[] = {
  // id  pin  real   bootOn
  {  1,  13,  true,  true  },   // Server & Security, 5.0 kW, critical
  {  2,  16,  false, false },   // Hostel Essentials, 6.0 kW, critical
  {  3,  27,  true,  false },   // Classroom Block A, 5.4 kW, PIR zone
  {  4,  26,  true,  true  },   // Computer Lab, 8.5 kW
  {  5,  25,  true,  true  },   // Mechanical Workshop, 11.5 kW, shed first
  {  6,  33,  false, false },   // Campus Canteen, 6.5 kW
  {  7,  18,  false, false },   // Admin & Offices, 5.0 kW
  {  8,  19,  false, false },   // Hostel Water Pumps, 9.0 kW
};
static const int ZONE_COUNT = sizeof(ZONE_CONFIG) / sizeof(ZONE_CONFIG[0]);

// Short press flips this zone. Long press starts or ends the "peak load" demo,
// which turns these zones on or off to push demand above 34.85 kW.
static const int BUTTON_ZONE_ID  = 4;
static const int PEAK_ZONE_IDS[] = { 2, 6 };

// ---------- Pins ----------
#define PIN_ACS712      34   // through the 10k + 10k divider
#define PIN_PIR         35
#define PIN_BUTTON       4   // other leg to GND
#define PIN_LED_GREEN   22
#define PIN_LED_YELLOW  23
#define PIN_LED_RED     17
#define PIN_BUZZER      21
// The usual ESP32 I2C pins (21, 22) are taken by the buzzer and the green LED.
#define PIN_INA_SDA     32
#define PIN_INA_SCL     14

#define BUZZER_PASSIVE   1   // 1 = send a 2500 Hz tone (works for most buzzers), 0 = steady on/off

// ---------- Sensors ----------
#define ACS_MV_PER_AMP   100.0f   // 20A version of the ACS712
#define ACS_DIVIDER      0.5f     // two equal resistors halve the voltage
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
