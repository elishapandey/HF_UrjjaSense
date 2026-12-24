import json
import joblib
import numpy as np
import pandas as pd
from sklearn.ensemble import RandomForestRegressor
from sklearn.linear_model import LinearRegression
from sklearn.metrics import mean_absolute_error, mean_absolute_percentage_error, mean_squared_error


def train_and_evaluate():
    df = pd.read_csv("ml/synthetic_campus_readings.csv")
    df["timestamp"] = pd.to_datetime(df["timestamp"])

    dataset_stats = {
        "total_rows": int(len(df)),
        "start_time": df["timestamp"].min().strftime("%Y-%m-%d %H:%M"),
        "end_time": df["timestamp"].max().strftime("%Y-%m-%d %H:%M"),
        "min_kw": round(float(df["total_kw"].min()), 2),
        "mean_kw": round(float(df["total_kw"].mean()), 2),
        "max_kw": round(float(df["total_kw"].max()), 2),
        "source": "SIMULATED",
    }

    # Leak-free lag & rolling features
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

    dataset_stats["train_rows"] = int(len(X_train))
    dataset_stats["test_rows"] = int(len(X_test))

    # 1. Baseline
    base_preds = X_test["lag_24h"]
    base_mae = float(mean_absolute_error(y_test, base_preds))
    base_rmse = float(np.sqrt(mean_squared_error(y_test, base_preds)))
    base_mape = float(mean_absolute_percentage_error(y_test, base_preds) * 100)

    # 2. Linear Regression
    lr = LinearRegression()
    lr.fit(X_train, y_train)
    lr_preds = lr.predict(X_test)
    lr_mae = float(mean_absolute_error(y_test, lr_preds))
    lr_rmse = float(np.sqrt(mean_squared_error(y_test, lr_preds)))
    lr_mape = float(mean_absolute_percentage_error(y_test, lr_preds) * 100)

    # 3. Random Forest Regressor
    rf = RandomForestRegressor(n_estimators=100, max_depth=12, random_state=42)
    rf.fit(X_train, y_train)
    rf_preds = rf.predict(X_test)
    rf_mae = float(mean_absolute_error(y_test, rf_preds))
    rf_rmse = float(np.sqrt(mean_squared_error(y_test, rf_preds)))
    rf_mape = float(mean_absolute_percentage_error(y_test, rf_preds) * 100)

    joblib.dump(rf, "ml/best_model.pkl")

    feature_importances = sorted(
        [
            {"feature": fname, "importance_pct": round(float(imp) * 100, 2)}
            for fname, imp in zip(features, rf.feature_importances_)
        ],
        key=lambda x: x["importance_pct"],
        reverse=True,
    )

    metrics = {
        "model_name": "RandomForestRegressor",
        "source": "SIMULATED",
        "mae": round(rf_mae, 2),
        "rmse": round(rf_rmse, 2),
        "mape": round(rf_mape, 2),
        "model_params": {
            "n_estimators": 100,
            "max_depth": 12,
            "split": "80/20 Chronological",
            "features": features,
        },
        "dataset_stats": dataset_stats,
        "feature_importances": feature_importances,
        "comparison": [
            {"model": "Naive Baseline", "mae": round(base_mae, 2), "rmse": round(base_rmse, 2), "mape": round(base_mape, 2)},
            {"model": "Linear Regression", "mae": round(lr_mae, 2), "rmse": round(lr_rmse, 2), "mape": round(lr_mape, 2)},
            {"model": "Random Forest", "mae": round(rf_mae, 2), "rmse": round(rf_rmse, 2), "mape": round(rf_mape, 2)},
        ],
    }

    with open("ml/model_metrics.json", "w", encoding="utf-8") as f:
        json.dump(metrics, f, indent=4)

    print(f"Trained! RF MAE={metrics['mae']} kW | RMSE={metrics['rmse']} kW | MAPE={metrics['mape']}%")


if __name__ == "__main__":
    train_and_evaluate()