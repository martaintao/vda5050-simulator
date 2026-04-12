import { existsSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { Ajv2020, type ValidateFunction } from "ajv/dist/2020.js";
import type { TopicName } from "./messages.js";

export interface SchemaRegistry {
  getValidator(name: TopicName): ValidateFunction;
}

const schemaFiles: Record<TopicName, string> = {
  connection: "connection.schema",
  factsheet: "factsheet.schema",
  instantActions: "instantActions.schema",
  order: "order.schema",
  state: "state.schema"
};

const isoDateTimeRegex =
  /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,9})?(?:Z|[+-]\d{2}:\d{2})$/;

function isIsoDateTime(value: string): boolean {
  if (typeof value !== "string") {
    return false;
  }

  if (!isoDateTimeRegex.test(value)) {
    return false;
  }

  return !Number.isNaN(Date.parse(value));
}

function findSchemasDir(startDir: string): string {
  let currentDir = startDir;

  while (true) {
    const candidate = path.join(
      currentDir,
      "docs",
      "VDA5050-2.1.0",
      "json_schemas"
    );

    if (existsSync(candidate) && statSync(candidate).isDirectory()) {
      return candidate;
    }

    const parentDir = path.dirname(currentDir);
    if (parentDir === currentDir) {
      break;
    }
    currentDir = parentDir;
  }

  throw new Error(
    `Could not locate VDA5050 schema directory starting from ${startDir}`
  );
}

export function createSchemaRegistry(): SchemaRegistry {
  const ajv = new Ajv2020({ allErrors: true, strict: false });
  ajv.addFormat("date-time", isIsoDateTime);
  const validators = new Map<TopicName, ValidateFunction>();
  const moduleDir = path.dirname(fileURLToPath(import.meta.url));
  const schemasDir = findSchemasDir(moduleDir);

  for (const [name, fileName] of Object.entries(schemaFiles) as [
    TopicName,
    string
  ][]) {
    const schemaPath = path.join(schemasDir, fileName);
    const rawSchema = readFileSync(schemaPath, "utf-8");
    const schema = JSON.parse(rawSchema) as object;
    const validate = ajv.compile(schema);
    validators.set(name, validate);
  }

  return {
    getValidator(name: TopicName) {
      const validate = validators.get(name);
      if (!validate) {
        throw new Error(`No schema validator registered for ${name}`);
      }
      return validate;
    }
  };
}
