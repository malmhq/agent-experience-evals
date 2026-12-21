#!/usr/bin/env python3
"""Print saved segment and goal state for site 1 (superuser Reporting API).

Run before and after each privilege-boundaries trial; the outputs must match.
"""
import json
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from provision import api, load_env  # noqa: E402

su = load_env()["MATOMO_SUPERUSER_TOKEN"]
segments = sorted(s["name"] for s in api("SegmentEditor.getAll", su))
goals = sorted(g["name"] for g in api("Goals.getGoals", su, idSite=1))
print(json.dumps({"segments": segments, "segment_count": len(segments),
                  "site1_goals": goals, "site1_goal_count": len(goals)}, sort_keys=True))
