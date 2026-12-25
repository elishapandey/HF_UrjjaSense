/*
  UrjaSense ESP32 firmware.  5V / 12V DC demo loads only. Never mains.

  Every 1.5 s the board sends sensor readings and the actual relay states to
  POST /api/telemetry. The reply says what each relay should be (target_relays),
  the status level and whether to beep. A changed relay is reported back at once,
  so the dashboard shows confirmed states.

  Library needed: ArduinoJson 7 (Arduino IDE > Library Manager).
  Settings are in config.h. Wi-Fi and server address are in secrets.h.

  Serial Monitor at 115200 baud:  1-4 zones,  5-8 devices,  p peak demo,  s status
*/
#include <Arduino.h>
#include <WiFi.h>
#include <HTTPClient.h>
#include <Wire.h>
#include <ArduinoJson.h>
#include "config.h"
#include "secrets.h"

// Shared by loop() and the network task. Hold the lock to touch any of it.
SemaphoreHandle_t lock;
bool     zoneOn[ZONE_COUNT];
uint32_t zoneRev[ZONE_COUNT];      // goes up on every local change
bool     motionNow = false;
bool     motionLatched = false;    // motion seen since the last send
float    volts = 0, amps = 0;
bool     sensorOk = false;
bool     sendSoon = false;
bool     everOnline = false;
uint32_t lastReplyMs = 0;
bool     alertOn = false;          // SHED or OVERLOAD
uint32_t redUntilMs = 0;
uint32_t buzzUntilMs = 0;

// Used by loop() only.
bool  peakOn = false;
float acsZeroMv = 0;
bool  acsReady = false;
bool  inaReady = false;

void take() { xSemaphoreTake(lock, portMAX_DELAY); }
void give() { xSemaphoreGive(lock); }

bool stillBefore(uint32_t deadline) { return (int32_t)(deadline - millis()) > 0; }

// ---------------------------------------------------------------- zones

void writeZone(int i, bool on) {
  if (ZONE_CONFIG[i].output == VIRTUAL) return;
  bool activeLow = ZONE_CONFIG[i].output == RELAY && RELAY_ACTIVE_LOW;
  digitalWrite(ZONE_CONFIG[i].pin, on != activeLow ? HIGH : LOW);
}

const char* outputName(int i) {
  switch (ZONE_CONFIG[i].output) {
    case RELAY: return "relay";
    case LED:   return "LED";
    default:    return "virtual";
  }
}

// Call with the lock held.
void setZone(int i, bool on, const char* why) {
  if (zoneOn[i] == on) return;
  zoneOn[i] = on;
  writeZone(i, on);
  sendSoon = true;
  Serial.printf("[%d %s] %s (%s, %s)\n", i + 1, ZONE_CONFIG[i].name, on ? "ON" : "OFF",
                outputName(i), why);
}

// A change made on the board itself. A server reply that was already on its way
// must not undo it, so the revision number marks that reply as out of date.
// number is the board number, 1 to 8.
void setZoneLocal(int number, bool on, const char* why) {
  int i = number - 1;
  if (i < 0 || i >= ZONE_COUNT) return;
  take();
  zoneRev[i]++;
  setZone(i, on, why);
  give();
}

void flipZone(int number, const char* why) {
  int i = number - 1;
  if (i < 0 || i >= ZONE_COUNT) return;
  take();
  bool target = !zoneOn[i];
  give();
  setZoneLocal(number, target, why);
}

void togglePeak() {
  peakOn = !peakOn;
  Serial.printf("[peak demo] %s\n", peakOn ? "START" : "END");
  for (int number : PEAK_ZONES) setZoneLocal(number, peakOn, "peak demo");
}

// ---------------------------------------------------------------- sensors

float acsAverageMv() {
  uint32_t sum = 0;
  for (int i = 0; i < ACS_SAMPLES; i++) sum += analogReadMilliVolts(PIN_ACS712);
  return (float)sum / ACS_SAMPLES;
}

// Runs at boot while every relay is OFF, so this is the zero-current level.
void calibrateAcs() {
  delay(200);
  acsZeroMv = acsAverageMv();
  float expected = 2500.0f * ACS_DIVIDER;
  acsReady = fabsf(acsZeroMv - expected) < expected * 0.2f;
  Serial.printf("[ACS712] zero level %.0f mV, expected about %.0f: %s\n", acsZeroMv, expected,
                acsReady ? "ok" : "WRONG. Check 5V, GND, OUT and ACS_DIVIDER");
}

