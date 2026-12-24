# UrjjaSense

UrjjaSense is a campus energy-monitoring and load-management system designed to monitor electricity demand across campus zones, control connected loads, and automate load management based on configured demand thresholds.

## 1. System Configuration

| Parameter | Value | 
| ----- | ----- | 
| Total connected load | 56.9 kW | 
| Maximum load limit | 41.0 kW | 
| Load-shedding threshold | Above 34.85 kW (85%) | 
| Load-restoration threshold | Below 28.70 kW (70%) | 
| Estimated electricity rate | NPR 11/kWh | 

## 2. Campus Zones

The system monitors and controls eight campus zones. Critical zones are prioritized, while flexible zones can be managed during high-demand periods.

| No. | Campus zone | Priority | Connected load | ESP32 GPIO | 
| ----- | ----- | ----- | ----- | ----- | 
| 1 | Server & Security | Critical | 5.0 kW | 13 | 
| 2 | Hostel Essentials | Critical | 6.0 kW | 16 | 
| 3 | Classroom Block A (PIR) | Flexible | 5.4 kW | 27 | 
| 4 | Computer Lab | Flexible | 8.5 kW | 26 | 
| 5 | Mechanical Workshop | Flexible | 11.5 kW | 25 | 
| 6 | Campus Canteen | Flexible | 6.5 kW | 33 | 
| 7 | Admin & Offices | Flexible | 5.0 kW | 18 | 
| 8 | Hostel Water Pumps | Flexible | 9.0 kW | 19 | 

## 3. Main System Functions

* Monitor electricity-related telemetry from the connected hardware.

* Display campus demand and zone status on a web dashboard.

* Switch individual zones through dashboard controls.

* Apply automatic load shedding when demand crosses the configured 85% threshold.

* Restore eligible loads when demand falls below the configured 70% threshold.

* Use PIR-based occupancy detection for the Classroom Block A idle rule.

* Generate a 24-hour demand forecast using machine learning.

* Detect unusual night-time demand spikes.

* Maintain audit logs of control activities.

* Calculate estimated electricity cost and energy savings.

* Support AUTO and MANUAL operating modes.

* Provide CSV data import and export.

* Optional: support voice control through the Web Speech API.

## 4. Technology Stack

| Layer | Technologies | 
| ----- | ----- | 
| Hardware and control | ESP32, relay modules, ACS712 current sensor, PIR sensor | 
| Backend | Python, FastAPI | 
| Database | SQLite | 
| Frontend | React, Vite, Tailwind CSS | 
| Charts and visualization | Recharts | 
| API communication | Axios, REST API | 
| Machine learning | Baseline model, Linear Regression, Random Forest | 
| Data processing | Python, CSV | 

## 5. Hardware Configuration

| Component | Purpose / connection | 
| ----- | ----- | 
| ESP32 development board | Reads sensor inputs, communicates with the backend, and controls relays | 
| 4-channel relay setup | Controls the eight campus zones | 
| ACS712 current sensor | Measures current; connected through the required signal-conditioning circuit to GPIO 34 | 
| PIR sensor | Detects occupancy; connected to GPIO 35 | 
| Status LEDs | Indicates system status; GPIO 22, 23, and 17 | 
| Buzzer | Provides an audible alert; GPIO 21 | 
| Push button | Provides a physical override; GPIO 4 | 
| 5V power supply | Supplies the low-voltage hardware as required | 

**Note:** Check the actual module ratings, wiring, common ground, relay active polarity, and ESP32 input-voltage limits before powering the circuit.

## 6. Backend API

| Method | Endpoint | Purpose | 
| ----- | ----- | ----- | 
| POST | `/api/telemetry` | Receives telemetry from the ESP32 | 
| GET | `/api/dashboard` | Returns dashboard information and forecast data | 
| POST | `/api/zones/{id}/toggle` | Toggles a selected zone | 
| GET | `/api/zones` | Retrieves configured zones | 
| POST | `/api/zones` | Adds or updates zone information | 
| GET | `/api/audit-logs/export` | Exports audit logs as CSV | 

## 7. Machine Learning and Analytics

* Generate or import historical electricity-demand data.

* Use a time-based 80/20 train-test split.

* Compare Baseline, Linear Regression, and Random Forest models.

* Select the best-performing model and save it as `best_model.pkl`.

* Generate 24-hour demand forecasts.

* Evaluate forecast performance using Mean Absolute Percentage Error (MAPE).

* Target MAPE: below 10%.

* Flag unusual night-time demand spikes through anomaly detection.

## 8. Team Responsibilities

| Team member | Main responsibilities | 
| ----- | ----- | 
| **Shiba** | Hardware setup and ESP32 programming; relay and LED wiring; ACS712 and PIR integration; physical override button; Wi-Fi reconnection; hardware testing and wiring safety | 
| **Sneha** | Backend development using FastAPI; SQLite database and zone configuration; telemetry and zone APIs; integration with ESP32; load-shedding and restoration logic; PIR idle rule; electricity cost calculation; authentication and audit-log export | 
| **Alisha** | Machine learning and data processing; synthetic data generation; model training and comparison; 24-hour forecasting service; anomaly detection; model evaluation and metrics | 
| **Priya** | Frontend development using React; dashboard UI and charts; live data polling; zone controls; alerts and audit-log display; AUTO/MANUAL mode; configurable load limit; CSV upload; savings KPI; optional voice-control interface | 

## 9. Project File Structure

The following are the main files and modules planned for the system:
The project is organized into modular directories to ensure clean separation of concerns:

```text
urjjasense-hackathon/
├── backend/
│   ├── app/
│   │   ├── __init__.py
│   │   ├── main.py             # Application entry point
│   │   ├── database.py         # DB connection & session management
│   │   ├── models.py           # SQLAlchemy table definitions
│   │   ├── schemas.py          # Pydantic data validation schemas
│   │   ├── crud.py             # Database CRUD operations
│   │   ├── api/                # API route handlers
│   │   │   ├── telemetry.py
│   │   │   └── zones.py
│   │   └── services/           # Business & ML logic
│   │       ├── energy_logic.py # Load shedding & PIR rules
│   │       ├── ml_bridge.py    # Integration with ML models
│   │       └── forecast.py     # Forecasting logic wrapper
│   ├── urjjasense.db           # SQLite database
│   └── requirements.txt
├── frontend/
├── ml/
└── hardware/

*This is a planned structure; update the paths and filenames to match the final repository implementation.*