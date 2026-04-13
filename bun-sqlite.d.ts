declare module "bun:sqlite" {
    type SqlValue =
        | string
        | number
        | bigint
        | boolean
        | null
        | Uint8Array
        | Date;

    interface DatabaseOptions {
        create?: boolean;
    }

    type SQLParams = readonly SqlValue[] | Record<string, SqlValue>;

    export class Database {
        constructor(filename: string, options?: DatabaseOptions);
        run(sql: string, params?: SQLParams): unknown;
        query(sql: string, params?: SQLParams): IterableIterator<Record<string, unknown>>;
        exec(sql: string): void;
        prepare(sql: string): unknown;
    }
}