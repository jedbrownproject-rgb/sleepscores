"""SleepScores 24-month financial model (AUD). Every input is an assumption unless marked MEASURED."""
import csv, copy, json

AUD = 1.55
BASE = dict(
    months=24,
    seed_users=50,                 # the 20-friend test grows into the first cohort
    social_new_m1=150,             # new users/month from our own posts in month 1
    social_growth=0.12,            # monthly growth of social acquisition
    k_month=0.15,                  # new users each active user brings in per month (viral)
    churn=0.25,                    # share of active users lost each month
    photos_per_user=20,
    ai_per_photo=0.000215 * AUD,   # MEASURED in-app 2026-12-26 (USD 0.000215)
    api_share_end=0.35,            # share of nightly scores via wearable APIs by month 24 (ramps from month 6)
    pro_conv=0.015, pro_price=3.99, pro_annual_mix=0.4,   # annual = A$29.99/yr
    crews_per_1k=2.0, crew_price=19.0, founding_months=6, founding_price=9.0,
    workplaces_per_10k=1.0, workplace_mrr=150.0,
    sponsor_per_active=0.10, sponsor_min_active=5000,      # A$/active user/month once audience exists
    affiliate_per_active=0.01,
    stripe_pct=0.029, stripe_fixed=0.30,
    team_cost=0.0,                 # founder/contractor pay per month (0 = founder-run)
)

def fixed_costs(active, m):
    c = 2.0                                         # domain amortised
    if m >= 2: c += 31                             # Vercel Pro (US$20)
    if m >= 3: c += 23                             # ManyChat (US$15)
    c += 0 if active < 3000 else 31                # Resend paid (US$20)
    c += 0 if active < 40000 else 39               # Supabase Pro (US$25)
    if active >= 100000: c += 300 + active * 0.002 # extra compute/bandwidth at scale
    return c

def run(p):
    rows, active, prev_new, cash = [], p["seed_users"], p["seed_users"], 0.0
    for m in range(1, p["months"] + 1):
        social = p["social_new_m1"] * (1 + p["social_growth"]) ** (m - 1)
        viral = active * p["k_month"]
        new = social + viral
        active = active * (1 - p["churn"]) + new
        api_share = 0 if m < 6 else p["api_share_end"] * min(1, (m - 5) / (p["months"] - 5))
        ai = active * p["photos_per_user"] * (1 - api_share) * p["ai_per_photo"]
        fx = fixed_costs(active, m)
        # revenue (prices GST-inclusive)
        pro_users = active * p["pro_conv"] if m >= 3 else 0
        pro_rev = pro_users * ((1 - p["pro_annual_mix"]) * p["pro_price"] + p["pro_annual_mix"] * 29.99 / 12)
        crews = active / 1000 * p["crews_per_1k"]
        crew_price = p["founding_price"] if m <= p["founding_months"] else p["crew_price"]
        crew_rev = crews * crew_price
        work_rev = active / 10000 * p["workplaces_per_10k"] * p["workplace_mrr"] if m >= 4 else 0
        spon_rev = active * p["sponsor_per_active"] if active >= p["sponsor_min_active"] else 0
        aff_rev = active * p["affiliate_per_active"]
        gross = pro_rev + crew_rev + work_rev + spon_rev + aff_rev
        txns = pro_users + crews + (active / 10000 * p["workplaces_per_10k"])
        fees = (pro_rev + crew_rev + work_rev) * p["stripe_pct"] + txns * p["stripe_fixed"]
        annualised = gross * 12
        gst = gross / 11 if annualised > 75000 else 0
        revenue = gross - gst
        costs = ai + fx + fees + p["team_cost"]
        profit = revenue - costs
        cash += profit
        rows.append(dict(month=m, active=round(active), new=round(new), revenue=round(revenue), costs=round(costs),
                         ai=round(ai), fixed=round(fx), fees=round(fees), profit=round(profit), cash=round(cash),
                         recurring_share=round((pro_rev + crew_rev + work_rev) / gross, 2) if gross else 0))
    return rows

