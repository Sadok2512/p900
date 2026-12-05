# KPI time ranges — lab compatibility

Verified against the existing same-origin lab API (2.42.0). No server, authentication or permissions were changed.

## Available now

- Shared relative/absolute selector, eleven quick ranges, manual date/time entry and Shadcn calendars.
- UTC by default; local display converts the same instants to UTC nanoseconds in requests.
- `/kpi/series?kpi=…&from=…&to=…&step=…` accepts exact endpoints. Thirty days works with a 7,200-second step; 3,600 seconds returns `KPI_TOO_MANY_BUCKETS`.
- Interval selection zoom, reset and previous/next intervals; absolute selections never move automatically.
- Catalogue selection survives changes of KPI. Dashboard global changes only affect inherited graphs; existing saved per-widget periods are preserved as custom ranges.
- Relative custom UTC graph periods save and reload through existing `window_s` / `step_s` fields. Existing graph granularity, layout, titles and formulas remain unchanged.

## Server extensions required

The lab rejects a dashboard `time_range` field with HTTP 400 `DASHBOARD_FIELD_UNKNOWN`. The interface therefore blocks unsupported saves **before writing**, preserves the open draft, and displays the limitation. It never serializes an absolute interval as a relative one or silently drops global inheritance.

Required future round-trip fields:

```json
{
  "time_range": {"mode":"relative","minutes":15,"zone":"UTC"},
  "widgets": [
    {"time_range":{"mode":"global"}},
    {"time_range":{"mode":"absolute","from":"2026-12-04T10:00:03.000Z","to":"2026-12-04T11:00:07.000Z","zone":"UTC"}}
  ]
}
```

Each example widget also retains its existing required KPI/title/layout/window/step fields. Relative graph overrides use the same relative object as the global period. Duplication must round-trip these fields unchanged.

Retention bounds are not currently returned by `/kpi/series`. The UI does not infer retention from requested bounds, empty buckets or zeroes. It can validate explicit `retention: {from_ns, to_ns}` on series data or envelope metadata; until served, the selector states that retention limits are unavailable. Values remain exactly those returned by the server.