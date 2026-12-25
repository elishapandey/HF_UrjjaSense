# UrjaSense firmware (ESP32)

5V / 12V DC demo loads only. Never connect mains.

| Folder | Use |
|---|---|
| `hardware_test/` | Tests each part from the Serial Monitor. No Wi-Fi, no libraries. |
| `urjasense_esp32/` | The real firmware. Needs the ArduinoJson 7 library. |

## Pins

| Part | GPIO |
|---|---|
| ACS712 OUT, ideally through two equal resistors (4.7k to 10k) | 34 |
| PIR output | 35 |
| Push button to GND | 4 |
| Green, yellow, red LED (200 to 330 ohm each) | 22, 23, 17 |
| Buzzer | 21 |
| INA226 SDA, SCL (optional) | 5, 14 |

## Zones and devices

The board number is what you type in the Serial Monitor. The backend id is what the server uses.
Every load is simulated at campus scale. Each device LED stands for a group of real devices.

| Board number | Name | Shown by | GPIO | Backend id | Load |
|---|---|---|---|---|---|
| 1 | Security & Server Room | relay IN1 | 13 | 1 | 5.0 kW, never shed |
| 2 | Campus Canteen | relay IN2 | 27 | 6 | 6.5 kW |
| 3 | Admin & Office | relay IN3 | 26 | 7 | 5.0 kW |
| 4 | Computer Lab | relay IN4 | 25 | 4 | 8.5 kW, shed first |
| 5 | AC (5 units of 2 kW) | LED | 32 | 8 | 10.0 kW |
| 6 | Fan (15 units of 0.08 kW) | LED | 33 | 2 | 1.2 kW |
| 7 | Bulb (50 units of 0.02 kW) | LED | 18 | 3 | 1.0 kW, motion sensor |
| 8 | TV (8 units of 0.12 kW) | LED | 19 | 5 | 1.0 kW |

Device LEDs go pin, LED, resistor, GND. They are on when the pin is HIGH.

## Status lights

| Light | Meaning |
|---|---|
| Green | Normal. A slow blink means no contact with the backend. |
| Red, with buzzer | Load went over 34.85 kW |
| Yellow blinking | Motion detected |

All grounds are joined: ESP32, relay board, sensors and power supply.

## Set up

1. In `urjasense_esp32/`, copy `secrets.example.h` to `secrets.h` and fill in the Wi-Fi name, password and server address.
   Git ignores `secrets.h`. Do not commit it, because this repo is public.
2. In `config.h`, set `HAS_BUTTON`, `HAS_PIR`, `HAS_ACS712` and `HAS_INA226` to 1 only for parts that are wired.
3. Start the backend with `--host 0.0.0.0` so the ESP32 can reach it.

## Real and simulated

A zone set to `VIRTUAL` in `config.h` has nothing wired, and the JSON lists it in `virtual_zones`. Zone kW values are campus-scale simulation. Volts, amps and watts come from the sensor.
The ACS712 sits in the 5V wire to the relay board, so it measures the current of the relay board, not of the zones.
With only the ACS712, amps are measured and volts are the fixed `SUPPLY_VOLTS` setting.

## Load-shedding demo

1. All four zones start ON: 25.0 kW, green.
2. Switch the button ON and leave it on for 1.5 s (or type `p`). AC and Fan turn on: 36.2 kW, above 34.85 kW.
3. The backend sheds the Computer Lab. Its relay clicks off, red lights and the buzzer sounds. The load is now 27.7 kW.
4. Switch the button OFF (or type `p` again). AC and Fan turn off, and the Computer Lab comes back.

The demo needs all four zones ON at the start.
