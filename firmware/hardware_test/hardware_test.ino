/*
  UrjaSense hardware test. No Wi-Fi and no libraries needed.
  Open Serial Monitor at 115200 baud and type one key:

    1 2 3 4   flip relay IN1 to IN4 (Security & Server, Campus Canteen, Admin & Office, Computer Lab)
    5 6 7 8   flip an LED (AC, Fan, Bulb, TV)
    g y r     flip the green, yellow or red LED
    b         two buzzer sounds: steady, then a 2500 Hz tone
    i         flip the relay polarity (if relays are ON when they should be OFF)
    0         everything off
    s         show the button, PIR and ACS712 readings for 10 seconds
    h         show this list
*/
#include <Arduino.h>

const int RELAY_PINS[9] = { -1, 13, 27, 26, 25, 32, 33, 18, 19 };   // index = board number
const int GREEN = 22, YELLOW = 23, RED = 17, BUZZER = 21;
const int BUTTON = 4, PIR = 35, ACS = 34;

bool relayOn[9] = { false };
bool activeLow = true;

bool isLedZone(int zone) { return zone >= 5; }

void writeRelay(int zone) {
  bool low = activeLow && !isLedZone(zone);   // LED zones are ON when the pin is HIGH
  digitalWrite(RELAY_PINS[zone], relayOn[zone] != low ? HIGH : LOW);
}

void allOff() {
  for (int z = 1; z <= 8; z++) { relayOn[z] = false; writeRelay(z); }
  digitalWrite(GREEN, LOW);
  digitalWrite(YELLOW, LOW);
  digitalWrite(RED, LOW);
  digitalWrite(BUZZER, LOW);
}

void help() {
  Serial.println("\nUrjaSense hardware test");
  Serial.println("1-4 relays | 5-8 LEDs | g y r LEDs | b buzzer | i polarity | 0 all off | s sensors | h help");
}

void flipLed(int pin, const char* name) {
  bool on = !digitalRead(pin);
  digitalWrite(pin, on);
  Serial.printf("%s LED %s\n", name, on ? "ON" : "OFF");
}

void showSensors() {
  Serial.println("Press the button and wave at the PIR. An unwired pin shows random values.");
  for (int n = 0; n < 20; n++) {
    uint32_t sum = 0;
    for (int i = 0; i < 200; i++) sum += analogReadMilliVolts(ACS);
    Serial.printf("button=%s  PIR=%s  ACS712 pin=%lu mV (no load: about 1250 with a divider, 2500 without)\n",
                  digitalRead(BUTTON) == LOW ? "PRESSED" : "up",
                  digitalRead(PIR) ? "MOTION" : "quiet", (unsigned long)(sum / 200));
    delay(500);
  }
}

void setup() {
  for (int z = 1; z <= 8; z++) {
    writeRelay(z);                      // OFF level first, then make it an output
    pinMode(RELAY_PINS[z], OUTPUT);
    writeRelay(z);
  }
  pinMode(GREEN, OUTPUT);
  pinMode(YELLOW, OUTPUT);
  pinMode(RED, OUTPUT);
  pinMode(BUZZER, OUTPUT);
  pinMode(BUTTON, INPUT_PULLUP);
  pinMode(PIR, INPUT);
  allOff();
  Serial.begin(115200);
  delay(300);
  help();
}

void loop() {
  if (!Serial.available()) return;
  char c = Serial.read();
  if (c >= '1' && c <= '8') {
    int z = c - '0';
    relayOn[z] = !relayOn[z];
    writeRelay(z);
    Serial.printf("Zone %d %s (GPIO %d) should be %s\n", z, isLedZone(z) ? "LED" : "relay", RELAY_PINS[z], relayOn[z] ? "ON" : "OFF");
  } else if (c == 'g') flipLed(GREEN, "Green");
  else if (c == 'y') flipLed(YELLOW, "Yellow");
  else if (c == 'r') flipLed(RED, "Red");
  else if (c == 'b') {
    Serial.println("Sound 1: steady");
    pinMode(BUZZER, OUTPUT);
    digitalWrite(BUZZER, HIGH);
    delay(1000);
    digitalWrite(BUZZER, LOW);
    delay(1000);
    Serial.println("Sound 2: tone");
    tone(BUZZER, 2500);
    delay(1000);
    noTone(BUZZER);
  } else if (c == 'i') {
    activeLow = !activeLow;
    allOff();
    Serial.printf("Polarity is now active-%s. All relays should be OFF.\n", activeLow ? "LOW" : "HIGH");
  } else if (c == '0') { allOff(); Serial.println("All off"); }
  else if (c == 's') showSensors();
  else if (c == 'h') help();
}
