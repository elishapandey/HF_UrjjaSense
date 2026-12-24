import pandas as pd
import numpy as np
from sklearn.ensemble import RandomForestRegressor
from sklearn.linear_model import LinearRegression
from sklearn.metrics import mean_absolute_error, mean_squared_error, mean_absolute_percentage_error
import joblib
import json

def train_and_evaluate():
    print("Loading synthetic campus data...")
    df = pd.read_csv("ml/synthetic_campus_readings.csv")
    df["timestamp"] = pd.to_datetime(df["timestamp"])

    # Feature Engineering
    df["lag_1h"] = df["total_kw"].shift(1)
    df["lag_24h"] = df["total_kw"].shift(24)
    df["rolling_3h_mean"] = df["total_kw"].shift(1).rolling(window=3).mean()

    df = df.dropna().reset_index(drop=True)

    # Strict chronological 80/20 split
    split_idx = int(len(df) * 0.8)
    train_df = df.iloc[:split_idx]
    test_df = df.iloc[split_idx:]

    features = ["hour", "day_of_week", "is_weekend", "lag_1h", "lag_24h", "rolling_3h_mean"]
    X_train, y_train = train_df[features], train_df["total_kw"]
    X_test, y_test = test_df[features], test_df["total_kw"]

    print(f"Training samples: {len(X_train)} | Test samples: {len(X_test)}")

    # Models
    baseline_preds = X_test["lag_24h"]
    base_mae = mean_absolute_error(y_test, baseline_preds)
    base_rmse = np.sqrt(mean_squared_error(y_test, baseline_preds))
    base_mape = mean_absolute_percentage_error(y_test, baseline_preds) * 100

    lr = LinearRegression()
    lr.fit(X_train, y_train)
    lr_preds = lr.predict(X_test)
    lr_mae = mean_absolute_error(y_test, lr_preds)
    lr_rmse = np.sqrt(mean_squared_error(y_test, lr_preds))
    lr_mape = mean_absolute_percentage_error(y_test, lr_preds) * 100

    rf = RandomForestRegressor(n_estimators=100, max_depth=12, random_state=42)
    rf.fit(X_train, y_train)
    rf_preds = rf.predict(X_test)
    rf_mae = mean_absolute_error(y_test, rf_preds)
    rf_rmse = np.sqrt(mean_squared_error(y_test, rf_preds))
    rf_mape = mean_absolute_percentage_error(y_test, rf_preds) * 100

    print("\n--- Model Benchmark Results ---")
    print(f"Baseline      -> MAE: {base_mae:.2f} | RMSE: {base_rmse:.2f} | MAPE: {base_mape:.2f}%")
    print(f"Linear Reg    -> MAE: {lr_mae:.2f} | RMSE: {lr_rmse:.2f} | MAPE: {lr_mape:.2f}%")
    print(f"Random Forest -> MAE: {rf_mae:.2f} | RMSE: {rf_rmse:.2f} | MAPE: {rf_mape:.2f}%")

    # Save best model
    model_path = "ml/best_model.pkl"
    joblib.dump(rf, model_path)
    print(f"\nSaved best model to '{model_path}'")

    # Save metrics JSON
    metrics = {
        "model_name": "RandomForestRegressor",
        "source": "SIMULATED",
        "mae": round(rf_mae, 2),
        "rmse": round(rf_rmse, 2),
        "mape": round(rf_mape, 2),
        "comparison": [
            {"model": "Baseline", "mae": round(base_mae, 2), "mape": round(base_mape, 2)},
            {"model": "Linear Regression", "mae": round(lr_mae, 2), "mape": round(lr_mape, 2)},
            {"model": "Random Forest", "mae": round(rf_mae, 2), "mape": round(rf_mape, 2)}
        ]
    }
    with open("ml/model_metrics.json", "w") as f:
        json.dump(metrics, f, indent=4)
    print("Saved 'ml/model_metrics.json'")

if __name__ == "__main__":
    train_and_evaluate()
