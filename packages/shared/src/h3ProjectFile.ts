import * as Exit from "effect/Exit";
import * as Schema from "effect/Schema";

import { H3ProjectFile, H3_PROJECT_FILE_SCHEMA_URL } from "@h3tools/contracts";

import { fromLenientJson } from "./schemaJson.ts";

export const H3ProjectFileFromJson = fromLenientJson(H3ProjectFile);

const decodeH3ProjectFile = Schema.decodeExit(H3ProjectFileFromJson);

export function parseH3ProjectFile(contents: string): H3ProjectFile | null {
  const decoded = decodeH3ProjectFile(contents);
  return Exit.isSuccess(decoded) ? decoded.value : null;
}

export function buildH3ProjectFileJsonSchema(): Record<string, unknown> {
  const document = Schema.toJsonSchemaDocument(H3ProjectFile, { onExcessProperty: "error" });
  const jsonSchema: Record<string, unknown> = {
    $schema: "https://json-schema.org/draft/2020-12/schema",
    $id: H3_PROJECT_FILE_SCHEMA_URL,
    ...document.schema,
  };
  if (document.definitions && Object.keys(document.definitions).length > 0) {
    jsonSchema.$defs = document.definitions;
  }
  return jsonSchema;
}
