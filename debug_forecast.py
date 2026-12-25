file_path = "backend/app/services/forecast.py"
with open(file_path, "r") as f:
    content = f.read()

print(f"--- START OF FILE: {file_path} ---")
print(content)
print(f"--- END OF FILE ---")

if "forecast_engine = ForecastService()" in content:
    print("\nSUCCESS: The file contains the forecast_engine definition!")
else:
    print("\nERROR: The file is missing the 'forecast_engine = ForecastService()' line!")