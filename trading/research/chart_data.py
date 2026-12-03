"""Exporta los trades fuera de muestra de Lab a JSON para el visor (trading/viewer/).

Uso: python3 research/chart_data.py [results/AAAA-MM-DD]
Escribe viewer/trades.json: un objeto por línea dentro de un array.
"""
import glob, json, os, sys
import pandas as pd

root = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
run = sys.argv[1] if len(sys.argv) > 1 else sorted(glob.glob(os.path.join(root, "results", "20*")))[-1]
run = os.path.join(root, run) if not os.path.isabs(run) else run
board = pd.read_csv(os.path.join(run, "leaderboard.csv")).set_index("setup")

ts = lambda s: (s.astype("datetime64[s]").astype("int64")).tolist()
rows = []
for f in sorted(glob.glob(os.path.join(run, "trades_*.parquet"))):
    name = os.path.basename(f)[7:-8]
    d = pd.read_parquet(f).sort_values("exit_ts")
    b = board.loc[name] if name in board.index else None
    rows.append({
        "setup": name,
        "regime": None if b is None else b["regime"],
        "n": len(d),
        "total_pct": round(float(d["pnl_pct"].sum()), 2),
        "pf": None if b is None else round(float(b["pf"]), 3),
        "max_dd": None if b is None else round(float(b["max_dd"]), 2),
        "win_rate": round(float((d["pnl"] > 0).mean() * 100), 1),
        # columnas: entry_ts, exit_ts, side, entry, exit, sl, why, pnl_pct, r
        "trades": [list(t) for t in zip(ts(d["entry_ts"]), ts(d["exit_ts"]), d["side"].tolist(),
                   d["entry"].round(2).tolist(), d["exit"].round(2).tolist(), d["sl"].round(2).tolist(),
                   d["why"].tolist(), d["pnl_pct"].round(4).tolist(), d["r"].round(3).tolist())],
    })

out = os.path.join(root, "viewer", "trades.json")
with open(out, "w") as fh:
    fh.write("[\n" + ",\n".join(json.dumps(r, separators=(",", ":")) for r in rows) + "\n]\n")
print(f"{out}: {len(rows)} setups, {sum(r['n'] for r in rows)} trades ({os.path.basename(run)})")
