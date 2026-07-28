// Fake drizzle-orm database dùng cho unit test: lưu dữ liệu trong bộ nhớ và
// diễn giải các điều kiện WHERE do drizzle sinh ra (eq / gt / and / or / in /
// is null) mà không cần một PostgreSQL thật.
import { getTableColumns, getTableName, SQL } from "drizzle-orm";
import type { PgTable } from "drizzle-orm/pg-core";

export type Row = Record<string, unknown>;

type Column = { name: string };

function isColumn(x: unknown): x is Column {
  return (
    typeof x === "object" &&
    x !== null &&
    "name" in x &&
    "table" in x &&
    typeof (x as Column).name === "string"
  );
}

function isStringChunk(x: unknown): x is { value: string[] } {
  return (
    typeof x === "object" &&
    x !== null &&
    x.constructor?.name === "StringChunk" &&
    Array.isArray((x as { value: unknown }).value)
  );
}

function unwrap(x: unknown): unknown {
  if (typeof x === "object" && x !== null && "value" in x) {
    return (x as { value: unknown }).value;
  }
  return x;
}

function comparable(v: unknown): unknown {
  if (v instanceof Date) return v.getTime();
  return v;
}

type Token =
  | { kind: "op"; text: string }
  | { kind: "col"; name: string }
  | { kind: "sql"; sql: SQL }
  | { kind: "value"; value: unknown };

function tokenize(chunks: unknown[]): Token[] {
  const tokens: Token[] = [];
  for (const chunk of chunks) {
    if (isStringChunk(chunk)) {
      const text = chunk.value.join("").trim();
      if (text) tokens.push({ kind: "op", text });
    } else if (chunk instanceof SQL) {
      tokens.push({ kind: "sql", sql: chunk });
    } else if (isColumn(chunk)) {
      tokens.push({ kind: "col", name: chunk.name });
    } else if (Array.isArray(chunk)) {
      tokens.push({
        kind: "value",
        value: chunk.filter((c) => !isStringChunk(c)).map(unwrap),
      });
    } else {
      tokens.push({ kind: "value", value: unwrap(chunk) });
    }
  }
  return tokens;
}

function columnKey(table: PgTable, dbName: string): string {
  const cols = getTableColumns(table) as Record<string, Column>;
  for (const [key, col] of Object.entries(cols)) {
    if (col.name === dbName) return key;
  }
  throw new Error(`Không tìm thấy cột "${dbName}" trong bảng test`);
}

function evalCondition(
  condition: unknown,
  table: PgTable,
  row: Row,
): boolean {
  if (condition === undefined || condition === null) return true;
  if (!(condition instanceof SQL)) return true;
  const tokens = tokenize(
    (condition as unknown as { queryChunks: unknown[] }).queryChunks,
  );
  const meaningful = tokens.filter(
    (t) => !(t.kind === "op" && (t.text === "(" || t.text === ")")),
  );

  if (meaningful.length === 1) {
    const only = meaningful[0];
    if (only.kind === "sql") return evalCondition(only.sql, table, row);
    if (only.kind === "op") return only.text === "true";
  }

  // <sql> and <sql> [and <sql>...] / <sql> or <sql>
  if (meaningful.some((t) => t.kind === "op" && /^(and|or)$/.test(t.text))) {
    const isOr = meaningful.some((t) => t.kind === "op" && t.text === "or");
    const operands = meaningful
      .filter((t): t is { kind: "sql"; sql: SQL } => t.kind === "sql")
      .map((t) => evalCondition(t.sql, table, row));
    return isOr ? operands.some(Boolean) : operands.every(Boolean);
  }

  const [left, op, right] = meaningful;
  if (left?.kind !== "col" || op?.kind !== "op") {
    throw new Error(`Điều kiện WHERE chưa được hỗ trợ trong fake db`);
  }
  const actual = comparable(row[columnKey(table, left.name)]);
  switch (op.text) {
    case "is null":
      return actual === null || actual === undefined;
    case "is not null":
      return actual !== null && actual !== undefined;
  }
  if (right?.kind !== "value") {
    throw new Error(`Toán tử "${op.text}" chưa được hỗ trợ trong fake db`);
  }
  const expected = comparable(right.value);
  switch (op.text) {
    case "=":
      return actual === expected;
    case "<>":
      return actual !== expected;
    case ">":
      return (actual as number) > (expected as number);
    case "<":
      return (actual as number) < (expected as number);
    case "in":
      return (expected as unknown[]).map(comparable).includes(actual);
    default:
      throw new Error(`Toán tử "${op.text}" chưa được hỗ trợ trong fake db`);
  }
}

