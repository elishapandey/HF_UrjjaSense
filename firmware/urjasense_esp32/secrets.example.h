// Copy this file, name the copy "secrets.h", and fill in your values.
// secrets.h is ignored by git because the repo is public.
#pragma once

#define WIFI_SSID     "your-hotspot-name"
#define WIFI_PASSWORD "your-hotspot-password"

// The laptop running the backend, on the SAME hotspot. Not 127.0.0.1.
// Find it with "ipconfig" on Windows (IPv4 Address).
#define SERVER_URL    "http://192.168.43.100:8000/api/telemetry"