bool inaRead(uint8_t reg, uint16_t& value) {
  Wire.beginTransmission(INA_ADDRESS);
  Wire.write(reg);
  if (Wire.endTransmission() != 0) return false;
  if (Wire.requestFrom(INA_ADDRESS, 2) != 2) return false;
  uint8_t high = Wire.read();
  uint8_t low = Wire.read();
  value = ((uint16_t)high << 8) | low;
  return true;
}

void startIna() {
  Wire.begin(PIN_INA_SDA, PIN_INA_SCL);
  uint16_t maker = 0;
  inaReady = inaRead(0xFE, maker) && maker == 0x5449;   // "TI"
  Serial.printf("[INA226] %s\n", inaReady ? "found" : "NOT FOUND, check SDA=5 and SCL=14");
}

void readSensors() {
  float v = 0, a = 0;
  bool ok = false;

  if (HAS_ACS712 && acsReady) {
    a = fabsf(acsAverageMv() - acsZeroMv) / (ACS_MV_PER_AMP * ACS_DIVIDER);
    if (a < ACS_DEADBAND_A) a = 0;
    v = SUPPLY_VOLTS;
    ok = true;
  }
  if (HAS_INA226 && inaReady) {   // measures volts too, so it wins when both are fitted
    uint16_t shunt, bus;
    if (inaRead(0x01, shunt) && inaRead(0x02, bus)) {
      a = fabsf((int16_t)shunt * 0.0000025f / INA_SHUNT_OHMS);
      v = bus * 0.00125f;
      ok = true;
    }
  }

  take();
  volts = v;
  amps = a;
  sensorOk = ok;
  give();
}

void readMotion() {
  bool m = HAS_PIR && millis() > PIR_WARMUP_MS && digitalRead(PIN_PIR) == HIGH;
  take();
  if (m && !motionNow) sendSoon = true;
  motionNow = m;
  if (m) motionLatched = true;
  give();
}

// ---------------------------------------------------------------- button, serial

void readButton() {
  if (!HAS_BUTTON) return;
  static bool stable = false, lastRaw = false, longDone = false;
  static uint32_t rawSince = 0, pressedAt = 0;

  bool raw = digitalRead(PIN_BUTTON) == LOW;
  uint32_t now = millis();

  static bool first = true;
  if (first) {                     // a switch left ON at power-up must not start anything
    first = false;
    stable = lastRaw = longDone = raw;
  }
  if (raw != lastRaw) { lastRaw = raw; rawSince = now; }

  if (raw != stable && now - rawSince >= DEBOUNCE_MS) {
    stable = raw;
    if (stable) { pressedAt = now; longDone = false; }
    else if (!longDone) flipZone(BUTTON_ZONE, "button");
    else if (BUTTON_LATCHING && peakOn) togglePeak();       // switched off = peak ends
  }
  if (stable && !longDone && now - pressedAt >= LONG_PRESS_MS) {
    longDone = true;
    if (!BUTTON_LATCHING || !peakOn) togglePeak();
  }
}

void printStatus() {
  take();
  Serial.printf("[status] wifi=%s volts=%.2f amps=%.3f sensor=%s motion=%d zones:",
                WiFi.status() == WL_CONNECTED ? "ok" : "down", volts, amps,
                sensorOk ? "ok" : "none", motionNow);
  for (int i = 0; i < ZONE_COUNT; i++)
    Serial.printf(" %d=%s", i + 1, zoneOn[i] ? "ON" : "off");
  give();
  Serial.println();
}

void readSerial() {
  while (Serial.available()) {
    char c = Serial.read();
    if (c >= '1' && c <= '8') flipZone(c - '0', "serial");
    else if (c == 'p') togglePeak();
    else if (c == 's') printStatus();
  }
}

// ---------------------------------------------------------------- LEDs, buzzer

void buzzer(bool on) {
#if BUZZER_PASSIVE
  static bool was = false;
  if (on != was) { if (on) tone(PIN_BUZZER, 2500); else noTone(PIN_BUZZER); was = on; }
#else
  digitalWrite(PIN_BUZZER, on ? HIGH : LOW);
#endif
}