// Hỗ trợ dạng `db.select({ n: count() })` — trả về đúng 1 dòng tổng hợp.
function aggregate(rows: Row[], fields: Record<string, unknown>): Row[] {
  const out: Row = {};
  for (const [alias, field] of Object.entries(fields)) {
    if (!(field instanceof SQL)) continue;
    out[alias] = rows.length;
  }
  return [out];
}

function hasAggregate(fields?: Record<string, unknown>): boolean {
  return Object.values(fields ?? {}).some((f) => f instanceof SQL);
}

function project(row: Row, fields?: Record<string, unknown>): Row {
  if (!fields) return { ...row };
  const out: Row = {};
  for (const [alias, col] of Object.entries(fields)) {
    if (isColumn(col)) out[alias] = row[alias] ?? row[col.name];
  }
  return out;
}

export class FakeDb {
  // Key theo tên bảng để vẫn hoạt động khi module schema được nạp lại
  // (vi.resetModules) sinh ra các đối tượng bảng mới.
  private readonly rows = new Map<string, Row[]>();
  private nextId = 1;

  seed(table: PgTable, rows: Row[]) {
    this.rows.set(getTableName(table), rows.map((r) => ({ ...r })));
  }

  all(table: PgTable): Row[] {
    return this.rows.get(getTableName(table)) ?? [];
  }

  select(fields?: Record<string, unknown>) {
    return {
      from: (table: PgTable) => {
        const run = (condition?: unknown) => {
          const matched = this.all(table).filter((row) =>
            evalCondition(condition, table, row),
          );
          if (fields && hasAggregate(fields)) return aggregate(matched, fields);
          return matched.map((row) => project(row, fields));
        };
        const builder = {
          where: (condition?: unknown) => Promise.resolve(run(condition)),
          then: (
            resolve: (rows: Row[]) => unknown,
            reject?: (e: unknown) => unknown,
          ) => Promise.resolve(run()).then(resolve, reject),
        };
        return builder;
      },
    };
  }

  insert(table: PgTable) {
    return {
      values: (values: Row | Row[]) => {
        const list = (Array.isArray(values) ? values : [values]).map((v) => ({
          id: this.nextId++,
          ...v,
        }));
        const existing = this.all(table);
        this.rows.set(getTableName(table), [...existing, ...list]);
        const result = Promise.resolve(list);
        return Object.assign(result, {
          returning: () => Promise.resolve(list),
        });
      },
    };
  }

  update(table: PgTable) {
    return {
      set: (values: Row) => ({
        where: (condition?: unknown) => {
          const updated: Row[] = [];
          this.rows.set(
            getTableName(table),
            this.all(table).map((row) => {
              if (!evalCondition(condition, table, row)) return row;
              const next = { ...row, ...values };
              updated.push(next);
              return next;
            }),
          );
          const result = Promise.resolve(updated);
          return Object.assign(result, {
            returning: () => Promise.resolve(updated),
          });
        },
      }),
    };
  }

  delete(table: PgTable) {
    const run = (condition?: unknown) => {
      const kept = this.all(table).filter(
        (row) => !evalCondition(condition, table, row),
      );
      this.rows.set(getTableName(table), kept);
      return [] as Row[];
    };
    return {
      where: (condition?: unknown) => Promise.resolve(run(condition)),
      then: (
        resolve: (rows: Row[]) => unknown,
        reject?: (e: unknown) => unknown,
      ) => Promise.resolve(run()).then(resolve, reject),
    };
  }
}
