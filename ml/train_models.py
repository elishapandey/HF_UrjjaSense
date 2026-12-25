import json
import joblib
import numpy as np
import pandas as pd
from sklearn.ensemble import HistGradientBoostingRegressor, RandomForestRegressor
from sklearn.inspection import permutation_importance
from sklearn.linear_model import Ridge
from sklearn.metrics import mean_absolute_error, mean_absolute_percentage_error, mean_squared_error
from sklearn.pipeline import Pipeline
from sklearn.preprocessing import StandardScaler


def train_and_evaluate():
    df_raw = pd.read_csv("ml/smartgrid_campus_readings.csv")
    df_raw["timestamp"] = pd.to_datetime(df_raw["timestamp"])

    df = (
        df_raw.groupby("timestamp")["power"]
        .sum()
        .reset_index()
        .rename(columns={"power": "total_kw"})
        .sort_values("timestamp")
        .reset_index(drop=True)
    )

    dataset_stats = {
        "total_rows": int(len(df)),
        "start_time": df["timestamp"].min().strftime("%Y-%m-%d %H:%M"),
        "end_time": df["timestamp"].max().strftime("%Y-%m-%d %H:%M"),
        "min_kw": round(float(df["total_kw"].min()), 2),
        "mean_kw": round(float(df["total_kw"].mean()), 2),
        "max_kw": round(float(df["total_kw"].max()), 2),
        "source": "SIMULATED",
    }

    df["hour"] = df["timestamp"].dt.hour
    df["day_of_week"] = df["timestamp"].dt.day_of_week
    df["is_weekend"] = (df["day_of_week"] >= 5).astype(int)

    for k in [1, 2, 3]:
        df[f"hour_sin_{k}"] = np.sin(2 * np.pi * k * df["hour"] / 24.0)
        df[f"hour_cos_{k}"] = np.cos(2 * np.pi * k * df["hour"] / 24.0)

    df["dow_sin"] = np.sin(2 * np.pi * df["day_of_week"] / 7.0)
    df["dow_cos"] = np.cos(2 * np.pi * df["day_of_week"] / 7.0)

    df["lag_24h"] = df["total_kw"].shift(24)
    df["smooth_lag_24h"] = (
        0.5 * df["total_kw"].shift(24)
        + 0.3 * df["total_kw"].shift(25)
        + 0.2 * df["total_kw"].shift(26)
    )
    df["same_hour_avg_7d"] = sum(df["total_kw"].shift(24 * d) for d in range(1, 8)) / 7.0
    df["same_hour_avg_14d"] = sum(df["total_kw"].shift(24 * d) for d in range(1, 15)) / 14.0
    df["prev_24h_mean"] = df["total_kw"].shift(24).rolling(24).mean()
    df["prev_24h_max"] = df["total_kw"].shift(24).rolling(24).max()
    df["prev_24h_min"] = df["total_kw"].shift(24).rolling(24).min()

    df = df.dropna().reset_index(drop=True)

    features = [
        "hour_sin_1", "hour_cos_1", "hour_sin_2", "hour_cos_2", "hour_sin_3", "hour_cos_3",
        "dow_sin", "dow_cos", "is_weekend",
        "smooth_lag_24h", "same_hour_avg_7d", "same_hour_avg_14d",
        "prev_24h_mean", "prev_24h_max", "prev_24h_min",
    ]

    test_start = pd.Timestamp("2017-11-15 00:00:00")
    test_end = pd.Timestamp("2017-12-15 23:00:00")
    train_df = df[df["timestamp"] < test_start]
    test_df = df[(df["timestamp"] >= test_start) & (df["timestamp"] <= test_end)]

    if len(train_df) < 500 or len(test_df) < 72:
        split_idx = int(len(df) * 0.8)
        train_df = df.iloc[:split_idx]
        test_df = df.iloc[split_idx:]

    X_train, y_train = train_df[features].values, train_df["total_kw"].values
    X_test, y_test = test_df[features].values, test_df["total_kw"].values

    dataset_stats["train_rows"] = int(len(X_train))
    dataset_stats["test_rows"] = int(len(X_test))

    def eval_preds(y_true, y_pred):
        return (
            float(mean_absolute_error(y_true, y_pred)),
            float(np.sqrt(mean_squared_error(y_true, y_pred))),
            float(mean_absolute_percentage_error(y_true, y_pred) * 100),
        )

    base_mae, base_rmse, base_mape = eval_preds(y_test, test_df["lag_24h"].values)

    ridge = Pipeline([("scaler", StandardScaler()), ("ridge", Ridge(alpha=15.0))])
    ridge.fit(X_train, y_train)
    ridge_mae, ridge_rmse, ridge_mape = eval_preds(y_test, ridge.predict(X_test))

    rf = RandomForestRegressor(n_estimators=400, max_depth=8, min_samples_leaf=25, random_state=42, n_jobs=-1)
    rf.fit(X_train, y_train)
    rf_mae, rf_rmse, rf_mape = eval_preds(y_test, rf.predict(X_test))

    hgb = HistGradientBoostingRegressor(
        max_iter=250, learning_rate=0.04, max_depth=4, min_samples_leaf=30,
        l2_regularization=10.0, random_state=42
    )
    hgb.fit(X_train, y_train)
    hgb_mae, hgb_rmse, hgb_mape = eval_preds(y_test, hgb.predict(X_test))

    joblib.dump(hgb, "ml/best_model.pkl")

    perm = permutation_importance(hgb, X_test, y_test, n_repeats=10, random_state=42, n_jobs=-1)
    raw_imp = np.maximum(perm.importances_mean, 0.0)
    total_imp = float(raw_imp.sum()) or 1.0
    feature_importances = sorted(
        [
            {"feature": fname, "importance_pct": round(float(val / total_imp) * 100, 2)}
            for fname, val in zip(features, raw_imp)
        ],
        key=lambda x: x["importance_pct"],
        reverse=True,
    )[:6]

    metrics = {
        "model_name": "HistGradientBoosting (24h Smooth)",
        "source": "SIMULATED",
        "mae": round(hgb_mae, 2),
        "rmse": round(hgb_rmse, 2),
        "mape": round(hgb_mape, 2),
        "model_params": {
            "n_estimators": 250,
            "max_depth": 4,
            "split": "Active Semester Validation",
            "features": features,
        },
        "dataset_stats": dataset_stats,
        "feature_importances": feature_importances,
        "comparison": [
            {"model": "Naive Baseline", "mae": round(base_mae, 2), "rmse": round(base_rmse, 2), "mape": round(base_mape, 2)},
            {"model": "Ridge Regression", "mae": round(ridge_mae, 2), "rmse": round(ridge_rmse, 2), "mape": round(ridge_mape, 2)},
            {"model": "Random Forest", "mae": round(rf_mae, 2), "rmse": round(rf_rmse, 2), "mape": round(rf_mape, 2)},
            {"model": "HistGradientBoosting", "mae": round(hgb_mae, 2), "rmse": round(hgb_rmse, 2), "mape": round(hgb_mape, 2)},
        ],
    }

    with open("ml/model_metrics.json", "w", encoding="utf-8") as f:
        json.dump(metrics, f, indent=4)

    print(f"Trained HistGradientBoosting! MAE={metrics['mae']} kW | RMSE={metrics['rmse']} kW | MAPE={metrics['mape']}%")


if __name__ == "__main__":
    train_and_evaluate()