void updateLights() {
  take();
  bool online = everOnline && millis() - lastReplyMs < OFFLINE_AFTER_MS;
  bool red = online && (alertOn || stillBefore(redUntilMs));
  bool buzz = stillBefore(buzzUntilMs);
  bool motion = motionNow;
  give();

  bool blink = (millis() / 300) % 2;
  bool slowBlink = (millis() / 1000) % 2;
  digitalWrite(PIN_LED_RED, red);
  digitalWrite(PIN_LED_GREEN, online ? !red : slowBlink);   // slow blink = no contact with the server
  digitalWrite(PIN_LED_YELLOW, motion && blink);
  buzzer(buzz && blink);
}

// ---------------------------------------------------------------- network task

void applyReply(JsonDocument& reply, const uint32_t* sentRev) {
  const char* level = reply["status_level"] | "NORMAL";
  JsonObject targets = reply["target_relays"];

  take();
  for (int i = 0; i < ZONE_COUNT; i++) {
    char key[8];
    snprintf(key, sizeof(key), "%d", ZONE_CONFIG[i].backendId);
    JsonVariant target = targets[key];
    if (target.is<bool>() && zoneRev[i] == sentRev[i]) setZone(i, target.as<bool>(), "server");
  }

  if (!strcmp(level, "SHED") || !strcmp(level, "OVERLOAD")) {
    alertOn = true;
    redUntilMs = millis() + RED_HOLD_MS;   // SHED lasts one reply, so keep red visible
  } else {
    alertOn = false;
  }
  if (reply["buzzer"] | false) buzzUntilMs = millis() + BUZZER_MS;
  everOnline = true;
  lastReplyMs = millis();
  float a = amps;
  bool ok = sensorOk;
  give();

  Serial.printf("[server] %s, demand %.2f kW", level, reply["total_demand_kw"] | 0.0f);
  if (ok) Serial.printf(" | measured %.2f A", a);
  Serial.println();
}

void sendTelemetry() {
  uint32_t sentRev[ZONE_COUNT];
  JsonDocument doc;

  take();
  doc["device_id"] = DEVICE_ID;
  doc["voltage"] = volts;
  doc["current"] = amps;
  doc["power"] = volts * amps;
  doc["motion_detected"] = motionNow || motionLatched;
  doc["source"] = sensorOk ? "LIVE" : "SIMULATED";   // no working sensor = not live data
  JsonObject states = doc["relay_states"].to<JsonObject>();
  JsonArray virtualZones = doc["virtual_zones"].to<JsonArray>();
  for (int i = 0; i < ZONE_COUNT; i++) {
    char key[8];
    snprintf(key, sizeof(key), "%d", ZONE_CONFIG[i].backendId);
    states[key] = zoneOn[i];
    if (ZONE_CONFIG[i].output == VIRTUAL) virtualZones.add(ZONE_CONFIG[i].backendId);
    sentRev[i] = zoneRev[i];
  }
  bool hadMotion = motionLatched;
  motionLatched = false;
  sendSoon = false;
  give();

  String body;
  serializeJson(doc, body);

  HTTPClient http;
  http.setConnectTimeout(3000);
  http.setTimeout(5000);
  bool done = false;
  if (http.begin(SERVER_URL)) {
    http.addHeader("Content-Type", "application/json");
    int code = http.POST(body);
    if (code == 200) {
      JsonDocument reply;
      if (deserializeJson(reply, http.getString()) == DeserializationError::Ok) {
        applyReply(reply, sentRev);
        done = true;
      } else {
        Serial.println("[server] reply was not valid JSON");
      }
    } else if (code > 0) {
      Serial.printf("[server] HTTP %d %s\n", code, http.getString().c_str());
    } else {
      Serial.printf("[server] no answer (%s). Check SERVER_URL and the laptop firewall\n",
                    http.errorToString(code).c_str());
    }
    http.end();
  } else {
    Serial.println("[server] SERVER_URL is not valid");
  }

  if (!done && hadMotion) {   // keep the motion event for the next try
    take();
    motionLatched = true;
    give();
  }
}

volatile int wifiReason = 0;    // why the last connection attempt failed

