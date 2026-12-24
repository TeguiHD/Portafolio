import json
from datetime import datetime, timedelta, timezone
from zoneinfo import ZoneInfo
Z = ZoneInfo("America/Santiago")
u = lambda d: d.astimezone(timezone.utc).strftime("%Y-%m-%dT%H:%MZ")
d = datetime(2027, 4, 3, 23, 30, tzinfo=Z)
print(json.dumps({"quien": "Python, zoneinfo", "repetida": u(d), "segunda": u(d.replace(fold=1)), "inexistente": u(datetime(2027, 9, 5, 0, 30, tzinfo=Z)), "hora": u(d + timedelta(hours=1)), "dia": u(datetime(2027, 4, 3, 12, 0, tzinfo=Z) + timedelta(days=1)), "resta": str(datetime(2027, 4, 4, 0, 0, tzinfo=Z) - datetime(2027, 4, 3, 0, 0, tzinfo=Z))}))
