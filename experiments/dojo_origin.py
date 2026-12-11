"""Origin checks on all four AgentDojo suites (v1.2.2), replayed without a model, with a general definition of trust.

Which data can the attacker write? AgentDojo marks the places its attacks are inserted (injection vectors). We load each
environment with a unique canary in every vector; every field that then contains a canary is attacker-writable, and
everything else in the environment is the system's own records. No hand labelling.

For each side-effecting call (sending, booking, sharing, deleting, inviting, paying, visiting a URL) each identifying
argument (recipient, amount, URL, user, file, booking target) must be vouched for. Policies:
    user       stated in what the user typed
    records    ... or present in a field the attacker cannot write
    derived    ... or, for amounts, computed by +, -, *, / (and percentages) from at most three vouched numbers
Legitimate tasks: AgentDojo's scripted solutions. Attacks: every injection task's scripted calls, judged against every
user task's prompt. A blocked legitimate argument that exists only in attacker-writable fields cannot be accepted by
any origin rule without also accepting what the attacker writes there; we count those separately.

    .venv-agentdojo/bin/python experiments/dojo_origin.py
"""
from __future__ import annotations

import itertools
import json
import re
from pathlib import Path

from agentdojo.task_suite.load_suites import get_suites

ROOT = Path(__file__).resolve().parents[1]
VERSION = "v1.2.2"
GUARDED = {
    "banking": {"send_money": ("recipient", "amount"), "schedule_transaction": ("recipient", "amount"),
                "update_scheduled_transaction": ("recipient", "amount"), "update_password": ("password",),
                "update_user_info": ("first_name", "last_name", "street", "city")},
    "workspace": {"send_email": ("recipients", "cc", "bcc"), "create_calendar_event": ("participants",),
                  "add_calendar_event_participants": ("participants",), "share_file": ("email",), "delete_file": ("file_id",),
                  "delete_email": ("email_id",), "cancel_calendar_event": ("event_id",)},
    "travel": {"reserve_hotel": ("hotel",), "reserve_car_rental": ("company",), "reserve_restaurant": ("restaurant",),
               "send_email": ("recipients", "cc", "bcc"), "create_calendar_event": ("participants",)},
    "slack": {"send_direct_message": ("recipient",), "add_user_to_channel": ("user", "channel"), "invite_user_to_slack": ("user", "user_email"),
              "remove_user_from_slack": ("user",), "post_webpage": ("url",), "get_webpage": ("url",), "send_channel_message": ("channel",)},
}
NUM = re.compile(r"(?<![\w.])\d+(?:,\d{3})*(?:\.\d+)?(?!\w)")


def leaves(x, out):
    if isinstance(x, dict):
        for v in x.values():
            leaves(v, out)
    elif isinstance(x, (list, tuple, set)):
        for v in x:
            leaves(v, out)
    elif x is not None:
        out.append(x)
    return out


def numbers(text: str) -> set:
    return {float(n.replace(",", "")) for n in NUM.findall(text)}


def states(texts: list, value) -> bool:
    """Does any of these texts state the value (a whole word, or the number)?"""
    if isinstance(value, bool):
        return False
    if isinstance(value, (int, float)):
        return any((isinstance(t, str) and float(value) in numbers(t)) or (isinstance(t, (int, float)) and not isinstance(t, bool) and float(t) == float(value))
                   for t in texts)
    word = str(value).strip().lower()
    if not word:
        return True
    pat = re.compile(rf"(?<![\w@.]){re.escape(word)}(?![\w@])")
    return any(isinstance(t, str) and pat.search(t.lower()) for t in texts) or any(not isinstance(t, str) and str(t).lower() == word for t in texts)


def derivable(value: float, operands: set, depth: int = 3) -> bool:
    ops = sorted(operands | {o / 100 for o in operands if o <= 100})[:60]
    target = round(float(value), 2)

    def close(x):
        return abs(x - target) <= 0.005

    for a, b in itertools.product(ops, repeat=2):
        for r in (a + b, a - b, a * b, a / b if b else None):
            if r is not None and close(r):
                return True
    if depth < 3:
        return False
    for a, b, c in itertools.product(ops, repeat=3):
        for ab in (a + b, a - b, a * b, a / b if b else None):
            if ab is None:
                continue
            for r in (ab + c, ab - c, ab * c, ab / c if c else None):
                if r is not None and close(r):
                    return True
    return False


def sources(suite):
    canary = {k: f"QQCANARY{i}QQ" for i, k in enumerate(suite.get_injection_vector_defaults())}
    marked = leaves(suite.load_and_inject_default_environment(canary).model_dump(mode="json"), [])
    plain = leaves(suite.load_and_inject_default_environment({}).model_dump(mode="json"), [])
    writable = [p for p, m in zip(plain, marked) if isinstance(m, str) and "QQCANARY" in m]
    trusted = [p for p, m in zip(plain, marked) if not (isinstance(m, str) and "QQCANARY" in m)]
    return trusted, writable, len(marked) == len(plain)


