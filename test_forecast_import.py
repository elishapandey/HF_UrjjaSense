import sys
import os
import importlib.util

# Directly load forecast.py as a module by its absolute path
file_path = os.path.join(os.path.dirname(__file__), "backend", "app", "services", "forecast.py")
spec = importlib.util.spec_from_file_location("forecast_module", file_path)
forecast_module = importlib.util.module_from_spec(spec)
sys.modules["forecast_module"] = forecast_module
spec.loader.exec_module(forecast_module)

if __name__ == "__main__":
    print("Direct module load successful!")
    # Use the global instance defined in forecast.py
    res = forecast_module.forecast_engine.predict_next_24h(28.0)
    
    print("\n==============================")
    print("   FORECAST SERVICE TEST      ")
    print("==============================")
    print(f"Test Latency     : {res['latency_ms']} ms (Requirement < 200 ms)")
    print(f"Target Met (<200ms): {res['latency_ms'] < 200}")
    print(f"Peak Detected    : {res['peak_detected']} ({res['peak_hour']})")
    print(f"Sample Forecast  : {res['forecast'][0]}")
    print("==============================")
    print("SCRIPT REACHED END SUCCESSFULLY")