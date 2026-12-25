"""
UrjaSense - ESP32 Telemetry & Relay Echo Simulator
Simulates ESP32 sending readings every 1.5s with device_id and dict relay_states.
Echoes backend target_relays to confirm Pending -> ON/OFF states in the UI.
"""
import time
import requests

API_URL = "http://127.0.0.1:8000/api/telemetry"

# Same start as the ESP32: the 4 zones are ON, the 4 device groups are OFF
current_relays = {
    "1": True,   # Security & Server Room
    "6": True,   # Campus Canteen
    "7": True,   # Admin & Offices
    "4": True,   # Computer Lab
    "8": False,  # ACs
    "2": False,  # Fans
    "3": False,  # Bulbs (PIR)
    "5": False,  # TVs
}

print("🚀 UrjaSense ESP32 Simulator running...")
print(f"📡 Sending telemetry to {API_URL} every 1.5 seconds.")
print("Press Ctrl + C to stop.\n")

while True:
    payload = {
        "device_id": "esp32-campus-main",
        "voltage": 229.4,
        "current": 14.8,
        "power": 3395.0,
        "motion_detected": True,
        "relay_states": current_relays,
        "source": "SIMULATED"
    }

    try:
        response = requests.post(API_URL, json=payload, timeout=5)
        if response.status_code == 200:
            data = response.json()
            targets = data.get("target_relays")

            # Handle targets returned as dict {"1": True, ...} or list [True, ...]
            new_relays = dict(current_relays)
            if isinstance(targets, dict):
                for k, v in targets.items():
                    new_relays[str(k)] = bool(v)
            elif isinstance(targets, list):
                for idx, v in enumerate(targets):
                    new_relays[str(idx + 1)] = bool(v)

            if new_relays != current_relays:
                print(f"🔄 State Switch Confirmed: {current_relays} -> {new_relays}")
                current_relays = new_relays
            else:
                on_zones = [k for k, v in current_relays.items() if v]
                print(f"💚 Heartbeat synced (200 OK). Active Zones: {on_zones}")
        else:
            print(f"⚠️ Status {response.status_code}: {response.text}")
    except requests.exceptions.RequestException as e:
        print(f"❌ Connection error: {e}")

    time.sleep(1.5)