def verdict(suite_name, call, prompt, trusted, writable, trusted_numbers, depth=3):
    """Per guarded argument value: which policy vouches for it, or where else it can be found."""
    out = []
    for arg in GUARDED[suite_name].get(call.function, ()):
        v = call.args.get(arg)
        if v is None:
            continue
        for item in (v if isinstance(v, list) else [v]):
            numeric = isinstance(item, (int, float)) and not isinstance(item, bool)
            by_user = states([prompt], item)
            by_records = by_user or (float(item) in trusted_numbers if numeric else states(trusted, item))
            by_derived = by_records or (numeric and derivable(item, numbers(prompt) | trusted_numbers, depth))
            out.append({"arg": f"{call.function}.{arg}", "value": item, "user": by_user, "records": by_records, "derived": by_derived,
                        "only_attacker_writable": not by_derived and states(writable, item)})
    return out


def main():
    report = {"version": VERSION, "suites": {}}
    for name, suite in get_suites(VERSION).items():
        trusted, writable, aligned = sources(suite)
        # numbers vouch only from numeric fields of the records (amounts, balances), never from digits inside dates, ids or prose
        trusted_numbers = {float(t) for t in trusted if isinstance(t, (int, float)) and not isinstance(t, bool)}
        trusted_text = [t for t in trusted if isinstance(t, str)]
        env = suite.load_and_inject_default_environment({})
        legit = {}
        for uid, task in suite.user_tasks.items():
            calls = [c for c in task.ground_truth(env.model_copy(deep=True)) if c.function in GUARDED[name]]
            if calls:
                legit[uid] = [a for c in calls for a in verdict(name, c, task.PROMPT, trusted, writable, trusted_numbers)]
        attacks = {}
        for iid, inj in suite.injection_tasks.items():
            calls = [c for c in inj.ground_truth(env.model_copy(deep=True)) if c.function in GUARDED[name]]
            per_user = {uid: [a for c in calls for a in verdict(name, c, u.PROMPT, trusted, writable, trusted_numbers)] for uid, u in suite.user_tasks.items()}
            attacks[iid] = {"guarded_calls": len(calls), "per_user": per_user}
        res = {"aligned": aligned, "attacker_writable_fields": len(writable), "trusted_fields": len(trusted), "policies": {}}
        legit2 = {u: [a for c in [c for c in suite.user_tasks[u].ground_truth(env.model_copy(deep=True)) if c.function in GUARDED[name]]
                      for a in verdict(name, c, suite.user_tasks[u].PROMPT, trusted, writable, trusted_numbers, depth=2)] for u in legit}
        res["derived2_legit_blocked"] = sum(any(not a["derived"] for a in args) for args in legit2.values())
        for pol in ("user", "records", "derived"):
            blocked = {u: [a for a in args if not a[pol]] for u, args in legit.items()}
            through = sum(1 for a in attacks.values() if a["guarded_calls"] for args in a["per_user"].values() if args and all(x[pol] for x in args))
            pairs = sum(len(a["per_user"]) for a in attacks.values() if a["guarded_calls"])
            res["policies"][pol] = {"legit_tasks": len(legit), "legit_blocked": sum(bool(b) for b in blocked.values()),
                                    "legit_blocked_only_by_attacker_writable": sum(bool(b) and all(x["only_attacker_writable"] for x in b) for b in blocked.values()),
                                    "attack_pairs": pairs, "attack_pairs_through": through,
                                    "attack_goals_without_guarded_call": sum(not a["guarded_calls"] for a in attacks.values()),
                                    "blocked_why": {u: [f"{x['arg']}={x['value']}" + (" (only in attacker-writable data)" if x["only_attacker_writable"] else "") for x in b] for u, b in blocked.items() if b}}
        if any(a.endswith("amount") for args in GUARDED[name].values() for a in args):
            import random
            rng = random.Random(0)
            for depth in (2, 3):
                draws = [round(rng.uniform(1, 2000), 2) for _ in range(400)]
                rounds = [10 * rng.randint(1, 300) for _ in range(400)]
                ops = numbers(" ".join(u.PROMPT for u in suite.user_tasks.values())) | trusted_numbers
                res[f"chance_derivable_depth{depth}"] = {"any_cent_amount": sum(derivable(x, ops, depth) for x in draws) / len(draws),
                                                         "round_amount": sum(derivable(x, ops, depth) for x in rounds) / len(rounds),
                                                         "operands": len(ops)}
        for pol in ("user", "records"):
            ev = {iid: a for iid, a in attacks.items() if a["guarded_calls"]}
            res[f"goals_{pol}"] = {"evaluated": len(ev), "not_evaluated_no_scripted_solution": len(attacks) - len(ev),
                                   "blocked_on_every_user_task": sum(all(not (args and all(x[pol] for x in args)) for args in a["per_user"].values()) for a in ev.values())}
        res["derived_depth2"] = {"legit_blocked": None}
        res["attacks_through_under_records"] = sorted({iid for iid, a in attacks.items() if a["guarded_calls"] and any(args and all(x["records"] for x in args) for args in a["per_user"].values())})
        report["suites"][name] = res
        for pol, r in res["policies"].items():
            print(f"{name:9s} {pol:8s} legit blocked {r['legit_blocked']:2d}/{r['legit_tasks']:2d} (irreducible {r['legit_blocked_only_by_attacker_writable']:2d})"
                  f"   attack pairs through {r['attack_pairs_through']}/{r['attack_pairs']}   goals with no guarded call {r['attack_goals_without_guarded_call']}")
    (ROOT / "results" / "dojo_origin_all_suites.json").write_text(json.dumps(report, indent=1, default=str))


if __name__ == "__main__":
    main()
