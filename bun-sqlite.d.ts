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


    interface RunResult {
        lastInsertRowid: number | bigint;
        changes: number;
    }

    interface Statement {
        get(...params: any[]): any;
        all(...params: any[]): any[];
        run(...params: any[]): RunResult; // 2. تعديل من void لـ RunResult
        values(...params: any[]): any[][];
        finalize(): void;
        toString(): string;
    }

    export class Database {
        constructor(filename: string, options?: DatabaseOptions);
        run(sql: string, params?: SQLParams): RunResult; // 3. تعديل من void لـ RunResult
        query(sql: string): Statement; 
        exec(sql: string): void;
        prepare(sql: string): Statement;
        close(): void;
    }
}