import pandas as pd
import numpy as np
from datetime import datetime, timedelta

def generate_synthetic_campus_data(days=30):
    np.random.seed(42)
    start_date = datetime.now() - timedelta(days=days)
    timestamps = [start_date + timedelta(hours=i) for i in range(days * 24)]

    data = []
    for ts in timestamps:
        hour = ts.hour
        is_weekend = ts.weekday() >= 5

        # Base campus demand profile (kW) matching Slide 3 & Master Reference
        if 0 <= hour <= 5:   # Night baseline
            base = np.random.normal(11.5, 1.2)
        elif 6 <= hour <= 8: # Morning ramp up
            base = np.random.normal(22.0, 2.0)
        elif 9 <= hour <= 12: # Morning academic peak
            base = np.random.normal(31.5, 2.5)
        elif 13 <= hour <= 15: # Lunch dip
            base = np.random.normal(25.0, 2.0)
        elif 16 <= hour <= 18: # Afternoon workshops & offices
            base = np.random.normal(33.0, 2.8)
        elif 19 <= hour <= 21: # Evening Hostel Peak
            base = np.random.normal(39.5, 3.0)
        else: # Late night wind-down
            base = np.random.normal(16.0, 1.5)

        if is_weekend and (8 <= hour <= 18):
            base *= 0.65

        total_kw = round(max(5.0, min(55.0, base + np.random.normal(0, 1.0))), 2)

        data.append({
            "timestamp": ts.strftime("%Y-%m-%d %H:00:00"),
            "hour": hour,
            "day_of_week": ts.weekday(),
            "is_weekend": int(is_weekend),
            "total_kw": total_kw,
            "source": "SIMULATED"
        })

    df = pd.DataFrame(data)
    df.to_csv("ml/synthetic_campus_readings.csv", index=False)
    print(f"Generated {len(df)} simulated hourly rows in 'ml/synthetic_campus_readings.csv'")
    return df

if __name__ == "__main__":
    generate_synthetic_campus_data()