SCEN = {
    "Bad": dict(social_new_m1=60, social_growth=0.05, k_month=0.05, churn=0.40, pro_conv=0.005, crews_per_1k=0.5, workplaces_per_10k=0, sponsor_per_active=0.03, affiliate_per_active=0.003),
    "Base": {},
    "Good": dict(social_new_m1=300, social_growth=0.18, k_month=0.30, churn=0.15, pro_conv=0.03, crews_per_1k=3, workplaces_per_10k=2, sponsor_per_active=0.2, affiliate_per_active=0.02),
}
out = {}
for name, over in SCEN.items():
    p = copy.deepcopy(BASE); p.update(over)
    rows = run(p)
    out[name] = rows
    with open(f"./{name.lower()}.csv", "w", newline="") as f:
        w = csv.DictWriter(f, fieldnames=rows[0].keys()); w.writeheader(); w.writerows(rows)

def summary(rows):
    be = next((r["month"] for r in rows if r["profit"] > 0), None)
    low = min(r["cash"] for r in rows)
    pick = {m: rows[m - 1] for m in (3, 6, 12, 18, 24)}
    return be, low, pick
for name, rows in out.items():
    be, low, pick = summary(rows)
    print(f"\n## {name}: first profitable month {be}, lowest cash {low}")
    for m, r in pick.items():
        print(f"  m{m}: active {r['active']:>8} | revenue {r['revenue']:>7} | costs {r['costs']:>6} (AI {r['ai']}, fixed {r['fixed']}, fees {r['fees']}) | profit {r['profit']:>7} | cash {r['cash']:>8} | recurring {r['recurring_share']}")

# with a paid team (founder salary) – when does it cover A$8k/month?
for name in out:
    p = copy.deepcopy(BASE); p.update(SCEN[name]); p["team_cost"] = 8000
    rows = run(p)
    be = next((r["month"] for r in rows if r["profit"] > 0), None)
    print(f"\nWith A$8k/mo team cost — {name}: first profitable month {be}, lowest cash {min(r['cash'] for r in rows)}, m24 profit {rows[-1]['profit']}")

# sensitivity on Base month-24 profit: each input x0.5 and x1.5
base24 = out["Base"][-1]["profit"]
print(f"\nSensitivity (Base m24 profit {base24}):")
sens = []
for k in ["k_month", "churn", "social_growth", "pro_conv", "crews_per_1k", "sponsor_per_active", "ai_per_photo", "photos_per_user"]:
    res = []
    for f in (0.5, 1.5):
        p = copy.deepcopy(BASE); p[k] = BASE[k] * f
        res.append(run(p)[-1]["profit"])
    sens.append((k, res[0], res[1], abs(res[1] - res[0])))
for k, lo, hi, sp in sorted(sens, key=lambda x: -x[3]):
    print(f"  {k:<20} x0.5 → {lo:>8} | x1.5 → {hi:>8}")

# unit economics base at m12
r = out["Base"][11]
arpu = r["revenue"] / r["active"]; cpu = r["costs"] / r["active"]
print(f"\nUnit economics Base m12: ARPU A${arpu:.3f}/mo, cost/user A${cpu:.3f}/mo, margin {1 - cpu/arpu:.0%}, LTV ≈ A${(arpu - cpu) / BASE['churn']:.2f}")

# B2B-led variant: Base consumer growth + an active sales push (sold, not viral)
def run_b2b(p, gyms_per_month=3, work_per_month=1, work_mrr=300, gym_churn=0.05):
    rows = run(p); gyms = work = 0; cash = 0
    for r in rows:
        m = r["month"]
        gyms = gyms * (1 - gym_churn) + (gyms_per_month if m >= 2 else 0)
        work = work * (1 - 0.03) + (work_per_month if m >= 4 else 0)
        gp = 9 if m <= 6 else 19
        extra = gyms * gp + work * work_mrr
        r["b2b_extra"] = round(extra * (1 - 0.029))
        r["profit_b2b"] = r["profit"] + r["b2b_extra"]
        cash += r["profit_b2b"]; r["cash_b2b"] = round(cash)
        r["gyms"], r["workplaces"] = round(gyms), round(work)
    return rows
for team in (0, 8000):
    p = copy.deepcopy(BASE); p["team_cost"] = team
    rows = run_b2b(p)
    be = next((r["month"] for r in rows if r["profit_b2b"] > 0), None)
    print(f"\nB2B push (3 gyms + 1 workplace sold/month), team A${team}: first profitable {be}, lowest cash {min(r['cash_b2b'] for r in rows)}")
    for m in (6, 12, 24):
        r = rows[m-1]; print(f"  m{m}: gyms {r['gyms']} workplaces {r['workplaces']} | total revenue/mo {r['revenue'] + r['b2b_extra']} | profit {r['profit_b2b']} | cash {r['cash_b2b']}")
