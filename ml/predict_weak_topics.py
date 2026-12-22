"""
Study Hub — Weak-Topic Prediction (Starter ML Script)
-----------------------------------------------------
NOTE: This script uses CLEARLY LABELLED SYNTHETIC SAMPLE DATA
(ml/sample_topic_metrics.csv). It is for learning how to train,
compare, and evaluate a simple classifier — NOT real student data.

How to run (using a virtual environment, not global pip):
    cd study-hub/ml
    python -m venv .venv
    .venv\\Scripts\\Activate.ps1      # macOS/Linux: source .venv/bin/activate
    pip install -r requirements.txt
    python predict_weak_topics.py
"""

from pathlib import Path

import pandas as pd
from sklearn.compose import ColumnTransformer
from sklearn.dummy import DummyClassifier
from sklearn.ensemble import RandomForestClassifier
from sklearn.impute import SimpleImputer
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import (
    accuracy_score,
    classification_report,
    confusion_matrix,
    f1_score,
    roc_auc_score,
)
from sklearn.model_selection import StratifiedKFold, cross_val_score, train_test_split
from sklearn.pipeline import Pipeline
from sklearn.preprocessing import OneHotEncoder, StandardScaler

DATA_PATH = Path(__file__).parent / "sample_topic_metrics.csv"

NUMERIC_FEATURES = [
    "quiz_accuracy",       # 0.0 to 1.0 (fraction answered correctly)
    "due_flashcard_ratio", # 0.0 to 1.0 (fraction overdue for review)
    "avg_ease_factor",     # ~1.3 (hard) to 3.0+ (easy)
    "days_since_study",    # days since last focus session
    "study_hours_14d",     # total focus hours in the last 14 days
    "quiz_attempts_count", # number of quizzes taken on this topic
]
CATEGORICAL_FEATURES = ["subject"]
TARGET = "is_weak"  # 1 = Weak (needs focus), 0 = Not weak (on track / moderate)


def build_preprocessor() -> ColumnTransformer:
    """
    Preprocessing pipeline fitted ONLY on training data to avoid data leakage.
    - Numeric missing values -> median imputation + standardization
    - Subject name -> most_frequent imputation + one-hot encoding
    """
    numeric_pipe = Pipeline(
        steps=[
            ("imputer", SimpleImputer(strategy="median")),
            ("scaler", StandardScaler()),
        ]
    )
    categorical_pipe = Pipeline(
        steps=[
            ("imputer", SimpleImputer(strategy="most_frequent")),
            ("encoder", OneHotEncoder(handle_unknown="ignore")),
        ]
    )
    return ColumnTransformer(
        transformers=[
            ("num", numeric_pipe, NUMERIC_FEATURES),
            ("cat", categorical_pipe, CATEGORICAL_FEATURES),
        ]
    )


