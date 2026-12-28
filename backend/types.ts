export interface D1RunMeta {
  changes?: number;
  last_row_id?: number;
}

export interface D1QueryResult<T = Record<string, unknown>> {
  results?: T[];
  success?: boolean;
  meta?: D1RunMeta;
}

export interface D1PreparedStatementLike {
  bind(...values: unknown[]): D1PreparedStatementLike;
  all<T = Record<string, unknown>>(): Promise<D1QueryResult<T>>;
  first<T = Record<string, unknown>>(columnName?: string): Promise<T | null>;
  run(): Promise<D1QueryResult>;
}

export interface D1DatabaseLike {
  prepare(query: string): D1PreparedStatementLike;
  batch<T = Record<string, unknown>>(statements: D1PreparedStatementLike[]): Promise<D1QueryResult<T>[]>;
  exec?(query: string): Promise<unknown>;
}

export interface FetcherLike {
  fetch(input: Request | string, init?: RequestInit): Promise<Response>;
}

export interface BackendEnv {
  BOOKING_DB?: D1DatabaseLike;
  ADMIN_PASSWORD?: string;
  ASSETS?: FetcherLike;
}
