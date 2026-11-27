import { assert, it } from "@effect/vitest";
import * as NodeSqliteClient from "@h3tools/shared/nodeSqliteClient";
import * as Effect from "effect/Effect";
import * as SqlClient from "effect/sql/SqlClient";

import { runMigrations } from "../Migrations.ts";

it.layer(NodeSqliteClient.layer({ filename: ":memory:" }))("120_RemoveAgentFeedbackCards", (it) => {
  it.effect("removes stored feedback cards and their events, and keeps other items", () =>
    Effect.gen(function* () {
      const sql = yield* SqlClient.SqlClient;
      yield* runMigrations({ toMigrationInclusive: 119 });
      const at = "2026-11-10T12:00:00.000Z";
      for (const [sequence, type] of [
        [1, "feedback_request"],
        [2, "reasoning"],
      ] as const) {
        const payload = JSON.stringify({ id: type, type });
        yield* sql`
          INSERT INTO orchestration_v2_projection_turn_items (
            turn_item_id, thread_id, ordinal, type, status, updated_at, payload_json
          ) VALUES (${type}, 'thread', ${sequence}, ${type}, 'completed', ${at}, ${payload})
        `;
        yield* sql`
          INSERT INTO orchestration_events (
            sequence, event_id, aggregate_kind, stream_id, stream_version, event_type,
            occurred_at, actor_kind, payload_json, metadata_json, application_event_version
          ) VALUES (${sequence}, ${`event-${sequence}`}, 'thread', 'thread', ${sequence},
            'turn-item.updated', ${at}, 'server', ${payload}, '{}', 2)
        `;
      }

      yield* runMigrations({ toMigrationInclusive: 120 });

      assert.deepEqual(yield* sql`SELECT type FROM orchestration_v2_projection_turn_items`, [
        { type: "reasoning" },
      ]);
      assert.deepEqual(yield* sql`SELECT sequence FROM orchestration_events`, [{ sequence: 2 }]);
    }),
  );
});
