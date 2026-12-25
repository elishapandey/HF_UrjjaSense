from backend.app.services.forecast import forecast_engine

res = forecast_engine.predict_next_24h(28.0)

print("\n==============================")
print("   FORECAST SERVICE TEST      ")
print("==============================")
print(f"Test Latency     : {res['latency_ms']} ms (Requirement < 200 ms)")
print(f"Target Met (<200ms): {res['latency_ms'] < 200}")
print(f"Peak Detected    : {res['peak_detected']} ({res['peak_hour']})")
print(f"Sample Forecast  : {res['forecast'][0]}")
print("==============================")
print("SCRIPT REACHED END SUCCESSFULLY")