def main() -> None:
    print("=" * 64)
    print("WARNING: Using SYNTHETIC SAMPLE DATA (ml/sample_topic_metrics.csv)")
    print("Replace with your real exported study metrics before relying on it.")
    print("=" * 64)

    # 1. Load & inspect data quality
    df = pd.read_csv(DATA_PATH)
    print(f"\nLoaded {len(df)} rows and {len(df.columns)} columns.")
    print("\nMissing values per column:")
    print(df.isna().sum())

    # Drop rows missing the target label (cannot supervise without a label)
    before = len(df)
    df = df.dropna(subset=[TARGET]).copy()
    if len(df) < before:
        print(f"Dropped {before - len(df)} rows with missing target '{TARGET}'.")

    # Sanity check: remove impossible quiz_accuracy values if any exist
    valid_mask = df["quiz_accuracy"].isna() | df["quiz_accuracy"].between(0.0, 1.0)
    if (~valid_mask).sum() > 0:
        print(f"Dropped {(~valid_mask).sum()} invalid rows (quiz_accuracy outside 0..1).")
        df = df[valid_mask].copy()

    df[TARGET] = df[TARGET].astype(int)
    print("\nTarget balance (1 = Weak, 0 = Not weak):")
    print(df[TARGET].value_counts().rename(index={0: "Not weak (0)", 1: "Weak (1)"}))

    # 2. Split BEFORE fitting any imputer/scaler (prevents data leakage!)
    X = df[NUMERIC_FEATURES + CATEGORICAL_FEATURES]
    y = df[TARGET]

    X_train, X_test, y_train, y_test = train_test_split(
        X,
        y,
        test_size=0.25,
        random_state=42,
        stratify=y,
    )
    print(f"\nTrain rows: {len(X_train)} | Test rows: {len(X_test)}")

    # 3. Compare a naive baseline, an interpretable linear model, and a tree model
    models = {
        "Naive Baseline (Majority Class)": DummyClassifier(strategy="most_frequent"),
        "Logistic Regression": LogisticRegression(max_iter=1000, random_state=42),
        "Random Forest": RandomForestClassifier(
            n_estimators=200,
            max_depth=5,
            random_state=42,
        ),
    }

    cv = StratifiedKFold(n_splits=5, shuffle=True, random_state=42)
    fitted_pipelines = {}

    for name, estimator in models.items():
        pipe = Pipeline(
            steps=[
                ("prep", build_preprocessor()),
                ("model", estimator),
            ]
        )

        # Cross-validation F1 on training split only
        cv_f1 = cross_val_score(pipe, X_train, y_train, cv=cv, scoring="f1")

        # Fit on full training split, evaluate once on untouched test split
        pipe.fit(X_train, y_train)
        fitted_pipelines[name] = pipe

        y_pred = pipe.predict(X_test)
        y_proba = (
            pipe.predict_proba(X_test)[:, 1]
            if hasattr(pipe, "predict_proba")
            else None
        )

        print("\n" + "-" * 64)
        print(f"Model: {name}")
        print(f"  5-fold CV F1 (train): {cv_f1.mean():.3f} (+/- {cv_f1.std():.3f})")
        print(f"  Test Accuracy:        {accuracy_score(y_test, y_pred):.3f}")
        print(f"  Test F1 (Weak class): {f1_score(y_test, y_pred, zero_division=0):.3f}")
        if y_proba is not None and len(set(y_test)) == 2:
            print(f"  Test ROC-AUC:         {roc_auc_score(y_test, y_proba):.3f}")
        print("  Confusion Matrix [rows=actual 0/1, cols=pred 0/1]:")
        print(confusion_matrix(y_test, y_pred))
        print("  Classification Report:")
        print(classification_report(y_test, y_pred, zero_division=0))

    # 4. Inspect which features push Logistic Regression toward "Weak"
    lr_pipe = fitted_pipelines["Logistic Regression"]
    feature_names = lr_pipe.named_steps["prep"].get_feature_names_out()
    coefs = lr_pipe.named_steps["model"].coef_[0]
    importance = (
        pd.DataFrame({"feature": feature_names, "weight": coefs})
        .sort_values(by="weight", key=abs, ascending=False)
        .head(8)
    )
    print("\nTop Logistic Regression weights (+ means more likely Weak):")
    print(importance.to_string(index=False))

    # 5. Example prediction on a brand-new sample topic
    new_topic = pd.DataFrame(
        [
            {
                "subject": "Data Structures",
                "quiz_accuracy": 0.42,
                "due_flashcard_ratio": 0.65,
                "avg_ease_factor": 1.85,
                "days_since_study": 9,
                "study_hours_14d": 1.2,
                "quiz_attempts_count": 3,
            }
        ]
    )
    weak_prob = lr_pipe.predict_proba(new_topic)[0, 1]
    print(f"\nSample prediction for Data Structures topic:")
    print(f"  Predicted probability of being weak: {weak_prob:.1%}")


if __name__ == "__main__":
    main()
