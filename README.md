# HF_UrjjaSense_PASS4Impact


# UrjaSense

**A smart energy management system for campuses.** UrjaSense shows electricity use live, predicts the next 24 hours of demand, and switches off flexible loads before the campus crosses its limit.

Built by team **PASS4Impact** for Hackfest 2026.

![UrjaSense overview page](docs/images/overview.png)

## Contents

- [The problem](#the-problem)
- [What it does](#what-it-does)
- [How it works](#how-it-works)
- [Zones and devices](#zones-and-devices)
- [Load-shedding rules](#load-shedding-rules)
- [Tech stack](#tech-stack)
- [Run it on your computer](#run-it-on-your-computer)
- [Set up the hardware](#set-up-the-hardware)
- [Try the demo](#try-the-demo)
- [Demand forecast](#demand-forecast)
- [API](#api)
- [Tests](#tests)
- [Project structure](#project-structure)
- [What is real and what is simulated](#what-is-real-and-what-is-simulated)
- [Future scope](#future-scope)
- [Team](#team)

## The problem

On a campus, lights, fans and ACs often stay on in empty rooms, and nobody notices until the bill arrives. When too many loads run together, demand can also pass the campus limit, and there is no quick way to decide what to switch off first.

UrjaSense watches the load all the time and acts on its own. It turns off what can wait and protects what cannot.

## What it does

- **Live monitoring:** the dashboard updates every 1.5 seconds with total demand, zone states, energy used and estimated cost.
- **Automatic load shedding:** when demand goes above 85% of the limit, flexible zones are switched off, largest first. They come back when demand is low again.
- **Critical load protection:** the Security & Server Room is never shed automatically, and the dashboard locks it ON.
- **Occupancy-based lighting:** a motion sensor turns the bulbs on when someone is present, and off after 15 seconds without motion.
- **24-hour forecast:** a machine learning model predicts hourly demand for the next day.
- **Confirmed switching:** a zone shows as "Pending" until the ESP32 reports that it really switched.
- **Night alerts (demo):** a check for unusually high demand between midnight and early morning, run from buttons on the dashboard.
- **Action log:** every switch is recorded with the time, who or what did it, and why. The log can be exported as CSV.
- **More controls:** AUTO and MANUAL modes, voice commands, a physical button, CSV import, adding zones, and an adjustable limit and tariff.

![Zones page](docs/images/zones.png)

*The Zones page just after an overload. The Computer Lab was shed automatically, and the critical zone stayed on.*

## How it works

```mermaid
flowchart LR
    S["Motion sensor, current sensor, button"] --> E[ESP32]
    E --> R["4 relays: campus zones"]
    E --> L["4 LEDs: device groups"]
    E --> I["Status lights and buzzer"]
    E -- "readings and relay states, every 1.5 s" --> B[FastAPI backend]
    B -- "what each relay should be" --> E
    B <--> D[("Database")]
    M["ML forecast model"] --> B
    B <-- "REST API" --> W[React dashboard]
```

1. The ESP32 sends its sensor readings and the actual state of every relay to the backend.
2. The backend adds up the load, applies the shedding and motion rules, and saves the reading.
3. The reply tells the ESP32 what each relay should be.
4. The ESP32 switches the relays and reports the new state straight away.
5. The dashboard shows the confirmed state, the alerts and the log.

## Zones and devices

The demo campus has 4 zones, each on a relay, and 4 device groups, each shown by one LED.

| Backend ID | Name | Type | Load | Priority | ESP32 pin |
|---|---|---|---|---|---|
| 1 | Security & Server Room | Relay 1 | 5.0 kW | Critical | GPIO 13 |
| 6 | Campus Canteen | Relay 2 | 6.5 kW | Flexible | GPIO 27 |
| 7 | Admin & Offices | Relay 3 | 5.0 kW | Flexible | GPIO 26 |
| 4 | Computer Lab | Relay 4 | 8.5 kW | Flexible, shed first | GPIO 25 |
| 8 | ACs (5 units) | LED | 10.0 kW | Critical | GPIO 32 |
| 2 | Fans (15 units) | LED | 1.2 kW | Flexible | GPIO 33 |
| 3 | Bulbs (50 units) | LED | 1.0 kW | Flexible, motion controlled | GPIO 18 |
| 5 | TVs (8 units) | LED | 1.0 kW | Flexible | GPIO 19 |

The four zones add up to 25.0 kW. With every device group on, the total is 38.2 kW.

The firmware and the website both use these IDs, so do not renumber them.

## Load-shedding rules

The default limit is 41.0 kW.

| Status | Demand | What happens in AUTO mode |
|---|---|---|
| NORMAL | Below 28.70 kW (70%) | Zones that were shed are switched back on, if they fit under 28.70 kW |
| WARNING | 28.70 to 34.85 kW | An alert is raised. Nothing is switched |
| SHED | Above 34.85 kW (85%) | Flexible zones are switched off, largest first, until demand is under 34.85 kW |
| OVERLOAD | Still above 34.85 kW | Nothing flexible is left to shed |

The gap between 70% and 85% stops zones from switching on and off again and again.

In MANUAL mode the system only warns. Demand above 34.85 kW shows as OVERLOAD, and a person decides what to switch off.

## Tech stack

| Part | Technology |
|---|---|
| Hardware | ESP32, 4-channel relay, PIR motion sensor, ACS712 current sensor, LEDs, buzzer, push button |
| Firmware | Arduino C++, ArduinoJson 7 |
| Backend | Python, FastAPI, SQLAlchemy |
| Database | SQLite by default, PostgreSQL (such as Supabase) through `DATABASE_URL` |
| Machine learning | scikit-learn, pandas, NumPy |
| Website | React, Vite, Tailwind CSS, Recharts, Axios |

## Run it on your computer

You can run everything without the hardware. A small script plays the part of the ESP32.

**You need:** Git, Python 3.12 or newer, and Node.js 20.19+ or 22.12+.

### 1. Get the code

```bash
git clone https://github.com/elishapandey/HF_UrjjaSense.git
cd HF_UrjjaSense
```

### 2. Start the backend

**Windows (Command Prompt)**

```bat
cd backend
python -m venv venv
venv\Scripts\activate
pip install -r requirements.txt
python seed.py
python -m uvicorn app.main:app --host 0.0.0.0 --port 8000
```

**macOS or Linux**

```bash
cd backend
python3 -m venv venv
source venv/bin/activate
pip install -r requirements.txt
python seed.py
python -m uvicorn app.main:app --host 0.0.0.0 --port 8000
```

`seed.py` creates the 8 zones, so you only need it the first time. Open http://127.0.0.1:8000 to check that the backend is live, or http://127.0.0.1:8000/docs to try the API.

### 3. Start the simulator (skip this if you have the ESP32)

In a second terminal, go to `backend`, activate `venv` again, and run:

```bash
python simulate_telemetry.py
```

### 4. Start the website

In another terminal, from the project folder:

```bash
cd frontend
npm install
npm run dev
```

Open http://localhost:5173 and sign in with a demo account:

| Role | Email | Password | Can do |
|---|---|---|---|
| Admin | `admin@urjasense.com` | `admin123` | View and control everything |
| User | `user@urjasense.com` | `user123` | View only |

### Optional settings

| File | Setting | Use |
|---|---|---|
| `backend/.env` | `DATABASE_URL` | Use PostgreSQL instead of the local SQLite file |
| `frontend/.env` | `VITE_API_BASE_URL` | Backend address, if it is not `http://127.0.0.1:8000` |
| `frontend/.env` | `VITE_USE_MOCK` | Set to `true` to open the website with sample data and no backend |

Git ignores both `.env` files. Never commit a database password.

If a database still has an older set of zones, run `python set_demo_zones.py` in `backend` once. It updates zones 1 to 8 and keeps the readings and logs.

## Set up the hardware

> **Safety:** this prototype is for 5V / 12V DC demo loads only. Never connect it to mains electricity.

### Wiring

| Part | ESP32 pin |
|---|---|
| Relay board IN1, IN2, IN3, IN4 | 13, 27, 26, 25 |
| Device LEDs: AC, Fan, Bulb, TV | 32, 33, 18, 19 |
| Status LEDs: green, yellow, red | 22, 23, 17 |
| Buzzer | 21 |
| Push button (other leg to GND) | 4 |
| PIR motion sensor OUT | 35 |
| ACS712 current sensor OUT | 34 |

- Each LED needs its own resistor (200 to 330 ohm): pin, LED, resistor, GND.
- Join all grounds: ESP32, relay board, sensors and power supply.
- The ACS712 runs on 5V and ESP32 pins accept 3.3V at most. Two equal resistors on its output are the safer wiring. Then set `ACS_DIVIDER` to `0.5` in `config.h`.

### Upload the firmware

1. Install Arduino IDE 2. In Boards Manager, install **esp32 by Espressif Systems**. In Library Manager, install **ArduinoJson** version 7.
2. To test the wiring first, upload `firmware/hardware_test/hardware_test.ino` and follow the Serial Monitor. It needs no Wi-Fi.
3. In `firmware/urjasense_esp32/`, copy `secrets.example.h` to `secrets.h`. Fill in the Wi-Fi name, the password and the address of the computer running the backend, for example `http://192.168.137.1:8000/api/telemetry`. Do not use `127.0.0.1`.
4. In `config.h`, set each `HAS_...` line to `1` only if that part is wired.
5. Open `urjasense_esp32.ino`, choose your ESP32 board and port, and upload.
6. Open the Serial Monitor at **115200** baud. Type `s` for status, `1` to `4` to flip a zone, `5` to `8` to flip a device, or `p` for the peak demo.

The ESP32 and the computer must be on the same 2.4 GHz network. If the board cannot reach the backend, allow Python through the computer's firewall.

### What the lights mean

| Signal | Meaning |
|---|---|
| Green | Connected, and the load is normal or in the warning range |
| Green, slow blink | No contact with the backend |
| Red, with buzzer | Demand went above 34.85 kW |
| Yellow, blinking | Motion detected |

More detail is in [firmware/README.md](firmware/README.md).

## Try the demo

Start with all four zones on, the mode set to AUTO, and the device groups off. On the Zones page, press **Simulate: Room Empty** and wait 15 seconds so that the bulbs go off.

| Step | Do this | Result |
|---|---|---|
| 1 | Nothing yet | Demand is 25.0 kW, status NORMAL |
| 2 | Turn on the ACs and Fans on the Zones page, or leave the push button on for 1.5 seconds | Demand rises to 36.2 kW, above 34.85 kW |
| 3 | Wait a moment | The Computer Lab is shed and demand falls to 27.7 kW. On the board, the relay clicks, red lights and the buzzer sounds |
| 4 | Turn off the ACs and Fans, or switch the push button off | The Computer Lab comes back on |
| 5 | Press **Simulate: Motion Detected** | The bulbs turn on |

In AUTO mode the shed is so quick that the dashboard can skip 36.2 kW. To see the overload first, switch to MANUAL before step 2, then back to AUTO.

**Voice control:** press the microphone on the Zones page and say "Turn off computer lab", "Turn on fans" or "Status". It needs a browser with speech recognition, such as Chrome.

## Demand forecast

![ML Analytics page](docs/images/ml-analytics.png)

The model is a gradient boosting regressor (`HistGradientBoostingRegressor`). It uses the time of day, the day of the week, and past demand such as the same hour on earlier days.

**Data:** one year of hourly readings (2017) from five real campus buildings in the [Building Data Genome Project 2](https://github.com/buds-lab/building-data-genome-project-2), renamed and scaled to the size of our demo campus.

**Results** on 744 hours (31 days) that the model did not see in training. Lower is better.

| Model | MAE (kW) | RMSE (kW) | MAPE |
|---|---|---|---|
| Baseline: same hour yesterday | 3.24 | 4.51 | 10.33% |
| Ridge Regression | 2.79 | 3.52 | 8.83% |
| Random Forest | 2.72 | 3.48 | 8.67% |
| **Gradient boosting (used in the app)** | **2.89** | **3.68** | **9.14%** |

All three models beat the baseline. Random Forest and Ridge scored slightly better than the one in the app, so changing the model is an easy next improvement.

To train again, run this from the project folder with the backend `venv` active. It replaces `ml/best_model.pkl` and `ml/model_metrics.json`.

```bash
python ml/train_models.py
```

## API

The full, interactive list is at http://127.0.0.1:8000/docs while the backend runs.

| Method | Endpoint | Purpose |
|---|---|---|
| POST | `/api/telemetry` | The ESP32 sends readings and gets back the target relay states |
| GET | `/api/dashboard` | Everything the dashboard shows |
| GET, POST | `/api/zones` | List zones, or add one |
| POST | `/api/zones/{zone_id}/toggle` | Ask for a zone to be switched on or off |
| GET, PUT | `/api/settings` | Read or change the limit, tariff and mode |
| GET | `/api/audit-logs` | Recent actions |
| GET | `/api/audit-logs/export` | Download the log as CSV |
| POST | `/api/import-csv` | Import past meter readings |
| GET | `/api/forecast` | 24-hour forecast and 30-day bill estimate |
| GET | `/api/analytics/metrics` | Model accuracy |
| POST | `/api/analytics/test-night-anomaly` | Check a 2 AM demand value for an anomaly |
| POST | `/api/alerts/test-anomaly` | Add a demo night alert |
| POST | `/api/demo/pir-motion` | Simulate motion or an empty room |

Example request from the ESP32:

```json
{
  "device_id": "esp32-urjasense-01",
  "voltage": 5.0,
  "current": 0.21,
  "power": 1.05,
  "motion_detected": false,
  "source": "LIVE",
  "relay_states": { "1": true, "2": false, "3": false, "4": true, "5": false, "6": true, "7": true, "8": false }
}
```

## Tests

With the backend `venv` active, from the project folder:

```bash
python backend/test_logic.py
python test_integration.py
```

The first checks the shedding, restore, motion and cost rules. The second checks that the backend can load the model and make a forecast.

## Project structure

```text
HF_UrjjaSense/
├── backend/
│   ├── app/
│   │   ├── main.py                 # Starts the API
│   │   ├── database.py             # SQLite or PostgreSQL connection
│   │   ├── models.py, schemas.py   # Tables, and request and response formats
│   │   ├── api/                    # telemetry, zones, dashboard, analytics
│   │   └── services/               # Shedding rules, shared state, forecast
│   ├── seed.py                     # Creates the 8 zones
│   ├── set_demo_zones.py           # Updates an older database to these zones
│   ├── simulate_telemetry.py       # Plays the part of the ESP32
│   └── test_logic.py
├── frontend/
│   └── src/
│       ├── pages/                  # Sign in, Overview, Zones, ML Analytics
│       ├── components/             # Charts, zone cards, alerts, voice control
│       └── api/                    # Calls to the backend, and sample data
├── firmware/
│   ├── hardware_test/              # Tests each part without Wi-Fi
│   └── urjasense_esp32/            # Main firmware, config.h, secrets.example.h
├── ml/                             # Data, notebooks, training script, saved model
└── docs/images/                    # Screenshots in this file
```

## What is real and what is simulated

UrjaSense is a hackathon prototype, so we keep this clear:

- **Real:** the ESP32, relays, LEDs, motion sensor, button, and the two-way link between the board and the dashboard.
- **Simulated:** the kW values. Each relay or LED stands for a campus-size load with a fixed rating.
- **Current sensor:** the ACS712 sits in the 5V wire to the relay board, so it measures that board and not each zone.
- **Savings are estimates:** the 30-day bill on the ML page assumes that the system cuts energy use by 15% and holds the peak at 34.85 kW. We have not measured this in a building.
- **Night alerts run only from the demo buttons.** The check is not connected to live readings yet.
- **Sign-in is for the demo only:** accounts are checked in the browser, and the API itself has no login. Add real authentication before using it outside a demo.
- The energy and cost counters restart from zero when the backend restarts.

The screenshots in this file were taken with the simulator, not the board.

## Future scope

- A 30-day pilot in one building
- Automatic AC control
- A current sensor in every zone
- A mobile app with alerts
- Support for solar homes
- Expansion across Nepal

## Team

**PASS4Impact**

| Member | Work |
|---|---|
| Alisha | Machine learning and data |
| Priya | Frontend |
| Shiba | Hardware and ESP32 firmware |
| Sneha | Backend |
