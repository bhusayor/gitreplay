import { readFileSync } from "node:fs";
import { buildSchema, parse, validate } from "graphql";
import { annualQuery, createdRepositoriesQuery, changeScopeQuery, changeHistoryQuery } from "../src/lib/github/queries.mjs";

const schemaPath = process.argv[2];
if (!schemaPath) throw new Error("Pass the path to GitHub's schema.docs.graphql file.");
const schema = buildSchema(readFileSync(schemaPath, "utf8"));
const operations = { AnnualContributions: annualQuery, CreatedRepositories: createdRepositoriesQuery, ChangeScope: changeScopeQuery, ChangeHistory: changeHistoryQuery };
for (const [operation, query] of Object.entries(operations)) {
  const errors = validate(schema, parse(query));
  if (errors.length) {
    console.error(operation, errors.map((error) => error.message));
    process.exitCode = 1;
  } else {
    console.log(`${operation} passed schema validation.`);
  }
}
