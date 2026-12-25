"""
UrjaSense - ESP32 Telemetry & Relay Echo Simulator
Simulates ESP32 sending readings every 1.5s and echoing backend target_relays
to confirm Pending -> ON/OFF states for UI & Voice control.
"""
import time
import requests

API_URL = "http://127.0.0.1:8000/api/telemetry"

# Initial physical states: 8 zones default to False (OFF)
current_relays = [False] * 8

print("🚀 UrjaSense ESP32 Simulator running...")
print(f"📡 Sending telemetry to {API_URL} every 1.5 seconds.")
print("Press Ctrl + C to stop.\n")

while True:
    payload = {
        "voltage": 229.4,
        "current": 14.8,
        "power_w": 3395.0,
        "motion_detected": True,
        "relay_states": [1 if r else 0 for r in current_relays],
        "source": "SIMULATED"
    }

    try:
        response = requests.post(API_URL, json=payload, timeout=5)
        if response.status_code == 200:
            data = response.json()
            targets = data.get("target_relays", current_relays)
            
            # Echo backend command: physical relays switch to target
            if targets != current_relays:
                print(f" State Switch Confirmed: {current_relays} -> {targets}")
                current_relays = list(targets)
            else:
                print(f" Telemetry heartbeat synced. Relays: {current_relays}")
        else:
            print(f" Server returned status {response.status_code}: {response.text}")
    except requests.exceptions.RequestException as e:
        print(f" Connection error: {e}")

    time.sleep(1.5)