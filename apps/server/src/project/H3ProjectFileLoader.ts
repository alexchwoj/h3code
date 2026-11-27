import * as Context from "effect/Context";
import * as Effect from "effect/Effect";
import * as FileSystem from "effect/FileSystem";
import * as Layer from "effect/Layer";
import * as Option from "effect/Option";
import * as Path from "effect/Path";
import * as Schema from "effect/Schema";

import { H3_PROJECT_FILE_NAME, type H3ProjectFile } from "@h3tools/contracts";
import { H3ProjectFileFromJson } from "@h3tools/shared/h3ProjectFile";

const decodeH3ProjectFileJson = Schema.decodeEffect(H3ProjectFileFromJson);

export class H3ProjectFileLoadError extends Schema.TaggedError<H3ProjectFileLoadError>()(
  "H3ProjectFileLoadError",
  {
    operation: Schema.Literals(["read", "decode"]),
    workspaceRoot: Schema.String,
    filePath: Schema.String,
    cause: Schema.Defect(),
  },
) {
  override get message(): string {
    return `Failed to ${this.operation} ${H3_PROJECT_FILE_NAME} at ${this.filePath}.`;
  }
}

export class H3ProjectFileLoader extends Context.Service<
  H3ProjectFileLoader,
  {
    /** Never fails; missing/unreadable/invalid files return none, with warnings for invalid files. */
    readonly load: (workspaceRoot: string) => Effect.Effect<Option.Option<H3ProjectFile>>;
  }
>()("h3/project/H3ProjectFileLoader") {}

const logH3ProjectFileLoadError = (error: H3ProjectFileLoadError) =>
  Effect.logWarning(error).pipe(
    Effect.annotateLogs({
      operation: error.operation,
      workspaceRoot: error.workspaceRoot,
      filePath: error.filePath,
      errorTag: error._tag,
    }),
  );

/** @public */
export const make = Effect.gen(function* () {
  const fileSystem = yield* FileSystem.FileSystem;
  const path = yield* Path.Path;

  const load: H3ProjectFileLoader["Service"]["load"] = Effect.fn("H3ProjectFileLoader.load")(
    function* (workspaceRoot) {
      const filePath = path.join(workspaceRoot, H3_PROJECT_FILE_NAME);
      const raw = yield* fileSystem.readFileString(filePath).pipe(
        Effect.asSome,
        Effect.catchTags({
          PlatformError: (error) =>
            error.reason._tag === "NotFound"
              ? Effect.succeed(Option.none<string>())
              : logH3ProjectFileLoadError(
                  new H3ProjectFileLoadError({
                    operation: "read",
                    workspaceRoot,
                    filePath,
                    cause: error,
                  }),
                ).pipe(Effect.as(Option.none<string>())),
        }),
      );
      if (Option.isNone(raw)) {
        return Option.none<H3ProjectFile>();
      }
      return yield* decodeH3ProjectFileJson(raw.value).pipe(
        Effect.asSome,
        Effect.catchTags({
          SchemaError: (error) =>
            logH3ProjectFileLoadError(
              new H3ProjectFileLoadError({
                operation: "decode",
                workspaceRoot,
                filePath,
                cause: error,
              }),
            ).pipe(Effect.as(Option.none<H3ProjectFile>())),
        }),
      );
    },
  );

  return H3ProjectFileLoader.of({ load });
});

export const layer = Layer.effect(H3ProjectFileLoader, make);