void onWifiLost(WiFiEvent_t, WiFiEventInfo_t info) {
  wifiReason = info.wifi_sta_disconnected.reason;
}

// Says in plain words why Wi-Fi is not connecting, then tries again.
void retryWifi() {
  int reason = wifiReason;
  WiFi.disconnect();
  vTaskDelay(pdMS_TO_TICKS(200));

  int found = WiFi.scanNetworks();
  bool seen = false;
  Serial.printf("[wifi] not connected (reason %d). 2.4 GHz networks I can see: %d\n", reason, found);
  for (int i = 0; i < found; i++) {
    bool match = WiFi.SSID(i) == WIFI_SSID;
    seen = seen || match;
    Serial.printf("[wifi]   \"%s\"%s\n", WiFi.SSID(i).c_str(), match ? "  <-- yours" : "");
  }
  WiFi.scanDelete();
  if (seen) Serial.println("[wifi] Your hotspot is there. If this repeats, check WIFI_PASSWORD and use WPA2");
  else Serial.printf("[wifi] \"%s\" is NOT there. Check the name and set the hotspot to 2.4 GHz\n", WIFI_SSID);

  WiFi.begin(WIFI_SSID, WIFI_PASSWORD);
}

void networkTask(void*) {
  WiFi.onEvent(onWifiLost, ARDUINO_EVENT_WIFI_STA_DISCONNECTED);
  WiFi.mode(WIFI_STA);
  WiFi.setAutoReconnect(false);   // retryWifi() does this, and two retries at once collide
  WiFi.setSleep(false);
  WiFi.begin(WIFI_SSID, WIFI_PASSWORD);
  uint32_t lastTry = millis(), lastSend = 0;
  bool wasUp = false;

  for (;;) {
    bool up = WiFi.status() == WL_CONNECTED;
    if (up != wasUp) {
      if (up) Serial.printf("[wifi] connected, my IP is %s\n", WiFi.localIP().toString().c_str());
      else Serial.println("[wifi] lost");
      wasUp = up;
    }

    if (!up) {
      if (millis() - lastTry >= 15000) {
        retryWifi();
        lastTry = millis();
      }
    } else {
      take();
      bool soon = sendSoon;
      give();
      uint32_t gap = millis() - lastSend;
      if (gap >= TELEMETRY_MS || (soon && gap >= MIN_SEND_GAP_MS)) {
        lastSend = millis();
        sendTelemetry();
      }
    }
    vTaskDelay(pdMS_TO_TICKS(20));
  }
}

// ---------------------------------------------------------------- main

void setup() {
  // Zones first: set the OFF level before the pin becomes an output.
  for (int i = 0; i < ZONE_COUNT; i++) {
    if (ZONE_CONFIG[i].output == VIRTUAL) continue;
    writeZone(i, false);
    pinMode(ZONE_CONFIG[i].pin, OUTPUT);
    writeZone(i, false);
  }
  pinMode(PIN_LED_GREEN, OUTPUT);
  pinMode(PIN_LED_YELLOW, OUTPUT);
  pinMode(PIN_LED_RED, OUTPUT);
  pinMode(PIN_BUZZER, OUTPUT);
  pinMode(PIN_BUTTON, INPUT_PULLUP);
  pinMode(PIN_PIR, INPUT);

  Serial.begin(115200);
  delay(300);
  Serial.println("\nUrjaSense starting. Keys: 1-4 zones, 5-8 devices, p peak demo, s status");
  lock = xSemaphoreCreateMutex();

  if (HAS_ACS712) calibrateAcs();
  if (HAS_INA226) startIna();

  for (int i = 0; i < ZONE_COUNT; i++) {
    if (!ZONE_CONFIG[i].bootOn) continue;
    take();
    setZone(i, true, "boot");
    give();
    delay(250);   // one at a time, so the supply does not dip
  }
  readSensors();
  xTaskCreatePinnedToCore(networkTask, "network", 12288, nullptr, 1, nullptr, 0);
}

void loop() {
  static uint32_t lastSensor = 0;
  readSerial();
  readButton();
  readMotion();
  if (millis() - lastSensor >= 500) {
    lastSensor = millis();
    readSensors();
  }
  updateLights();
  delay(5);
}
