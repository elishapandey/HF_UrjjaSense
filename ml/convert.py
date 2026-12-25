import os
import pandas as pd
import numpy as np

def find_file(keyword):
    """Finds any file in the current directory matching the keyword."""
    files = [f for f in os.listdir(".") if keyword.lower() in f.lower()]
    if not files:
        raise FileNotFoundError(f"Could not find any file with '{keyword}' in its name!")
    # Pick the most likely match
    print(f"Found '{keyword}' file: {files[0]}")
    return files[0]

# Automatically find both files regardless of whether they end in .csv or .txt
meta_filename = find_file("metadata")
elec_filename = find_file("electricity")

print("\nLoading files (this may take 5-10 seconds for large meter data)...")
meta = pd.read_csv(meta_filename)
elec = pd.read_csv(elec_filename)
print("Files loaded successfully!")

print("\nSelecting 5 real college buildings from 'Cockatoo' campus (Slide 2)...")
selected_buildings = {
    1: ("Computer Labs",      "Cockatoo_science_Rex"),
    2: ("Classrooms",         "Cockatoo_education_Laurence"),
    3: ("Offices",            "Cockatoo_office_Rodney"),
    4: ("Workshops",          "Cockatoo_education_Julio"),
    5: ("Hostels & Canteens", "Cockatoo_lodging_Katharine"),
}

elec["timestamp"] = pd.to_datetime(elec["timestamp"])
building_cols = [b[1] for b in selected_buildings.values()]

# Take the last 60 days (1440 hours) and fill any empty gaps
clean_data = elec[["timestamp"] + building_cols].ffill().bfill().tail(60 * 24)

print("Scaling power demand to ~44 kW peak (Slide 17: limit 41 kW, shed at 35 kW)...")
raw_peak = clean_data[building_cols].sum(axis=1).max()
scale_factor = 44.0 / raw_peak

rows = []
reading_id = 1
np.random.seed(42)

for _, r in clean_data.iterrows():
    for zone_id, (zone_name, b_col) in selected_buildings.items():
        power_kw = round(max(0.2, float(r[b_col]) * scale_factor), 2)
        voltage = round(np.random.normal(230.0, 2.0), 1)
        # Current formula: I = (P * 1000) / (V * pf) where power factor = 0.85
        current = round((power_kw * 1000) / (voltage * 0.85), 2)

        rows.append({
            "reading_id": reading_id,
            "zone_id": zone_id,
            "zone_name": zone_name,
            "timestamp": r["timestamp"].strftime("%Y-%m-%d %H:%M:%S"),
            "power": power_kw,
            "voltage": voltage,
            "current": current
        })
        reading_id += 1

output_df = pd.DataFrame(rows)
output_df.to_csv("smartgrid_campus_readings.csv", index=False)

print("\n=======================================================")
print("SUCCESS!")
print(f"-> Created 'smartgrid_campus_readings.csv' with {len(output_df)} rows.")
print(f"-> Campus Peak Demand: {round(output_df.groupby('timestamp')['power'].sum().max(), 2)} kW")
print("=======================================================")